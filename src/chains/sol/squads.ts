import * as multisig from '@sqds/multisig';
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  type TransactionSignature,
} from '@solana/web3.js';
import { SOL_NETWORKS, type NetworkMode } from '../networks';

/**
 * SOL 多签：基于 Squads v4 程序。
 * 提案、投票、执行都在链上完成，不需要额外后端。
 */

export function solConnection(mode: NetworkMode) {
  return new Connection(SOL_NETWORKS[mode].rpcUrl, 'confirmed');
}

async function confirm(conn: Connection, sig: TransactionSignature) {
  const latest = await conn.getLatestBlockhash();
  const res = await conn.confirmTransaction({ signature: sig, ...latest }, 'confirmed');
  if (res.value.err) throw new Error(`交易失败: ${JSON.stringify(res.value.err)}`);
  return sig;
}

export async function createSquadsMultisig(p: {
  conn: Connection;
  creator: Keypair;
  members: PublicKey[];
  threshold: number;
}) {
  if (p.threshold < 1 || p.threshold > p.members.length) throw new Error('门槛必须在 1 到成员数之间');
  const createKey = Keypair.generate();
  const [multisigPda] = multisig.getMultisigPda({ createKey: createKey.publicKey });
  const [programConfigPda] = multisig.getProgramConfigPda({});
  const programConfig = await multisig.accounts.ProgramConfig.fromAccountAddress(p.conn, programConfigPda);

  const sig = await multisig.rpc.multisigCreateV2({
    connection: p.conn,
    treasury: programConfig.treasury,
    createKey,
    creator: p.creator,
    multisigPda,
    configAuthority: null,
    threshold: p.threshold,
    members: p.members.map((key) => ({ key, permissions: multisig.types.Permissions.all() })),
    timeLock: 0,
    rentCollector: null,
  });
  await confirm(p.conn, sig);
  return { multisigPda, vault: vaultOf(multisigPda) };
}

/** 资金存放在多签的 vault（index 0）里，收款地址用这个 */
export function vaultOf(multisigPda: PublicKey): PublicKey {
  return multisig.getVaultPda({ multisigPda, index: 0 })[0];
}

export async function proposeSolTransfer(p: {
  conn: Connection;
  member: Keypair;
  multisigPda: PublicKey;
  to: PublicKey;
  lamports: bigint;
}): Promise<bigint> {
  const info = await multisig.accounts.Multisig.fromAccountAddress(p.conn, p.multisigPda);
  const transactionIndex = BigInt(info.transactionIndex.toString()) + 1n;
  const vault = vaultOf(p.multisigPda);

  const message = new TransactionMessage({
    payerKey: vault,
    recentBlockhash: (await p.conn.getLatestBlockhash()).blockhash,
    instructions: [SystemProgram.transfer({ fromPubkey: vault, toPubkey: p.to, lamports: p.lamports })],
  });

  await confirm(
    p.conn,
    await multisig.rpc.vaultTransactionCreate({
      connection: p.conn,
      feePayer: p.member,
      multisigPda: p.multisigPda,
      transactionIndex,
      creator: p.member.publicKey,
      vaultIndex: 0,
      ephemeralSigners: 0,
      transactionMessage: message,
    }),
  );
  await confirm(
    p.conn,
    await multisig.rpc.proposalCreate({
      connection: p.conn,
      feePayer: p.member,
      creator: p.member,
      multisigPda: p.multisigPda,
      transactionIndex,
    }),
  );
  // 发起人顺带投出第一票
  await approveSolProposal({ ...p, transactionIndex });
  return transactionIndex;
}

export async function approveSolProposal(p: {
  conn: Connection;
  member: Keypair;
  multisigPda: PublicKey;
  transactionIndex: bigint;
}) {
  return confirm(
    p.conn,
    await multisig.rpc.proposalApprove({
      connection: p.conn,
      feePayer: p.member,
      member: p.member,
      multisigPda: p.multisigPda,
      transactionIndex: p.transactionIndex,
    }),
  );
}

export async function executeSolProposal(p: {
  conn: Connection;
  member: Keypair;
  multisigPda: PublicKey;
  transactionIndex: bigint;
}) {
  return confirm(
    p.conn,
    await multisig.rpc.vaultTransactionExecute({
      connection: p.conn,
      feePayer: p.member,
      multisigPda: p.multisigPda,
      transactionIndex: p.transactionIndex,
      member: p.member.publicKey,
    }),
  );
}
