import Safe from '@safe-global/protocol-kit';
import SafeApiKit from '@safe-global/api-kit';
import { createWalletClient, http, parseEther, type Address, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { mainnet, sepolia } from 'viem/chains';
import { ETH_NETWORKS, SAFE_API_KEY, type NetworkMode } from '../networks';

/**
 * ETH 多签：基于 Safe 合约。
 * 流程：预测地址 → 部署 → 发起提案（签第一笔）→ 其他成员确认 → 够数后执行。
 * 待签交易通过 Safe 官方交易服务在成员之间同步。
 */

function apiKit(mode: NetworkMode) {
  return new SafeApiKit({ chainId: ETH_NETWORKS[mode].chainId, apiKey: SAFE_API_KEY });
}

export type CreateSafeParams = {
  mode: NetworkMode;
  owners: Address[];
  threshold: number;
  /** 不同 saltNonce 会得到不同地址；同样参数可重复预测出同一地址 */
  saltNonce?: string;
};

function predicted(p: CreateSafeParams) {
  if (p.threshold < 1 || p.threshold > p.owners.length) throw new Error('门槛必须在 1 到成员数之间');
  return {
    safeAccountConfig: { owners: p.owners, threshold: p.threshold },
    safeDeploymentConfig: { saltNonce: p.saltNonce ?? Date.now().toString() },
  };
}

/** 预测 Safe 地址（部署前就能收款） */
export async function predictSafeAddress(p: CreateSafeParams & { saltNonce: string }): Promise<Address> {
  const kit = await Safe.init({ provider: ETH_NETWORKS[p.mode].rpcUrl, predictedSafe: predicted(p) });
  return (await kit.getAddress()) as Address;
}

/** 用当前成员的私钥支付 gas，部署 Safe */
export async function deploySafe(p: CreateSafeParams & { saltNonce: string; privateKey: Hex }) {
  const net = ETH_NETWORKS[p.mode];
  const kit = await Safe.init({ provider: net.rpcUrl, signer: p.privateKey, predictedSafe: predicted(p) });
  const address = (await kit.getAddress()) as Address;
  if (await kit.isSafeDeployed()) return { address, txHash: null };

  const tx = await kit.createSafeDeploymentTransaction();
  const wallet = createWalletClient({
    account: privateKeyToAccount(p.privateKey),
    chain: p.mode === 'mainnet' ? mainnet : sepolia,
    transport: http(net.rpcUrl),
  });
  const txHash = await wallet.sendTransaction({
    to: tx.to as Address,
    data: tx.data as Hex,
    value: BigInt(tx.value),
  });
  return { address, txHash };
}

async function connect(mode: NetworkMode, safeAddress: Address, privateKey: Hex) {
  return Safe.init({ provider: ETH_NETWORKS[mode].rpcUrl, signer: privateKey, safeAddress });
}

/** 发起 ETH 转账提案，并附上发起人的签名 */
export async function proposeEthTransfer(p: {
  mode: NetworkMode;
  safeAddress: Address;
  privateKey: Hex;
  to: Address;
  /** 以 ETH 为单位的十进制字符串，如 "0.01" */
  amountEth: string;
}): Promise<string> {
  const kit = await connect(p.mode, p.safeAddress, p.privateKey);
  const api = apiKit(p.mode);
  const nonce = Number(await api.getNextNonce(p.safeAddress));
  const tx = await kit.createTransaction({
    transactions: [{ to: p.to, value: parseEther(p.amountEth).toString(), data: '0x' }],
    options: { nonce },
  });
  const safeTxHash = await kit.getTransactionHash(tx);
  const sig = await kit.signHash(safeTxHash);
  await api.proposeTransaction({
    safeAddress: p.safeAddress,
    safeTransactionData: tx.data,
    safeTxHash,
    senderAddress: privateKeyToAccount(p.privateKey).address,
    senderSignature: sig.data,
  });
  return safeTxHash;
}

/** 其他成员确认（签名）一个提案 */
export async function confirmEthProposal(p: {
  mode: NetworkMode;
  safeAddress: Address;
  privateKey: Hex;
  safeTxHash: string;
}) {
  const kit = await connect(p.mode, p.safeAddress, p.privateKey);
  const sig = await kit.signHash(p.safeTxHash);
  await apiKit(p.mode).confirmTransaction(p.safeTxHash, sig.data);
}

/** 签名够数后由任一成员执行上链 */
export async function executeEthProposal(p: {
  mode: NetworkMode;
  safeAddress: Address;
  privateKey: Hex;
  safeTxHash: string;
}) {
  const kit = await connect(p.mode, p.safeAddress, p.privateKey);
  const tx = await apiKit(p.mode).getTransaction(p.safeTxHash);
  const result = await kit.executeTransaction(tx);
  return result.hash;
}

export async function listEthPending(mode: NetworkMode, safeAddress: Address) {
  const res = await apiKit(mode).getPendingTransactions(safeAddress);
  return res.results;
}
