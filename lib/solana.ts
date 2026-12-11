import 'server-only';
import { Connection, PublicKey } from '@solana/web3.js';
import {
  getPermanentDelegate,
  getTransferFeeConfig,
  getTransferHook,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  unpackMint,
} from '@solana/spl-token';
import { SOL_MINT } from './config';
import type { OnchainMintFacts } from './safety';

let conn: Connection | null = null;

/** Server-side RPC. Use a dedicated provider (Helius, Triton) in SOLANA_RPC_URL for production. */
export function connection(): Connection {
  if (!conn) {
    const url =
      process.env.SOLANA_RPC_URL ||
      process.env.RPC_URL ||
      process.env.NEXT_PUBLIC_RPC_URL ||
      'https://api.mainnet-beta.solana.com';
    conn = new Connection(url, 'confirmed');
  }
  return conn;
}

export function toPublicKey(value: unknown): PublicKey | null {
  if (typeof value !== 'string' || value.length < 32 || value.length > 44) return null;
  try {
    return new PublicKey(value);
  } catch {
    return null;
  }
}

export interface MintInfo extends OnchainMintFacts {
  programId: PublicKey;
  decimals: number;
  isNative: boolean;
}

const NO_EXTENSIONS = { permanentDelegate: null, transferFeeBps: 0, hasTransferHook: false };

/** Decimals, token program and risky Token-2022 extensions, read from the mint account. */
export async function getMintInfo(mint: PublicKey): Promise<MintInfo | null> {
  if (mint.toBase58() === SOL_MINT) {
    return {
      programId: TOKEN_PROGRAM_ID,
      decimals: 9,
      isNative: true,
      mintAuthority: null,
      freezeAuthority: null,
      ...NO_EXTENSIONS,
    };
  }

  const info = await connection().getAccountInfo(mint);
  if (!info) return null;

  let programId: PublicKey;
  if (info.owner.equals(TOKEN_PROGRAM_ID)) programId = TOKEN_PROGRAM_ID;
  else if (info.owner.equals(TOKEN_2022_PROGRAM_ID)) programId = TOKEN_2022_PROGRAM_ID;
  else return null;

  let m;
  try {
    m = unpackMint(mint, info, programId);
  } catch {
    return null;
  }

  const result: MintInfo = {
    programId,
    decimals: m.decimals,
    isNative: false,
    mintAuthority: m.mintAuthority ? m.mintAuthority.toBase58() : null,
    freezeAuthority: m.freezeAuthority ? m.freezeAuthority.toBase58() : null,
    ...NO_EXTENSIONS,
  };

  if (programId.equals(TOKEN_2022_PROGRAM_ID)) {
    const fee = getTransferFeeConfig(m);
    if (fee) {
      result.transferFeeBps = Math.max(
        fee.olderTransferFee.transferFeeBasisPoints,
        fee.newerTransferFee.transferFeeBasisPoints,
      );
    }
    const hook = getTransferHook(m);
    result.hasTransferHook = !!hook && !hook.programId.equals(PublicKey.default);
    const delegate = getPermanentDelegate(m);
    result.permanentDelegate =
      delegate && !delegate.delegate.equals(PublicKey.default) ? delegate.delegate.toBase58() : null;
  }

  return result;
}
