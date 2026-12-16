import { useState } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { router } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { PublicKey } from '@solana/web3.js';
import { getAddress, type Address } from 'viem';
import type { ChainId, NetworkMode } from '../chains/networks';
import type { MultisigWallet } from '../chains/types';
import { predictSafeAddress } from '../chains/eth/safe';
import { createSquadsMultisig, solConnection } from '../chains/sol/squads';
import { makeDescriptor } from '../chains/btc/multisig';
import { parseCosigner } from '../core/cosignerKey';
import { loadMnemonic } from '../core/vault';
import { mnemonicToSeed } from '../core/mnemonic';
import { deriveSolKeypair } from '../core/derive';
import { saveWallet } from '../core/walletStore';
import { Button, Field, s } from '../ui';

const CHAINS: { id: ChainId; label: string }[] = [
  { id: 'eth', label: 'ETH' },
  { id: 'btc', label: 'BTC' },
  { id: 'sol', label: 'SOL' },
];

export default function Create() {
  const [chain, setChain] = useState<ChainId>('eth');
  const [network, setNetwork] = useState<NetworkMode>('testnet');
  const [name, setName] = useState('');
  const [membersText, setMembersText] = useState('');
  const [threshold, setThreshold] = useState('2');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const members = membersText.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const m = parseInt(threshold, 10);
    if (members.length < 2) return Alert.alert('至少需要 2 个成员');
    if (!(m >= 1 && m <= members.length)) return Alert.alert('门槛必须在 1 到成员数之间');

    setBusy(true);
    try {
      const base = { id: randomUUID(), name: name || `${chain.toUpperCase()} 多签`, chain, network, threshold: m, createdAt: Date.now() };
      let wallet: MultisigWallet;

      if (chain === 'eth') {
        const owners = members.map((a) => getAddress(a)) as Address[];
        const saltNonce = Date.now().toString();
        const address = await predictSafeAddress({ mode: network, owners, threshold: m, saltNonce });
        wallet = { ...base, address, members: owners, meta: { saltNonce } };
      } else if (chain === 'sol') {
        const keys = members.map((k) => new PublicKey(k));
        const seed = mnemonicToSeed(await loadMnemonic('验证身份以创建 Squads 多签'));
        const { multisigPda, vault } = await createSquadsMultisig({
          conn: solConnection(network),
          creator: deriveSolKeypair(seed),
          members: keys,
          threshold: m,
        });
        wallet = { ...base, address: multisigPda.toBase58(), members: keys.map((k) => k.toBase58()), meta: { vault: vault.toBase58() } };
      } else {
        const cosigners = members.map(parseCosigner);
        const wrongNet = cosigners.some((c) => c.xpub.startsWith(network === 'mainnet' ? 'tpub' : 'xpub'));
        if (wrongNet) throw new Error('成员公钥的网络（主网/测试网）和所选网络不一致');
        const descriptor = makeDescriptor({ mode: network, threshold: m, cosigners });
        wallet = { ...base, address: descriptor, descriptor, members };
      }

      await saveWallet(wallet);
      router.replace(`/wallet/${wallet.id}`);
    } catch (e) {
      Alert.alert('创建失败', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const memberHint = {
    eth: '每行一个 ETH 地址（包括你自己）',
    sol: '每行一个 SOL 地址（包括你自己，创建时由你支付租金）',
    btc: '每行一个 BTC 成员公钥，格式 [指纹/48h/…]xpub（包括你自己）',
  }[chain];

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Text style={s.label}>链</Text>
      {CHAINS.map((c) => (
        <Button key={c.id} title={c.label} variant={chain === c.id ? 'primary' : 'secondary'} onPress={() => setChain(c.id)} />
      ))}
      <Button
        title={network === 'testnet' ? '当前：测试网（点击切换主网）' : '当前：主网（点击切换测试网）'}
        variant="secondary"
        onPress={() => setNetwork(network === 'testnet' ? 'mainnet' : 'testnet')}
      />
      <Field label="名称" value={name} onChangeText={setName} placeholder="例如：团队金库" />
      <Field label={memberHint} value={membersText} onChangeText={setMembersText} multiline style={{ minHeight: 120 }} />
      <Field label="需要几人签名" value={threshold} onChangeText={setThreshold} keyboardType="number-pad" />
      <Button title={busy ? '创建中…' : '创建'} disabled={busy} onPress={submit} />
    </ScrollView>
  );
}
