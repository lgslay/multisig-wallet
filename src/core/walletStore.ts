import * as SecureStore from 'expo-secure-store';
import type { MultisigWallet } from '../chains/types';

/** 多签钱包元数据（地址、成员、门槛），不含私钥，读取无需生物识别 */
const KEY = 'msw.wallets.v1';

export async function listWallets(): Promise<MultisigWallet[]> {
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? (JSON.parse(raw) as MultisigWallet[]) : [];
}

export async function getWallet(id: string): Promise<MultisigWallet | undefined> {
  return (await listWallets()).find((w) => w.id === id);
}

export async function saveWallet(wallet: MultisigWallet): Promise<void> {
  const all = (await listWallets()).filter((w) => w.id !== wallet.id);
  await SecureStore.setItemAsync(KEY, JSON.stringify([...all, wallet]));
}

export async function removeWallet(id: string): Promise<void> {
  const all = (await listWallets()).filter((w) => w.id !== id);
  await SecureStore.setItemAsync(KEY, JSON.stringify(all));
}
