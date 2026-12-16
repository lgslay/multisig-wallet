import { HDKey } from '@scure/bip32';
import { bytesToHex } from '@noble/hashes/utils.js';
import { privateKeyToAccount } from 'viem/accounts';
import { Keypair } from '@solana/web3.js';
import { deriveEd25519 } from './slip10';
import type { NetworkMode } from '../chains/networks';

/** 一套助记词派生三条链的签名密钥。私钥只在内存里短暂存在，用完即丢。 */

export const PATHS = {
  eth: "m/44'/60'/0'/0/0",
  sol: "m/44'/501'/0'/0'",
  /** BIP48 原生隔离见证多签账户（script type 2' = P2WSH） */
  btc: (mode: NetworkMode) => `m/48'/${mode === 'mainnet' ? 0 : 1}'/0'/2'`,
};

/** BIP32 版本号：主网 xpub/xprv，测试网 tpub/tprv */
export const BTC_VERSIONS = {
  mainnet: { private: 0x0488ade4, public: 0x0488b21e },
  testnet: { private: 0x04358394, public: 0x043587cf },
} as const;

export function deriveEthPrivateKey(seed: Uint8Array): `0x${string}` {
  const node = HDKey.fromMasterSeed(seed).derive(PATHS.eth);
  if (!node.privateKey) throw new Error('无法派生 ETH 私钥');
  return `0x${bytesToHex(node.privateKey)}`;
}

export function deriveEthAddress(seed: Uint8Array): `0x${string}` {
  return privateKeyToAccount(deriveEthPrivateKey(seed)).address;
}

export function deriveSolKeypair(seed: Uint8Array): Keypair {
  return Keypair.fromSeed(deriveEd25519(seed, PATHS.sol));
}

export type BtcCosignerInfo = {
  /** 主密钥指纹（8 位十六进制），写入 PSBT 的 bip32Derivation */
  fingerprint: string;
  /** 账户派生路径 */
  path: string;
  /** 账户扩展公钥，分享给其他共同签名人 */
  xpub: string;
};

export function btcMaster(seed: Uint8Array, mode: NetworkMode): HDKey {
  return HDKey.fromMasterSeed(seed, BTC_VERSIONS[mode]);
}

export function deriveBtcCosigner(seed: Uint8Array, mode: NetworkMode): BtcCosignerInfo {
  const master = btcMaster(seed, mode);
  const path = PATHS.btc(mode);
  const account = master.derive(path);
  return {
    fingerprint: master.fingerprint.toString(16).padStart(8, '0'),
    path,
    xpub: account.publicExtendedKey,
  };
}
