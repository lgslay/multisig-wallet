# 多签钱包（ETH / BTC / SOL）

一个支持安卓和 iOS 的多签钱包，React Native + Expo 开发，一套代码两端运行。

| 链 | 多签方案 | 成员间如何协作 |
|---|---|---|
| ETH | [Safe](https://safe.global) 合约多签 | Safe 官方交易服务同步待签交易 |
| SOL | [Squads v4](https://squads.so) 多签程序 | 提案和投票都在链上 |
| BTC | 原生 P2WSH `sortedmulti`（BIP48/67/174） | PSBT 文本复制粘贴（后续加二维码和协作后端） |

## 安全模型

- 每个成员用一套 24 词助记词派生三条链的签名密钥：ETH `m/44'/60'/0'/0/0`，SOL `m/44'/501'/0'/0'`，BTC `m/48'/0'/0'/2'`（测试网 `1'`）。
- 助记词存在系统安全存储里（iOS Keychain / Android Keystore），仅本机可用，每次签名都要生物识别或设备密码。
- 私钥不离开手机，成员之间只交换公开信息（地址、xpub、待签交易）。
- BTC 描述符可导入 Sparrow / Bitcoin Core 做备份和核对。

## 目录

```
src/
  app/            页面（Expo Router）
  components/     各链钱包面板
  chains/eth/     Safe 创建、提案、确认、执行
  chains/sol/     Squads 创建、提案、投票、执行
  chains/btc/     多签地址、PSBT 构造/签名/合并/最终化、Esplora 查询广播
  core/           助记词、密钥派生、安全存储、钱包列表
tests/            派生和 BTC 多签单元测试
```

## 开发

```bash
npm install
cp .env.example .env.local   # 填入 Safe API Key
npm test                     # 单元测试
npm run typecheck
npx expo run:android         # 或 run:ios（需要 macOS）
```

本项目用到原生模块（安全存储、生物识别），不能直接用 Expo Go 运行，需要开发构建：本地 `npx expo run:android|ios`，或云端 `npx eas-cli@latest build --profile development`。

默认使用测试网（Sepolia、Solana Devnet、Bitcoin Testnet4），创建钱包时可切换主网。

## 状态

骨架阶段：核心逻辑已完成，BTC 多签和三条链的密钥派生有单元测试；三条链的真实网络流程还需要在测试网上联调。
