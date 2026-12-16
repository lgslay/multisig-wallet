import { useMemo, useState } from 'react';
import { Alert, Text } from 'react-native';
import type { MultisigWallet } from '../chains/types';
import {
  combinePsbts, createPsbt, deriveMultisigAddress, finalizePsbt, signPsbt, signatureCount, type BtcPolicy,
} from '../chains/btc/multisig';
import { broadcast, estimateVsize, fetchFeeEstimates, fetchUtxos } from '../chains/btc/esplora';
import { parseCosigner } from '../core/cosignerKey';
import { Button, Card, Field, s } from '../ui';
import { withSeed } from './useSeed';

/**
 * 第一版只用 0 号收款地址和 0 号找零地址；PSBT 以文本复制粘贴的方式在成员间传递，
 * 后续接入二维码和协作后端。
 */
export function BtcPanel({ wallet }: { wallet: MultisigWallet }) {
  const policy: BtcPolicy = useMemo(
    () => ({ mode: wallet.network, threshold: wallet.threshold, cosigners: wallet.members.map(parseCosigner) }),
    [wallet],
  );
  const receive = useMemo(() => deriveMultisigAddress(policy, 0).address, [policy]);
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [psbt, setPsbt] = useState('');
  const [other, setOther] = useState('');

  const sigs = useMemo(() => {
    try { return psbt ? Math.min(...signatureCount(psbt, wallet.network)) : 0; } catch { return -1; }
  }, [psbt, wallet.network]);

  const propose = () =>
    withSeed('验证身份以发起转账', async (seed) => {
      const utxos = await fetchUtxos(wallet.network, receive);
      if (utxos.length === 0) throw new Error('没有可用余额');
      const rates = await fetchFeeEstimates(wallet.network);
      const rate = rates['6'] ?? 2;
      const fee = BigInt(Math.ceil(estimateVsize(utxos.length, 2, wallet.threshold, wallet.members.length) * rate));
      const unsigned = createPsbt({
        policy,
        utxos: utxos.map((u) => ({ txid: u.txid, vout: u.vout, value: BigInt(u.value), change: false, index: 0 })),
        to,
        amount: BigInt(Math.round(parseFloat(amount) * 1e8)),
        fee,
        changeIndex: 0,
      });
      setPsbt(signPsbt(unsigned, seed, wallet.network));
    });

  const sign = () => withSeed('验证身份以签名', async (seed) => setPsbt(signPsbt(psbt, seed, wallet.network)));

  const merge = () => {
    try { setPsbt(combinePsbts([psbt, other], wallet.network)); setOther(''); }
    catch (e) { Alert.alert('合并失败', String(e)); }
  };

  const send = async () => {
    try {
      const txid = await broadcast(wallet.network, finalizePsbt(psbt, wallet.network));
      Alert.alert('已广播', txid); setPsbt('');
    } catch (e) { Alert.alert('广播失败', String(e)); }
  };

  return (
    <>
      <Card>
        <Text style={s.label}>收款地址</Text>
        <Text selectable style={s.mono}>{receive}</Text>
      </Card>
      <Card>
        <Text style={s.text}>发起转账</Text>
        <Field label="收款地址" value={to} onChangeText={setTo} />
        <Field label="金额（BTC）" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Button title="生成交易并签名" disabled={!to || !amount} onPress={propose} />
      </Card>
      <Card>
        <Text style={s.text}>PSBT（复制发给其他成员，或粘贴别人发来的）</Text>
        <Field label={sigs < 0 ? '无法解析' : `已签 ${sigs}/${wallet.threshold}`} value={psbt} onChangeText={setPsbt} multiline style={{ minHeight: 100 }} />
        <Button title="用我的密钥签名" variant="secondary" disabled={!psbt} onPress={sign} />
        <Field label="合并另一位成员签过的 PSBT" value={other} onChangeText={setOther} multiline />
        <Button title="合并" variant="secondary" disabled={!psbt || !other} onPress={merge} />
        <Button title="广播交易" disabled={sigs < wallet.threshold} onPress={send} />
      </Card>
      <Card>
        <Text style={s.label}>描述符（备份用，可导入 Sparrow）</Text>
        <Text selectable style={s.mono}>{wallet.descriptor}</Text>
      </Card>
    </>
  );
}
