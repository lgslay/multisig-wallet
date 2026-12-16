import { HDKey } from '@scure/bip32';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { hexToBytes } from '@noble/hashes/utils.js';
import { Psbt, networks, payments, type HDSigner } from 'bitcoinjs-lib';
import { BTC_VERSIONS, btcMaster, type BtcCosignerInfo } from '../../core/derive';
import type { NetworkMode } from '../networks';

/**
 * BTC 原生多签：P2WSH + sortedmulti（BIP67 公钥排序），描述符兼容 Sparrow / Bitcoin Core。
 * 每个成员只分享自己的 BIP48 账户 xpub，私钥不离开手机。
 * 交易用 PSBT（BIP174）在成员之间传递：发起 → 各自签名 → 合并 → 最终化 → 广播。
 */

export type BtcPolicy = {
  mode: NetworkMode;
  threshold: number;
  cosigners: BtcCosignerInfo[];
};

const net = (mode: NetworkMode) => (mode === 'mainnet' ? networks.bitcoin : networks.testnet);

function validatePolicy(p: BtcPolicy) {
  if (p.cosigners.length < 2 || p.cosigners.length > 15) throw new Error('成员数需在 2 到 15 之间');
  if (p.threshold < 1 || p.threshold > p.cosigners.length) throw new Error('门槛必须在 1 到成员数之间');
}

/** 输出描述符，可导入 Sparrow / Bitcoin Core 做备份或核对地址 */
export function makeDescriptor(p: BtcPolicy): string {
  validatePolicy(p);
  const keys = p.cosigners.map((c) => {
    const origin = c.path.replace(/^m\//, '').replace(/'/g, 'h');
    return `[${c.fingerprint}/${origin}]${c.xpub}/<0;1>/*`;
  });
  return `wsh(sortedmulti(${p.threshold},${keys.join(',')}))`;
}

type KeyAtIndex = { pubkey: Uint8Array; fingerprint: Uint8Array; path: string };

function keysAt(p: BtcPolicy, change: boolean, index: number): KeyAtIndex[] {
  const branch = change ? 1 : 0;
  return p.cosigners
    .map((c) => {
      const account = HDKey.fromExtendedKey(c.xpub, BTC_VERSIONS[p.mode]);
      const child = account.deriveChild(branch).deriveChild(index);
      if (!child.publicKey) throw new Error('无效的 xpub');
      return {
        pubkey: child.publicKey,
        fingerprint: hexToBytes(c.fingerprint),
        path: `${c.path}/${branch}/${index}`,
      };
    })
    .sort((a, b) => compareBytes(a.pubkey, b.pubkey));
}

function compareBytes(a: Uint8Array, b: Uint8Array): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}

export function deriveMultisigAddress(p: BtcPolicy, index: number, change = false) {
  validatePolicy(p);
  const keys = keysAt(p, change, index);
  const redeem = payments.p2ms({ m: p.threshold, pubkeys: keys.map((k) => k.pubkey), network: net(p.mode) });
  const wsh = payments.p2wsh({ redeem, network: net(p.mode) });
  if (!wsh.address || !wsh.output || !redeem.output) throw new Error('地址生成失败');
  return { address: wsh.address, scriptPubKey: wsh.output, witnessScript: redeem.output, keys };
}

export type Utxo = {
  txid: string;
  vout: number;
  value: bigint;
  /** 该 UTXO 所在地址的派生位置 */
  change: boolean;
  index: number;
};

/** 构造未签名 PSBT。fee 由调用方按费率估算后传入（单位 sats）。 */
export function createPsbt(p: {
  policy: BtcPolicy;
  utxos: Utxo[];
  to: string;
  amount: bigint;
  fee: bigint;
  changeIndex: number;
}): string {
  const psbt = new Psbt({ network: net(p.policy.mode) });
  let total = 0n;
  for (const u of p.utxos) {
    const a = deriveMultisigAddress(p.policy, u.index, u.change);
    psbt.addInput({
      hash: u.txid,
      index: u.vout,
      witnessUtxo: { script: a.scriptPubKey, value: u.value },
      witnessScript: a.witnessScript,
      bip32Derivation: a.keys.map((k) => ({ masterFingerprint: k.fingerprint, path: k.path, pubkey: k.pubkey })),
    });
    total += u.value;
  }
  const changeValue = total - p.amount - p.fee;
  if (changeValue < 0n) throw new Error('余额不足');
  psbt.addOutput({ address: p.to, value: p.amount });
  // 低于粉尘阈值的找零直接并入手续费
  if (changeValue >= 546n) {
    const c = deriveMultisigAddress(p.policy, p.changeIndex, true);
    psbt.addOutput({
      address: c.address,
      value: changeValue,
      bip32Derivation: c.keys.map((k) => ({ masterFingerprint: k.fingerprint, path: k.path, pubkey: k.pubkey })),
    });
  }
  return psbt.toBase64();
}

function hdSigner(node: HDKey, root: HDKey): HDSigner {
  const fp = new Uint8Array(4);
  new DataView(fp.buffer).setUint32(0, root.fingerprint, false);
  return {
    publicKey: node.publicKey!,
    fingerprint: fp,
    derivePath: (path: string) => hdSigner(root.derive(path), root),
    sign: (hash: Uint8Array) => node.sign(hash),
  };
}

/** 用本机密钥签名 PSBT 中属于自己的输入 */
export function signPsbt(psbtBase64: string, seed: Uint8Array, mode: NetworkMode): string {
  const psbt = Psbt.fromBase64(psbtBase64, { network: net(mode) });
  const root = btcMaster(seed, mode);
  psbt.signAllInputsHD(hdSigner(root, root));
  return psbt.toBase64();
}

/** 合并多个成员各自签过名的 PSBT */
export function combinePsbts(psbts: string[], mode: NetworkMode): string {
  const [first, ...rest] = psbts.map((b) => Psbt.fromBase64(b, { network: net(mode) }));
  first.combine(...rest);
  return first.toBase64();
}

/** 每个输入已有的有效签名数 */
export function signatureCount(psbtBase64: string, mode: NetworkMode): number[] {
  const psbt = Psbt.fromBase64(psbtBase64, { network: net(mode) });
  return psbt.data.inputs.map((input) => input.partialSig?.length ?? 0);
}

const validator = (pubkey: Uint8Array, msghash: Uint8Array, signature: Uint8Array) =>
  secp256k1.verify(signature, msghash, pubkey, { prehash: false });

/** 校验签名并最终化，返回可广播的原始交易 hex */
export function finalizePsbt(psbtBase64: string, mode: NetworkMode): string {
  const psbt = Psbt.fromBase64(psbtBase64, { network: net(mode) });
  if (!psbt.validateSignaturesOfAllInputs(validator)) throw new Error('存在无效签名');
  psbt.finalizeAllInputs();
  return psbt.extractTransaction().toHex();
}
