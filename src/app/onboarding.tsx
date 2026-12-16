import { useState } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { router } from 'expo-router';
import { createMnemonic, isValidMnemonic } from '../core/mnemonic';
import { saveMnemonic } from '../core/vault';
import { Button, Card, Field, s } from '../ui';

export default function Onboarding() {
  const [generated, setGenerated] = useState<string | null>(null);
  const [imported, setImported] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(mnemonic: string) {
    if (!isValidMnemonic(mnemonic)) return Alert.alert('助记词无效', '请检查单词和顺序');
    setBusy(true);
    try {
      await saveMnemonic(mnemonic.trim());
      router.replace('/');
    } catch (e) {
      Alert.alert('保存失败', String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={s.screen}>
      <Text style={s.title}>新建密钥</Text>
      {generated ? (
        <Card>
          <Text style={s.muted}>请把下面 24 个单词按顺序抄在纸上，离线保存。丢失将无法找回，泄露会被盗。</Text>
          <Text style={s.mono}>{generated}</Text>
          <Button title="我已抄写，保存" disabled={busy} onPress={() => save(generated)} />
        </Card>
      ) : (
        <Button title="生成新的助记词" onPress={() => setGenerated(createMnemonic())} />
      )}

      <Text style={s.title}>导入已有密钥</Text>
      <Field label="助记词（12 或 24 个单词，空格分隔）" value={imported} onChangeText={setImported} multiline secureTextEntry={false} />
      <Button title="导入" variant="secondary" disabled={busy || !imported} onPress={() => save(imported)} />
    </ScrollView>
  );
}
