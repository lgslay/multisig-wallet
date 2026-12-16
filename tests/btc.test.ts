import { describe, expect, it } from 'vitest';
import { Transaction } from 'bitcoinjs-lib';
import { mnemonicToSeed } from '../src/core/mnemonic';
import { deriveBtcCosigner } from '../src/core/derive';
import {
  combinePsbts,
  createPsbt,
  deriveMultisigAddress,
  finalizePsbt,
  makeDescriptor,
  signPsbt,
  signatureCount,
  type BtcPolicy,
} from '../src/chains/btc/multisig';

const words = [
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
  'legal winner thank year wave sausage worth useful legal winner thank yellow',
  'letter advice cage absurd amount doctor acoustic avoid letter advice cage above',
];
const seeds = words.map((w) => mnemonicToSeed(w));
const policy: BtcPolicy = {
  mode: 'testnet',
  threshold: 2,
  cosigners: seeds.map((s) => deriveBtcCosigner(s, 'testnet')),
};

describe('BTC 2-of-3 多签', () => {
  it('地址与成员顺序无关（BIP67）', () => {
    const a = deriveMultisigAddress(policy, 0).address;
    const reversed = { ...policy, cosigners: [...policy.cosigners].reverse() };
    expect(deriveMultisigAddress(reversed, 0).address).toBe(a);
    expect(a.startsWith('tb1q')).toBe(true);
    expect(deriveMultisigAddress(policy, 1).address).not.toBe(a);
  });

  it('描述符格式', () => {
    expect(makeDescriptor(policy)).toMatch(/^wsh\(sortedmulti\(2,\[73c5da0a\/48h\/1h\/0h\/2h\]tpub/);
  });

  it('两人签名后可最终化，一人签名不行', () => {
    const unsigned = createPsbt({
      policy,
      utxos: [{ txid: '11'.repeat(32), vout: 0, value: 100_000n, change: false, index: 0 }],
      to: deriveMultisigAddress(policy, 5).address,
      amount: 40_000n,
      fee: 1_000n,
      changeIndex: 0,
    });

    const sigA = signPsbt(unsigned, seeds[0], 'testnet');
    expect(signatureCount(sigA, 'testnet')).toEqual([1]);
    expect(() => finalizePsbt(sigA, 'testnet')).toThrow();

    // 两位成员各自在自己手机上签同一份 PSBT，再合并
    const sigC = signPsbt(unsigned, seeds[2], 'testnet');
    const combined = combinePsbts([sigA, sigC], 'testnet');
    expect(signatureCount(combined, 'testnet')).toEqual([2]);

    const tx = Transaction.fromHex(finalizePsbt(combined, 'testnet'));
    expect(tx.ins[0].witness).toHaveLength(4); // 空元素 + 2 签名 + 见证脚本
    expect(tx.outs.map((o) => o.value)).toEqual([40_000n, 59_000n]);
  });

  it('非成员签名无效', () => {
    const unsigned = createPsbt({
      policy,
      utxos: [{ txid: '22'.repeat(32), vout: 1, value: 10_000n, change: false, index: 0 }],
      to: deriveMultisigAddress(policy, 0).address,
      amount: 5_000n,
      fee: 500n,
      changeIndex: 0,
    });
    const outsider = mnemonicToSeed('zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo zoo wrong');
    expect(() => signPsbt(unsigned, outsider, 'testnet')).toThrow();
  });
});
