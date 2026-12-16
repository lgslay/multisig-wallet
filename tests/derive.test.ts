import { describe, expect, it } from 'vitest';
import { mnemonicToSeed, isValidMnemonic, createMnemonic } from '../src/core/mnemonic';
import { deriveEthAddress, deriveSolKeypair, deriveBtcCosigner } from '../src/core/derive';

// BIP39 标准测试助记词，派生结果与 MetaMask / Phantom / Sparrow 一致
const MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const seed = mnemonicToSeed(MNEMONIC);

describe('助记词', () => {
  it('生成 24 词且可校验', () => {
    const m = createMnemonic();
    expect(m.split(' ')).toHaveLength(24);
    expect(isValidMnemonic(m)).toBe(true);
    expect(isValidMnemonic('abandon abandon')).toBe(false);
  });
});

describe('密钥派生', () => {
  it('ETH 地址与 MetaMask 一致', () => {
    expect(deriveEthAddress(seed)).toBe('0x9858EfFD232B4033E47d90003D41EC34EcaEda94');
  });

  it('SOL 地址与 Phantom 一致', () => {
    expect(deriveSolKeypair(seed).publicKey.toBase58()).toBe('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk');
  });

  it('BTC BIP48 账户信息', () => {
    const c = deriveBtcCosigner(seed, 'mainnet');
    expect(c.fingerprint).toBe('73c5da0a');
    expect(c.path).toBe("m/48'/0'/0'/2'");
    expect(c.xpub.startsWith('xpub')).toBe(true);
    expect(deriveBtcCosigner(seed, 'testnet').xpub.startsWith('tpub')).toBe(true);
  });
});
