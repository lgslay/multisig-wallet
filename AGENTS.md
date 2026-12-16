# AGENTS.md：多签钱包开发规范（每次开发前必读）

> 这份文件是本仓库的唯一事实来源。凡是与你的记忆、训练数据或之前对话不一致的地方，一律以本文件和仓库里的实际代码为准。
> 每次开始任务前完整阅读本文件；每次任务结束前更新第 9 节"当前进度"。

## 1. 项目是什么

支持安卓和 iOS 的多签钱包，覆盖 ETH、BTC、SOL 三条链。React Native + Expo（SDK 58），TypeScript strict，一套代码两端运行。

| 链 | 多签方案 | 库 | 成员协作方式 |
|---|---|---|---|
| ETH | Safe 合约多签 | `@safe-global/protocol-kit` v8、`@safe-global/api-kit` v5、`viem` | Safe 官方交易服务（需要 `EXPO_PUBLIC_SAFE_API_KEY`） |
| SOL | Squads v4 | `@sqds/multisig` v2、`@solana/web3.js` v1 | 提案、投票都在链上 |
| BTC | 原生 P2WSH `sortedmulti` | `bitcoinjs-lib` v7、`@scure/bip32`、`@noble/curves` | PSBT 文本传递（后续加二维码和协作后端） |

默认测试网：Sepolia、Solana Devnet、Bitcoin Testnet4。网络配置集中在 `src/chains/networks.ts`。

## 2. 目录结构

```
index.ts                 入口：先加载 src/polyfills，再加载 expo-router
src/app/                 页面（Expo Router，每个文件是一个路由，这里不放其他代码）
  _layout.tsx  index.tsx  onboarding.tsx  profile.tsx  create.tsx  wallet/[id].tsx
src/components/          各链钱包面板 EthPanel / SolPanel / BtcPanel，withSeed 签名辅助
src/chains/
  networks.ts            RPC、链 ID、Esplora 地址
  types.ts               MultisigWallet、PendingProposal
  eth/safe.ts            预测地址、部署、提案、确认、执行、查询待签
  sol/squads.ts          创建多签、提案、投票、执行
  btc/multisig.ts        描述符、地址派生、PSBT 构造/签名/合并/最终化
  btc/esplora.ts         UTXO、费率、广播、体积估算
src/core/
  mnemonic.ts            BIP39 生成、校验、转 seed
  derive.ts              三条链密钥派生（路径见第 4 节）
  slip10.ts              ed25519 SLIP-0010 派生（Solana）
  vault.ts               助记词安全存储（需生物识别）
  walletStore.ts         多签钱包元数据（不含私钥）
  cosignerKey.ts         BTC 成员公钥文本格式 [指纹/路径]xpub
src/ui.tsx               颜色和基础组件（Button / Field / Card）
tests/                   vitest 单元测试（纯逻辑，不依赖 React Native）
```

新增链相关逻辑放 `src/chains/<链>/`，与 UI 无关的通用逻辑放 `src/core/`，页面只做组装。

## 3. 安全红线（违反任何一条都不能合并）

1. 私钥和助记词永远不离开设备：不上传、不写日志、不放进剪贴板、不进入崩溃报告、不存入 `walletStore`。
2. 助记词只通过 `src/core/vault.ts` 读写，存储选项必须保持 `requireAuthentication: true` 和 `WHEN_UNLOCKED_THIS_DEVICE_ONLY`。
3. 每次签名都通过 `withSeed()` 现取现用，不缓存 seed 或私钥到 state、全局变量或模块变量。
4. 不自己实现密码学原语。只用已在依赖里的审计库：`@scure/*`、`@noble/*`、`viem`、`bitcoinjs-lib`、`@solana/web3.js`。`slip10.ts` 是唯一例外，改动它必须同时更新测试向量。
5. 随机数只来自 `crypto.getRandomValues`（由 `react-native-get-random-values` 提供），禁止 `Math.random` 用于任何密钥、nonce 或 salt 之外的安全场景。
6. 默认网络保持测试网。任何涉及主网的改动要在 PR 描述里明确写出。
7. 新增依赖前说明理由；涉及密钥或签名的依赖要求有审计记录或广泛使用。

## 4. 关键约定（不要凭记忆改）

