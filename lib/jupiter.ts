import 'server-only';
import { AddressLookupTableAccount, PublicKey, TransactionInstruction } from '@solana/web3.js';

// Swap API V2, Router path: /build returns raw instructions we compose into our own transaction.
const BASE = 'https://api.jup.ag/swap/v2';

export interface JupiterInstruction {
  programId: string;
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[];
  data: string;
}

export interface JupiterBuild {
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  computeBudgetInstructions: JupiterInstruction[];
  setupInstructions: JupiterInstruction[];
  swapInstruction: JupiterInstruction;
  cleanupInstruction: JupiterInstruction | null;
  otherInstructions?: JupiterInstruction[] | null;
  addressesByLookupTableAddress: Record<string, string[]> | null;
}

export class JupiterError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function jupiterBuild(p: {
  inputMint: string;
  outputMint: string;
  amount: bigint;
  taker: string;
  slippageBps: number;
  maxAccounts?: number;
}): Promise<JupiterBuild> {
  const qs = new URLSearchParams({
    inputMint: p.inputMint,
    outputMint: p.outputMint,
    amount: p.amount.toString(),
    taker: p.taker,
    slippageBps: String(p.slippageBps),
    maxAccounts: String(p.maxAccounts ?? 32),
  });
  const headers: Record<string, string> = { accept: 'application/json' };
  if (process.env.JUPITER_API_KEY) headers['x-api-key'] = process.env.JUPITER_API_KEY;

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${BASE}/build?${qs}`, { headers, cache: 'no-store' });
    } catch {
      throw new JupiterError(503, 'Jupiter is unreachable');
    }
    if (res.status === 429 && attempt < 2) {
      await sleep(1100);
      continue;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new JupiterError(res.status, body.slice(0, 300) || `Jupiter returned ${res.status}`);
    }
    return (await res.json()) as JupiterBuild;
  }
}

export function toInstruction(ix: JupiterInstruction): TransactionInstruction {
  return new TransactionInstruction({
    programId: new PublicKey(ix.programId),
    keys: ix.accounts.map((a) => ({ pubkey: new PublicKey(a.pubkey), isSigner: a.isSigner, isWritable: a.isWritable })),
    data: Buffer.from(ix.data, 'base64'),
  });
}

export function toLookupTables(map: Record<string, string[]> | null | undefined): AddressLookupTableAccount[] {
  return Object.entries(map ?? {}).map(
    ([key, addresses]) =>
      new AddressLookupTableAccount({
        key: new PublicKey(key),
        state: {
          deactivationSlot: BigInt('18446744073709551615'),
          lastExtendedSlot: 0,
          lastExtendedSlotStartIndex: 0,
          addresses: addresses.map((a) => new PublicKey(a)),
        },
      }),
  );
}
