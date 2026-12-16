/** 链和网络配置。开发阶段默认走测试网。 */
export type ChainId = 'eth' | 'btc' | 'sol';
export type NetworkMode = 'mainnet' | 'testnet';

export const ETH_NETWORKS = {
  mainnet: { chainId: 1n, rpcUrl: 'https://ethereum-rpc.publicnode.com', name: 'Ethereum' },
  testnet: { chainId: 11155111n, rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com', name: 'Sepolia' },
} as const;

export const SOL_NETWORKS = {
  mainnet: { rpcUrl: 'https://api.mainnet-beta.solana.com', name: 'Solana' },
  testnet: { rpcUrl: 'https://api.devnet.solana.com', name: 'Solana Devnet' },
} as const;

export const BTC_NETWORKS = {
  mainnet: { esploraUrl: 'https://mempool.space/api', name: 'Bitcoin' },
  testnet: { esploraUrl: 'https://mempool.space/testnet4/api', name: 'Bitcoin Testnet4' },
} as const;

/** Safe 交易服务需要 API Key，在 https://developer.safe.global 申请，放到 EXPO_PUBLIC_SAFE_API_KEY */
export const SAFE_API_KEY = process.env.EXPO_PUBLIC_SAFE_API_KEY ?? '';
