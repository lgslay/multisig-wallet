import { hmac } from '@noble/hashes/hmac.js';
import { sha512 } from '@noble/hashes/sha2.js';

/**
 * SLIP-0010 ed25519 派生（只支持硬化路径），用于 Solana 的 m/44'/501'/0'/0'。
 */
export function deriveEd25519(seed: Uint8Array, path: string): Uint8Array {
  const enc = new TextEncoder();
  let I = hmac(sha512, enc.encode('ed25519 seed'), seed);
  let key = I.slice(0, 32);
  let chain = I.slice(32);

  const segments = path.replace(/^m\//, '').split('/').filter(Boolean);
  for (const seg of segments) {
    if (!seg.endsWith("'")) throw new Error(`ed25519 只支持硬化路径: ${seg}`);
    const index = (parseInt(seg.slice(0, -1), 10) + 0x80000000) >>> 0;
    const data = new Uint8Array(37);
    data[0] = 0;
    data.set(key, 1);
    new DataView(data.buffer).setUint32(33, index, false);
    I = hmac(sha512, chain, data);
    key = I.slice(0, 32);
    chain = I.slice(32);
  }
  return key;
}
