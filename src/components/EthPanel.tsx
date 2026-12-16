import { useCallback, useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import type { Address } from 'viem';
import type { MultisigWallet } from '../chains/types';
import { confirmEthProposal, deploySafe, executeEthProposal, listEthPending, proposeEthTransfer } from '../chains/eth/safe';
import { deriveEthPrivateKey } from '../core/derive';
import { Button, Card, Field, s } from '../ui';
import { withSeed } from './useSeed';

type Pending = Awaited<ReturnType<typeof listEthPending>>[number];

export function EthPanel({ wallet }: { wallet: MultisigWallet }) {
  const safeAddress = wallet.address as Address;
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [pending, setPending] = useState<Pending[]>([]);

  const refresh = useCallback(
    () => listEthPending(wallet.network, safeAddress).then(setPending).catch(() => setPending([])),
    [wallet.network, safeAddress],
  );
  useEffect(() => { refresh(); }, [refresh]);

  const deploy = () =>
    withSeed('验证身份以部署 Safe', async (seed) => {
      const r = await deploySafe({
        mode: wallet.network,
        owners: wallet.members as Address[],
        threshold: wallet.threshold,
        saltNonce: wallet.meta?.saltNonce ?? '',
        privateKey: deriveEthPrivateKey(seed),
      });
      Alert.alert(r.txHash ? '部署交易已发送' : '已部署', r.txHash ?? r.address);
    });

  const propose = () =>
    withSeed('验证身份以发起转账', async (seed) => {
      await proposeEthTransfer({ mode: wallet.network, safeAddress, privateKey: deriveEthPrivateKey(seed), to: to as Address, amountEth: amount });
      setTo(''); setAmount(''); refresh();
    });

  const confirm = (hash: string) =>
    withSeed('验证身份以签名', async (seed) => {
      await confirmEthProposal({ mode: wallet.network, safeAddress, privateKey: deriveEthPrivateKey(seed), safeTxHash: hash });
      refresh();
    });

  const execute = (hash: string) =>
    withSeed('验证身份以执行交易', async (seed) => {
      const tx = await executeEthProposal({ mode: wallet.network, safeAddress, privateKey: deriveEthPrivateKey(seed), safeTxHash: hash });
      Alert.alert('已发送', tx); refresh();
    });

  return (
    <>
      <Card>
        <Text style={s.label}>Safe 地址（收款）</Text>
        <Text selectable style={s.mono}>{safeAddress}</Text>
        <Text style={s.muted}>首次使用前需要部署合约，部署前也可以先往这个地址收款。</Text>
        <Button title="部署 Safe 合约" variant="secondary" onPress={deploy} />
      </Card>
      <Card>
        <Text style={s.text}>发起转账</Text>
        <Field label="收款地址" value={to} onChangeText={setTo} />
        <Field label="金额（ETH）" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Button title="发起并签名" disabled={!to || !amount} onPress={propose} />
      </Card>
      <Text style={s.text}>待签名</Text>
      {pending.length === 0 && <Text style={s.muted}>暂无</Text>}
      {pending.map((p) => {
        const n = p.confirmations?.length ?? 0;
        return (
          <Card key={p.safeTxHash}>
            <Text style={s.mono}>→ {p.to}</Text>
            <Text style={s.muted}>{p.value} wei · 已签 {n}/{p.confirmationsRequired}</Text>
            <Button title="签名确认" variant="secondary" onPress={() => confirm(p.safeTxHash)} />
            {n >= p.confirmationsRequired && <Button title="执行上链" onPress={() => execute(p.safeTxHash)} />}
          </Card>
        );
      })}
      <Button title="刷新" variant="secondary" onPress={refresh} />
    </>
  );
}

