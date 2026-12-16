import type { BtcCosignerInfo } from './derive';

/** BTC 成员公钥的文本格式：[指纹/路径]xpub，和描述符里的写法一致，方便复制和扫码 */
export function formatCosigner(c: BtcCosignerInfo): string {
  return `[${c.fingerprint}/${c.path.replace(/^m\//, '').replace(/'/g, 'h')}]${c.xpub}`;
}

export function parseCosigner(text: string): BtcCosignerInfo {
  const m = text.trim().match(/^\[([0-9a-fA-F]{8})\/([0-9h'\/]+)\]([xt]pub[1-9A-HJ-NP-Za-km-z]+)$/);
  if (!m) throw new Error(`无法识别的 BTC 成员公钥: ${text.slice(0, 24)}…`);
  return { fingerprint: m[1].toLowerCase(), path: `m/${m[2].replace(/h/g, "'")}`, xpub: m[3] };
}
