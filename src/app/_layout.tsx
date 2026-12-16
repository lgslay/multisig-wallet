import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../ui';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: '多签钱包' }} />
        <Stack.Screen name="onboarding" options={{ title: '创建或导入' }} />
        <Stack.Screen name="profile" options={{ title: '我的签名地址' }} />
        <Stack.Screen name="create" options={{ title: '新建多签' }} />
        <Stack.Screen name="wallet/[id]" options={{ title: '钱包详情' }} />
      </Stack>
    </>
  );
}
