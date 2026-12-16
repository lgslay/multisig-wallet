import { useCallback, useState } from 'react';
import { ScrollView, Text, Pressable } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { hasMnemonic } from '../core/vault';
import { listWallets } from '../core/walletStore';
import type { MultisigWallet } from '../chains/types';
import { Button, Card, s } from '../ui';

const CHAIN_LABEL = { eth: 'ETH · Safe', sol: 'SOL · Squads', btc: 'BTC · P2WSH' } as const;

export default function Home() {
  const [ready, setReady] = useState<boolean | null>(null);
  const [wallets, setWallets] = useState<MultisigWallet[]>([]);

  useFocusEffect(
    useCallback(() => {
      hasMnemonic().then(setReady);
      listWallets().then(setWallets);
    }, []),
  );

  if (ready === null) return null;

  if (!ready) {
    return (
      <ScrollView contentContainerStyle={s.screen}>
        <Text style={s.title}>欢迎</Text>
        <Text style={s.text}>先创建或导入你自己的签名密钥。密钥只保存在这台手机的安全芯片里。</Text>
        <Button title="开始" onPress={() => router.push('/onboarding')} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.screen}>
      {wallets.length === 0 && <Text style={s.muted}>还没有多签钱包。新建一个，或把你的签名地址发给发起人。</Text>}
      {wallets.map((w) => (
        <Pressable key={w.id} onPress={() => router.push(`/wallet/${w.id}`)}>
          <Card>
            <Text style={s.text}>{w.name}</Text>
            <Text style={s.muted}>
              {CHAIN_LABEL[w.chain]} · {w.threshold}/{w.members.length} · {w.network === 'mainnet' ? '主网' : '测试网'}
            </Text>
          </Card>
        </Pressable>
      ))}
      <Button title="新建多签钱包" onPress={() => router.push('/create')} />
      <Button title="我的签名地址" variant="secondary" onPress={() => router.push('/profile')} />
    </ScrollView>
  );
}
