import {
  Connection,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
  TransactionInstruction,
  ComputeBudgetProgram,
  AddressLookupTableAccount,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
  getMint,
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
} from "@solana/spl-token";
import { SOL_MINT, USDC_MINT } from "./tokens";

const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";
const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

let _connection: Connection | null = null;

export function getConnection(): Connection {
  if (_connection) return _connection;
  const url = process.env.SOLANA_RPC_URL || DEFAULT_RPC;
  _connection = new Connection(url, "confirmed");
  return _connection;
}

export function isValidPubkey(value: string): boolean {
  try {
    new PublicKey(value);
    return true;
  } catch {
    return false;
  }
}

export function toPubkey(value: string): PublicKey {
  return new PublicKey(value);
}

export function isSolMint(mint: string): boolean {
  return mint === SOL_MINT;
}

/** Fetch mint decimals from chain. Works for Token and Token-2022 mints. */
export async function getMintDecimals(mint: string): Promise<{ decimals: number; programId: PublicKey }> {
  if (isSolMint(mint)) return { decimals: 9, programId: TOKEN_PROGRAM_ID };
  const conn = getConnection();
  const pubkey = new PublicKey(mint);
  // Try standard token program first, then token-2022.
  try {
    const info = await getMint(conn, pubkey, "confirmed", TOKEN_PROGRAM_ID);
    return { decimals: info.decimals, programId: TOKEN_PROGRAM_ID };
  } catch {
    const info = await getMint(conn, pubkey, "confirmed", TOKEN_2022_PROGRAM_ID);
    return { decimals: info.decimals, programId: TOKEN_2022_PROGRAM_ID };
  }
}

/** Read mint authorities directly from chain (fallback when CoinGecko has no data). */
export async function getMintAuthorities(
  mint: string,
): Promise<{ mintAuthority: string | null; freezeAuthority: string | null; decimals: number } | null> {
  if (isSolMint(mint)) {
    return { mintAuthority: null, freezeAuthority: null, decimals: 9 };
  }
  try {
    const conn = getConnection();
    const pubkey = new PublicKey(mint);
    let info;
    try {
      info = await getMint(conn, pubkey, "confirmed", TOKEN_PROGRAM_ID);
    } catch {
      info = await getMint(conn, pubkey, "confirmed", TOKEN_2022_PROGRAM_ID);
    }
    return {
      mintAuthority: info.mintAuthority?.toBase58() ?? null,
      freezeAuthority: info.freezeAuthority?.toBase58() ?? null,
      decimals: info.decimals,
    };
  } catch {
    return null;
  }
}

/**
 * Holder concentration from on-chain top accounts. Returns top-10 holders as % of supply.
 */
export async function getTopHolderPct(mint: string): Promise<number | null> {
  if (isSolMint(mint)) return null;
  try {
    const conn = getConnection();
    const pubkey = new PublicKey(mint);
    const [largest, supply] = await Promise.all([
      conn.getTokenLargestAccounts(pubkey, "confirmed"),
      conn.getTokenSupply(pubkey, "confirmed"),
    ]);
    const total = BigInt(supply.value.amount);
    if (total === 0n) return null;
    const top10 = largest.value.slice(0, 10).reduce((sum, a) => sum + BigInt(a.amount), 0n);
    // percent with 2 decimals
    const pct = Number((top10 * 10_000n) / total) / 100;
    return pct;
  } catch {
    return null;
  }
}

export interface BuildDirectTransferParams {
  payer: PublicKey;
  recipient: PublicKey;
  mint: string;
  amountRaw: bigint;
  decimals: number;
  reference: PublicKey;
  memo: string;
}

/**
 * Build a direct (non-swap) payment transaction: payer -> recipient.
 * Includes a reference key for payment detection and a memo.
 */
export async function buildDirectTransferTx(
  params: BuildDirectTransferParams,
): Promise<VersionedTransaction> {
  const conn = getConnection();
  const { payer, recipient, mint, amountRaw, decimals, reference, memo } = params;
  const ixs: TransactionInstruction[] = [];

  // small priority fee so it lands
  ixs.push(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 }));

  if (isSolMint(mint)) {
    const transferIx = SystemProgram.transfer({
      fromPubkey: payer,
      toPubkey: recipient,
      lamports: amountRaw,
    });
    // attach reference key for detection
    transferIx.keys.push({ pubkey: reference, isSigner: false, isWritable: false });
    ixs.push(transferIx);
  } else {
    const mintPk = new PublicKey(mint);
    // detect token program
    const mintInfo = await conn.getAccountInfo(mintPk, "confirmed");
    const programId =
      mintInfo?.owner.equals(TOKEN_2022_PROGRAM_ID) ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;

    const fromAta = getAssociatedTokenAddressSync(mintPk, payer, false, programId);
    const toAta = getAssociatedTokenAddressSync(mintPk, recipient, false, programId);

    ixs.push(
      createAssociatedTokenAccountIdempotentInstruction(payer, toAta, recipient, mintPk, programId),
    );

    const transferIx = createTransferCheckedInstruction(
      fromAta,
      mintPk,
      toAta,
      payer,
      amountRaw,
      decimals,
      [],
      programId,
    );
    transferIx.keys.push({ pubkey: reference, isSigner: false, isWritable: false });
    ixs.push(transferIx);
  }

  // memo for human readability (not required for detection)
  ixs.push(
    new TransactionInstruction({
      programId: MEMO_PROGRAM_ID,
      keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
      data: Buffer.from(memo, "utf8"),
    }),
  );

  const { blockhash } = await conn.getLatestBlockhash("confirmed");
  const msg = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: blockhash,
    instructions: ixs,
  }).compileToV0Message();

  return new VersionedTransaction(msg);
}

