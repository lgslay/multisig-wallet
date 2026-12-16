import { Alert } from 'react-native';
import { loadMnemonic } from '../core/vault';
import { mnemonicToSeed } from '../core/mnemonic';

/** 每次签名前读取助记词（触发生物识别），出错时弹窗 */
export async function withSeed<T>(reason: string, fn: (seed: Uint8Array) => Promise<T>): Promise<T | undefined> {
  try {
    const seed = mnemonicToSeed(await loadMnemonic(reason));
    return await fn(seed);
  } catch (e) {
    Alert.alert('操作失败', e instanceof Error ? e.message : String(e));
    return undefined;
  }
}
