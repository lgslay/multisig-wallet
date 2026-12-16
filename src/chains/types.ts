import type { ChainId, NetworkMode } from './networks';

/** 一个多签钱包（本机保存的元数据，不含私钥） */
export type MultisigWallet = {
  id: string;
  name: string;
  chain: ChainId;
  network: NetworkMode;
  /** ETH：Safe 地址；SOL：Squads 多签 PDA；BTC：描述符 */
  address: string;
  threshold: number;
  /** ETH/SOL：成员地址；BTC：成员 xpub（带指纹和路径） */
  members: string[];
  /** BTC 专用：sortedmulti 描述符 */
  descriptor?: string;
  /** 链相关的附加信息，如 ETH 的 saltNonce、SOL 的 vault 地址 */
  meta?: Record<string, string>;
  createdAt: number;
};

/** 待签名的交易提案（跨链统一展示） */
export type PendingProposal = {
  id: string;
  walletId: string;
  to: string;
  /** 最小单位（wei / lamports / sats）的十进制字符串 */
  amount: string;
  confirmations: number;
  threshold: number;
  signedByMe: boolean;
  executable: boolean;
};
