import { BTC_NETWORKS, type NetworkMode } from '../networks';

/** 通过 Esplora API（mempool.space）查询 UTXO、费率并广播交易 */

export type EsploraUtxo = { txid: string; vout: number; value: number; status: { confirmed: boolean } };

async function get<T>(mode: NetworkMode, path: string): Promise<T> {
  const res = await fetch(`${BTC_NETWORKS[mode].esploraUrl}${path}`);
  if (!res.ok) throw new Error(`Esplora 请求失败 ${res.status}`);
  return res.json() as Promise<T>;
}

export const fetchUtxos = (mode: NetworkMode, address: string) =>
  get<EsploraUtxo[]>(mode, `/address/${address}/utxo`);

/** 返回各确认目标（区块数）对应的 sat/vB 费率 */
export const fetchFeeEstimates = (mode: NetworkMode) => get<Record<string, number>>(mode, '/fee-estimates');

export async function broadcast(mode: NetworkMode, rawTxHex: string): Promise<string> {
  const res = await fetch(`${BTC_NETWORKS[mode].esploraUrl}/tx`, { method: 'POST', body: rawTxHex });
  const text = await res.text();
  if (!res.ok) throw new Error(`广播失败: ${text}`);
  return text; // txid
}

/** P2WSH m-of-n 交易体积粗略估算（vbytes） */
export function estimateVsize(inputs: number, outputs: number, m: number, n: number): number {
  const witnessPerInput = 1 + 1 + m * 73 + 1 + (3 + n * 34); // 计数 + 空元素 + 签名 + 脚本
  const nonWitness = 10 + inputs * 41 + outputs * 43;
  return Math.ceil(nonWitness + (inputs * witnessPerInput) / 4);
}
