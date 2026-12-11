import 'server-only';
import { ComputeBudgetProgram, PublicKey, TransactionMessage, VersionedTransaction } from '@solana/web3.js';
import { SLIPPAGE_BPS, SOL_MINT, USDC_MINT } from './config';
import { jupiterBuild, JupiterError, toInstruction, toLookupTables } from './jupiter';
import { formatUnits } from './rate-lock';
import { amountToRaw, explain, SendError } from './send';
import { connection, getMintInfo } from './solana';

/** SOL kept back when converting SOL: fees, plus rent for a USDC account if the wallet has none. */
export const CONVERT_SOL_KEEP = BigInt(7_000_000);
const MAX_TX_BYTES = 1232;
const CU_PRICE = 50_000;

export interface ConvertPlan {
  transaction: string;
  lastValidBlockHeight: number;
  /** USDC the route expects to deliver, and the least it will accept. */
  outRaw: string;
  minOutRaw: string;
}

/**
 * Swaps a token in the signed-in wallet for USDC through Jupiter, all in one transaction the
 * wallet signs. The USDC lands in the same wallet.
 */
export async function buildConvertTransaction(
  owner: PublicKey,
  mintAddress: string,
  amountText: string,
  symbol: string,
): Promise<ConvertPlan> {
  if (mintAddress === USDC_MINT) throw new SendError(400, 'This is already USDC.');
  const conn = connection();
  const info = await getMintInfo(new PublicKey(mintAddress));
  if (!info) throw new SendError(400, 'That token could not be read on Solana.');
  if (info.hasTransferHook) {
    throw new SendError(400, 'This token runs its own program on every transfer, so Tender does not convert it.');
  }
  const amount = amountToRaw(amountText, info.decimals);
  if (amount == null) throw new SendError(400, `Enter an amount above zero with at most ${info.decimals} decimal places.`);

  if (mintAddress === SOL_MINT) {
    const balance = BigInt(await conn.getBalance(owner, 'confirmed'));
    const max = balance > CONVERT_SOL_KEEP ? balance - CONVERT_SOL_KEEP : BigInt(0);
    if (amount > max) {
      throw new SendError(400, `Keep 0.007 SOL for fees. You can convert up to ${formatUnits(max, 9)} SOL.`);
    }
  }

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
  let tx: VersionedTransaction | null = null;
  let build: Awaited<ReturnType<typeof jupiterBuild>> | null = null;
  let compile: ((units: number) => VersionedTransaction) | null = null;

  // Big routes can overflow one transaction; ask Jupiter for a tighter one before giving up.
  for (const maxAccounts of [32, 20]) {
    try {
      build = await jupiterBuild({
        inputMint: mintAddress,
        outputMint: USDC_MINT,
        amount,
        taker: owner.toBase58(),
        slippageBps: SLIPPAGE_BPS,
        maxAccounts,
      });
    } catch (e) {
      if (e instanceof JupiterError && e.status < 500) {
        throw new SendError(409, `Jupiter can't route ${symbol} to USDC right now.`);
      }
      throw new SendError(502, 'Could not reach Jupiter for a route. Try again in a moment.');
    }
    const b = build;
    // Jupiter sends the compute unit price only; the limit is set here after a test run.
    const budget = (b.computeBudgetInstructions ?? []).map(toInstruction).filter((ix) => ix.data[0] !== 2);
    if (budget.length === 0) budget.push(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: CU_PRICE }));
    const core = [
      ...b.setupInstructions.map(toInstruction),
      toInstruction(b.swapInstruction),
      ...(b.cleanupInstruction ? [toInstruction(b.cleanupInstruction)] : []),
      ...(b.otherInstructions ?? []).map(toInstruction),
    ];
    const tables = toLookupTables(b.addressesByLookupTableAddress);
    compile = (units: number) =>
      new VersionedTransaction(
        new TransactionMessage({
          payerKey: owner,
          recentBlockhash: blockhash,
          instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units }), ...budget, ...core],
        }).compileToV0Message(tables),
      );
    try {
      tx = compile(1_400_000);
      if (tx.serialize().length <= MAX_TX_BYTES) break;
    } catch {
      // too large to serialize
    }
    tx = null;
  }
  if (!tx || !build || !compile) throw new SendError(422, `This ${symbol} route is too large for one transaction.`);

  let units: number | null = null;
  try {
    const sim = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed' });
    if (sim.value.err) throw new SendError(400, explain(sim.value.err, sim.value.logs ?? [], symbol, false));
    units = sim.value.unitsConsumed ?? null;
  } catch (e) {
    if (e instanceof SendError) throw e;
  }
  const final = compile(units ? Math.min(1_400_000, Math.ceil(units * 1.2) + 5_000) : 600_000);

  return {
    transaction: Buffer.from(final.serialize()).toString('base64'),
    lastValidBlockHeight,
    outRaw: build.outAmount,
    minOutRaw: build.otherAmountThreshold,
  };
}