- 派生路径：ETH `m/44'/60'/0'/0/0`，SOL `m/44'/501'/0'/0'`，BTC `m/48'/0'/0'/2'`（测试网 `m/48'/1'/0'/2'`）。改路径会导致用户地址变化，禁止随意修改。
- BTC 多签：P2WSH + BIP67 公钥排序；收款地址 `<xpub>/0/i`，找零 `<xpub>/1/i`；描述符格式 `wsh(sortedmulti(m,[fp/48h/..]xpub/<0;1>/*,...))`，必须保持与 Sparrow / Bitcoin Core 兼容。
- BTC 金额一律用 `bigint` sats；ETH 用 wei（`parseEther`）；SOL 用 lamports（`bigint`）。
- 签名校验使用 `secp256k1.verify(..., { prehash: false })`，签名时 `HDKey.sign` 已是不预哈希。
- Safe：每次提案前用 `api.getNextNonce()` 取 nonce；`saltNonce` 存在 `wallet.meta.saltNonce`，部署时必须用同一个值才能得到同一地址。
- Squads：收款地址是 vault PDA（index 0），不是多签 PDA；提案编号是 `transactionIndex`（bigint）。
- 金额、地址等用户输入在进入链模块前要校验格式。

## 5. 不要相信记忆，先查证

- Expo、Safe SDK、Squads SDK、bitcoinjs-lib 都有频繁的破坏性更新。写调用前先看 `node_modules/<包>/` 里的 `.d.ts` 类型定义，或对应版本的官方文档，不要凭印象写 API。
- 不确定某个函数、文件、字段是否存在时，先用搜索确认（如 `grep -rn`），不要假设。
- 不编造测试结果、交易哈希或运行输出。没跑过就写"未验证"。

## 6. Expo 规范

- Expo 每个 SDK 版本都有破坏性变更。写 Expo / EAS / React Native API 前：先看 `package.json` 里 `expo` 的主版本，再查对应版本文档 `https://docs.expo.dev/versions/v<major>.0.0/`；其他问题查 https://docs.expo.dev/llms.txt。
- 安装 Expo 相关包用 `npx expo install <包>`（自动匹配 SDK 版本）；纯 JS 库可用 `npm install`。
- 路由只用 Expo Router，`Link`、`router`、`useLocalSearchParams` 从 `expo-router` 导入。
- `ios/`、`android/` 目录是自动生成的，不要手动创建或修改；原生配置改 `app.json` 和 config plugin。
- 用到原生模块（安全存储、生物识别），不能用 Expo Go，需要开发构建：`npx expo run:android|ios` 或 `npx eas-cli@latest build --profile development`。
- 优先使用 Expo 官方模块，再考虑第三方库。

## 7. 命令

```bash
npm install
npm test            # vitest 单元测试
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
npx expo run:android   # 真机/模拟器运行（iOS 需要 macOS）
```

## 8. 完成标准（每个任务都要满足）

1. `npm run typecheck`、`npm run lint`、`npm test` 全部通过。
2. 新增或修改链逻辑、密钥逻辑必须补单元测试；能用公开测试向量的就用测试向量。
3. 涉及真实网络的流程，在测试网上验证后在第 9 节记录结果（交易哈希或"未验证"）。
4. 在新分支上开发，提交信息用英文祈使句，一个提交做一件事。
5. 更新第 9 节进度；架构或约定有变化时同步更新本文件对应章节。

## 9. 当前进度

更新时间：2026-12-16

已完成：
- 项目骨架、助记词生成/导入、安全存储、三条链密钥派生（有测试向量）
- ETH Safe：预测地址、部署、提案、确认、执行、查询待签（未在测试网验证）
- SOL Squads：创建、提案、投票、执行（未在测试网验证）
- BTC：描述符、地址、PSBT 构造/签名/合并/最终化（单元测试覆盖 2-of-3），Esplora 查询与广播（未在测试网验证）
- 基础界面：首页、创建/导入、我的签名地址、新建多签、钱包详情

待办（按优先级）：
1. 三条链测试网端到端联调，记录交易哈希
2. 余额显示（三条链）
3. SOL 待签提案列表（目前要手动输入提案编号）
4. BTC：多地址扫描（gap limit）、二维码传递 PSBT、协作后端
5. 二维码扫描/展示地址和成员公钥
6. 加入已有多签（ETH 通过地址导入、SOL 通过多签 PDA 导入、BTC 通过描述符导入）
7. WalletConnect（ETH）
8. 交易详情确认页：签名前清楚展示收款地址、金额、手续费
9. 主网上线前的安全审计
