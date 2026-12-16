import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';

/**
 * 助记词保存在系统安全存储里（iOS Keychain / Android Keystore），
 * 读取时要求生物识别或设备密码。
 */
const MNEMONIC_KEY = 'msw.mnemonic.v1';

export async function hasMnemonic(): Promise<boolean> {
  // 只检查是否存在，不触发生物识别
  return (await SecureStore.getItemAsync(`${MNEMONIC_KEY}.exists`)) === '1';
}

export async function saveMnemonic(mnemonic: string): Promise<void> {
  await SecureStore.setItemAsync(MNEMONIC_KEY, mnemonic, {
    requireAuthentication: true,
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    authenticationPrompt: '验证身份以保存钱包',
  });
  await SecureStore.setItemAsync(`${MNEMONIC_KEY}.exists`, '1');
}

export async function loadMnemonic(reason = '验证身份以签名'): Promise<string> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  if (!hasHardware) throw new Error('设备不支持生物识别或设备密码，无法安全读取密钥');
  const value = await SecureStore.getItemAsync(MNEMONIC_KEY, {
    requireAuthentication: true,
    authenticationPrompt: reason,
  });
  if (!value) throw new Error('未找到钱包，请先创建或导入');
  return value;
}

export async function wipeMnemonic(): Promise<void> {
  await SecureStore.deleteItemAsync(MNEMONIC_KEY);
  await SecureStore.deleteItemAsync(`${MNEMONIC_KEY}.exists`);
}
