import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import type { MultisigWallet } from '../../chains/types';
import { getWallet } from '../../core/walletStore';
import { EthPanel } from '../../components/EthPanel';
import { SolPanel } from '../../components/SolPanel';
import { BtcPanel } from '../../components/BtcPanel';
import { s } from '../../ui';

export default function WalletScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [wallet, setWallet] = useState<MultisigWallet | null>(null);

  useEffect(() => { getWallet(id).then((w) => setWallet(w ?? null)); }, [id]);
  if (!wallet) return null;

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Text style={s.title}>{wallet.name}</Text>
      <Text style={s.muted}>
        {wallet.threshold}/{wallet.members.length} 签名 · {wallet.network === 'mainnet' ? '主网' : '测试网'}
      </Text>
      {wallet.chain === 'eth' && <EthPanel wallet={wallet} />}
      {wallet.chain === 'sol' && <SolPanel wallet={wallet} />}
      {wallet.chain === 'btc' && <BtcPanel wallet={wallet} />}
    </ScrollView>
  );
}
