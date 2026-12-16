import { useState } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { loadMnemonic } from '../core/vault';
import { mnemonicToSeed } from '../core/mnemonic';
import { deriveBtcCosigner, deriveEthAddress, deriveSolKeypair } from '../core/derive';
import { formatCosigner } from '../core/cosignerKey';
import type { NetworkMode } from '../chains/networks';
import { Button, Card, s } from '../ui';

/** 展示本人在三条链上的签名地址，发给多签发起人用来添加成员 */
export default function Profile() {
  const [mode, setMode] = useState<NetworkMode>('testnet');
  const [info, setInfo] = useState<{ eth: string; sol: string; btc: string } | null>(null);

  async function reveal(m: NetworkMode) {
    try {
      const seed = mnemonicToSeed(await loadMnemonic('验证身份以显示签名地址'));
      setInfo({
        eth: deriveEthAddress(seed),
        sol: deriveSolKeypair(seed).publicKey.toBase58(),
        btc: formatCosigner(deriveBtcCosigner(seed, m)),
      });
      setMode(m);
    } catch (e) {
      Alert.alert('读取失败', String(e));
    }
  }

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Text style={s.muted}>以下都是公开信息，可以放心发给其他成员。</Text>
      {info ? (
        <>
          <Card><Text style={s.label}>ETH 地址</Text><Text selectable style={s.mono}>{info.eth}</Text></Card>
          <Card><Text style={s.label}>SOL 地址</Text><Text selectable style={s.mono}>{info.sol}</Text></Card>
          <Card>
            <Text style={s.label}>BTC 成员公钥（{mode === 'mainnet' ? '主网' : '测试网'}）</Text>
            <Text selectable style={s.mono}>{info.btc}</Text>
          </Card>
        </>
      ) : null}
      <Button title="显示测试网地址" onPress={() => reveal('testnet')} />
      <Button title="显示主网地址" variant="secondary" onPress={() => reveal('mainnet')} />
    </ScrollView>
  );
}