/**
 * Add a reference key and (optionally) an ATA-creation instruction to a Jupiter-built
 * versioned transaction. Returns the modified transaction.
 */
export async function finalizeJupiterTx(opts: {
  base64Tx: string;
  reference: PublicKey;
  payer: PublicKey;
  recipient: PublicKey;
  outputMint: string;
  memo: string;
}): Promise<VersionedTransaction> {
  const conn = getConnection();
  const tx = VersionedTransaction.deserialize(Buffer.from(opts.base64Tx, "base64"));

  // Resolve address lookup tables
  const lookups = await Promise.all(
    tx.message.addressTableLookups.map(async (l) => {
      const res = await conn.getAddressLookupTable(l.accountKey);
      if (!res.value) throw new Error(`Missing lookup table ${l.accountKey.toBase58()}`);
      return res.value;
    }),
  );

  const message = TransactionMessage.decompile(tx.message, {
    addressLookupTableAccounts: lookups,
  });

  // Ensure destination ATA exists (payer funds it). Idempotent so safe to add.
  if (!isSolMint(opts.outputMint)) {
    const mintPk = new PublicKey(opts.outputMint);
    const mintInfo = await conn.getAccountInfo(mintPk, "confirmed");
    const programId =
      mintInfo?.owner.equals(TOKEN_2022_PROGRAM_ID) ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
    const toAta = getAssociatedTokenAddressSync(mintPk, opts.recipient, false, programId);
    // Prepend so ATA exists before Jupiter's swap output lands.
    message.instructions.unshift(
      createAssociatedTokenAccountIdempotentInstruction(
        opts.payer,
        toAta,
        opts.recipient,
        mintPk,
        programId,
      ),
    );
  }

  // Add memo carrying the reference key so we can detect payment.
  message.instructions.push(
    new TransactionInstruction({
      programId: MEMO_PROGRAM_ID,
      keys: [
        { pubkey: opts.payer, isSigner: true, isWritable: false },
        { pubkey: opts.reference, isSigner: false, isWritable: false },
      ],
      data: Buffer.from(opts.memo, "utf8"),
    }),
  );

  // Recompile. Keep lookup tables.
  const fresh = await conn.getLatestBlockhash("confirmed");
  message.recentBlockhash = fresh.blockhash;
  tx.message = message.compileToV0Message(lookups);
  return tx;
}

export interface FoundPayment {
  signature: string;
  slot: number;
}

/**
 * Find a confirmed signature that references the given public key.
 */
export async function findReferenceSignature(reference: string): Promise<FoundPayment | null> {
  const conn = getConnection();
  const ref = new PublicKey(reference);
  const sigs = await conn.getSignaturesForAddress(ref, { limit: 10 }, "confirmed");
  // Return the oldest confirmed one (first successful)
  const found = sigs.find((s) => !s.err);
  if (!found) return null;
  return { signature: found.signature, slot: found.slot };
}

/**
 * Verify that a transaction transferred at least `minAmountRaw` of `mint` to `recipient`.
 * For SOL, checks lamport balance change. For SPL, checks token balance change.
 */
export async function verifyTransfer(opts: {
  signature: string;
  recipient: string;
  mint: string;
  minAmountRaw: bigint;
}): Promise<boolean> {
  const conn = getConnection();
  const tx = await conn.getTransaction(opts.signature, {
    commitment: "confirmed",
    maxSupportedTransactionVersion: 0,
  });
  if (!tx || !tx.meta || tx.meta.err) return false;
  const meta = tx.meta;

  const recipientPk = new PublicKey(opts.recipient);

  if (isSolMint(opts.mint)) {
    // Find recipient index in account keys
    const accountKeys = tx.transaction.message.getAccountKeys({
      accountKeysFromLookups: meta.loadedAddresses,
    });
    let recipientIndex = -1;
    for (let i = 0; i < accountKeys.length; i++) {
      if (accountKeys.get(i)?.equals(recipientPk)) {
        recipientIndex = i;
        break;
      }
    }
    if (recipientIndex === -1) return false;
    const pre = BigInt(meta.preBalances[recipientIndex] ?? 0);
    const post = BigInt(meta.postBalances[recipientIndex] ?? 0);
    const delta = post - pre;
    return delta >= opts.minAmountRaw;
  }

  // SPL token: look at postTokenBalances / preTokenBalances
  const mint = opts.mint;
  const owner = opts.recipient;
  const pre = sumTokenBalance(meta.preTokenBalances ?? [], owner, mint);
  const post = sumTokenBalance(meta.postTokenBalances ?? [], owner, mint);
  const delta = post - pre;
  return delta >= opts.minAmountRaw;
}

function sumTokenBalance(
  balances: Array<{
    owner?: string;
    mint: string;
    uiTokenAmount: { amount: string };
  }>,
  owner: string,
  mint: string,
): bigint {
  let total = 0n;
  for (const b of balances) {
    if (b.mint === mint && b.owner === owner) {
      total += BigInt(b.uiTokenAmount.amount);
    }
  }
  return total;
}

export function explorerTxUrl(signature: string): string {
  const cluster = process.env.NEXT_PUBLIC_SOLANA_CLUSTER;
  const suffix = cluster && cluster !== "mainnet-beta" ? `?cluster=${cluster}` : "";
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
