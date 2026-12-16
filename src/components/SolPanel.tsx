import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import type { MultisigWallet } from '../chains/types';
import { approveSolProposal, executeSolProposal, proposeSolTransfer, solConnection } from '../chains/sol/squads';
import { deriveSolKeypair } from '../core/derive';
import { Button, Card, Field, s } from '../ui';
import { withSeed } from './useSeed';

export function SolPanel({ wallet }: { wallet: MultisigWallet }) {
  const multisigPda = new PublicKey(wallet.address);
  const conn = solConnection(wallet.network);
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [index, setIndex] = useState('');

  const propose = () =>
    withSeed('验证身份以发起转账', async (seed) => {
      const idx = await proposeSolTransfer({
        conn, member: deriveSolKeypair(seed), multisigPda,
        to: new PublicKey(to),
        lamports: BigInt(Math.round(parseFloat(amount) * LAMPORTS_PER_SOL)),
      });
      Alert.alert('提案已创建', `编号 #${idx}，请通知其他成员签名`);
    });

  const approve = () =>
    withSeed('验证身份以签名', async (seed) => {
      await approveSolProposal({ conn, member: deriveSolKeypair(seed), multisigPda, transactionIndex: BigInt(index) });
      Alert.alert('已签名');
    });

  const execute = () =>
    withSeed('验证身份以执行交易', async (seed) => {
      const sig = await executeSolProposal({ conn, member: deriveSolKeypair(seed), multisigPda, transactionIndex: BigInt(index) });
      Alert.alert('已执行', sig);
    });

  return (
    <>
      <Card>
        <Text style={s.label}>Vault 地址（收款用这个）</Text>
        <Text selectable style={s.mono}>{wallet.meta?.vault}</Text>
        <Text style={s.label}>多签账户</Text>
        <Text selectable style={s.mono}>{wallet.address}</Text>
      </Card>
      <Card>
        <Text style={s.text}>发起转账</Text>
        <Field label="收款地址" value={to} onChangeText={setTo} />
        <Field label="金额（SOL）" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Button title="发起并签名" disabled={!to || !amount} onPress={propose} />
      </Card>
      <Card>
        <Text style={s.text}>处理提案</Text>
        <Field label="提案编号" value={index} onChangeText={setIndex} keyboardType="number-pad" />
        <Button title="签名确认" variant="secondary" disabled={!index} onPress={approve} />
        <Button title="执行上链" disabled={!index} onPress={execute} />
      </Card>
    </>
  );
}
