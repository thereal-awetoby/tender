import 'server-only';
import {
  ComputeBudgetProgram,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
  type TransactionError,
  type TransactionInstruction,
} from '@solana/web3.js';
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  unpackAccount,
} from '@solana/spl-token';
import { SOL_MINT } from './config';
import { formatUnits, parseUnits } from './rate-lock';
import { connection, getMintInfo } from './solana';

/** SOL left in the wallet after sending SOL, for later network fees. */
export const SOL_KEEP_LAMPORTS = BigInt(2_000_000);
/** The least a brand-new address can receive in SOL (rent exemption for an empty account). */
const NEW_ACCOUNT_MIN_LAMPORTS = BigInt(890_880);
const CU_PRICE = 50_000; // micro-lamports per compute unit

export class SendError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface SendPlan {
  /** Unsigned, base64. The sender pays the fee and signs in their wallet. */
  transaction: string;
  lastValidBlockHeight: number;
  /** The recipient had no account for this token, so the sender pays its rent (about 0.002 SOL). */
  createsAccount: boolean;
  feeLamports: number | null;
}

/** An amount in a token's units, refusing more decimals than the token has. */
export function amountToRaw(text: string, decimals: number): bigint | null {
  const clean = text.trim();
  if (!/^\d{1,20}(\.\d{1,18})?$/.test(clean)) return null;
  if ((clean.split('.')[1] ?? '').length > decimals) return null;
  const raw = parseUnits(clean, decimals);
  return raw > BigInt(0) ? raw : null;
}

export function explain(err: TransactionError, logs: string[], symbol: string, createsAccount: boolean): string {
  const text = `${JSON.stringify(err)} ${logs.join(' ')}`;
  const rent = createsAccount ? ' A first transfer to this address also needs about 0.0021 SOL for its token account.' : '';
  if (/InsufficientFundsForFee|AccountNotFound|insufficient lamports|InsufficientFundsForRent/i.test(text)) {
    return `Not enough SOL in this wallet for the network fee.${rent}`;
  }
  if (/insufficient funds|custom program error: 0x1\b/i.test(text)) return `Not enough ${symbol} in this wallet.`;
  if (/frozen|0x11\b/i.test(text)) return `This ${symbol} account is frozen by the token's issuer.`;
  if (/SlippageToleranceExceeded|0x1771\b/i.test(text)) return 'The price moved during the test run. Try again.';
  return 'A test run of this transfer failed. Check the amount and the address.';
}

/**
 * Builds an unsigned transfer of SOL or an SPL token from the signed-in wallet. A token goes to
 * the recipient's associated account (created if missing), or straight into a token account of
 * the same mint if that's the address given. The transaction is simulated before it's returned.
 */
export async function buildSendTransaction(
  owner: PublicKey,
  to: PublicKey,
  mintAddress: string,
  amountText: string,
  symbol: string,
): Promise<SendPlan> {
  if (to.equals(owner)) throw new SendError(400, 'That is this wallet. Paste the address you are sending to.');

  const conn = connection();
  const isSol = mintAddress === SOL_MINT;
  const mint = new PublicKey(mintAddress);
  const [info, target] = await Promise.all([getMintInfo(mint), conn.getAccountInfo(to, 'confirmed')]);
  if (!info) throw new SendError(400, 'That token could not be read on Solana.');
  if (info.hasTransferHook) {
    throw new SendError(400, 'This token runs its own program on every transfer, so Tender does not send it.');
  }
  if (target?.executable) throw new SendError(400, 'That address is a program, not a wallet.');

  const amount = amountToRaw(amountText, info.decimals);
  if (amount == null) {
    throw new SendError(400, `Enter an amount above zero with at most ${info.decimals} decimal places.`);
  }

  const instructions: TransactionInstruction[] = [];
  let createsAccount = false;

  if (isSol) {
    if (target && !target.owner.equals(SystemProgram.programId)) {
      throw new SendError(400, "That address isn't a wallet. SOL can only be sent to a wallet address.");
    }
    if (!target && amount < NEW_ACCOUNT_MIN_LAMPORTS) {
      throw new SendError(400, 'This address is new, so it needs at least 0.00089 SOL to open.');
    }
    const balance = BigInt(await conn.getBalance(owner, 'confirmed'));
    const max = balance > SOL_KEEP_LAMPORTS ? balance - SOL_KEEP_LAMPORTS : BigInt(0);
    if (amount > max) {
      throw new SendError(400, `Keep 0.002 SOL for network fees. You can send up to ${formatUnits(max, 9)} SOL.`);
    }
    instructions.push(SystemProgram.transfer({ fromPubkey: owner, toPubkey: to, lamports: amount }));
  } else {
    let destination: PublicKey;
    if (target && (target.owner.equals(TOKEN_PROGRAM_ID) || target.owner.equals(TOKEN_2022_PROGRAM_ID))) {
      // The address given is itself a token account (or a mint). Never derive an account from it.
      let account;
      try {
        account = unpackAccount(to, target, target.owner);
      } catch {
        throw new SendError(400, "That is a token's mint address, not a wallet.");
      }
      if (!account.mint.equals(mint)) throw new SendError(400, `That address holds a different token, not ${symbol}.`);
      destination = to;
    } else {
      destination = getAssociatedTokenAddressSync(mint, to, true, info.programId);
      createsAccount = !(await conn.getAccountInfo(destination, 'confirmed'));
      instructions.push(
        createAssociatedTokenAccountIdempotentInstruction(owner, destination, to, mint, info.programId),
      );
    }
    const source = getAssociatedTokenAddressSync(mint, owner, true, info.programId);
    instructions.push(
      createTransferCheckedInstruction(source, mint, destination, owner, amount, info.decimals, [], info.programId),
    );
  }

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
  const compile = (units: number) =>
    new VersionedTransaction(
      new TransactionMessage({
        payerKey: owner,
        recentBlockhash: blockhash,
        instructions: [
          ComputeBudgetProgram.setComputeUnitLimit({ units }),
          ComputeBudgetProgram.setComputeUnitPrice({ microLamports: CU_PRICE }),
          ...instructions,
        ],
      }).compileToV0Message(),
    );

  let units: number | null = null;
  try {
    const sim = await conn.simulateTransaction(compile(200_000), {
      sigVerify: false,
      replaceRecentBlockhash: true,
      commitment: 'confirmed',
    });
    if (sim.value.err) throw new SendError(400, explain(sim.value.err, sim.value.logs ?? [], symbol, createsAccount));
    units = sim.value.unitsConsumed ?? null;
  } catch (e) {
    if (e instanceof SendError) throw e;
    // RPC hiccup: send with a fixed limit; the wallet simulates again before signing.
  }

  const tx = compile(units ? Math.ceil(units * 1.2) + 2_000 : 60_000);
  let feeLamports: number | null = null;
  try {
    feeLamports = (await conn.getFeeForMessage(tx.message, 'confirmed')).value;
  } catch {
    // the fee is shown when known
  }

  return {
    transaction: Buffer.from(tx.serialize()).toString('base64'),
    lastValidBlockHeight,
    createsAccount,
    feeLamports,
  };
}
