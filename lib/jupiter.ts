import { USDC_MINT } from "./tokens";

const DEFAULT_BASE = "https://quote-api.jup.ag/v6";

function base(): string {
  return (process.env.JUPITER_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
}

export interface JupiterQuote {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  priceImpactPct: string;
  routePlan: unknown[];
  contextSlot?: number;
  timeTaken?: number;
  [k: string]: unknown;
}

export interface JupiterQuoteParams {
  inputMint: string;
  outputMint: string;
  amount: string; // raw base units
  slippageBps?: number;
  swapMode?: "ExactIn" | "ExactOut";
}

/** Fetch a Jupiter swap quote. Returns null if no route found. */
export async function getJupiterQuote(params: JupiterQuoteParams): Promise<JupiterQuote | null> {
  const qs = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amount,
    slippageBps: String(params.slippageBps ?? 100),
    swapMode: params.swapMode ?? "ExactIn",
  });
  const url = `${base()}/quote?${qs.toString()}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // Jupiter returns 400/404-ish when no route
    if (res.status === 400 || res.status === 404) return null;
    throw new Error(`Jupiter quote ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as JupiterQuote | { error?: string };
  if ("error" in data && data.error) return null;
  return data as JupiterQuote;
}

/** Get a Jupiter quote for selling `amountRaw` of `inputMint` into USDC (ExactIn). */
export async function getQuoteToUsdc(
  inputMint: string,
  amountRaw: string,
  slippageBps = 100,
): Promise<JupiterQuote | null> {
  if (inputMint === USDC_MINT) return null;
  return getJupiterQuote({
    inputMint,
    outputMint: USDC_MINT,
    amount: amountRaw,
    slippageBps,
    swapMode: "ExactIn",
  });
}

export interface BuildSwapParams {
  quoteResponse: JupiterQuote;
  userPublicKey: string;
  destinationTokenAccount?: string;
  wrapAndUnwrapSol?: boolean;
}

/** Build a swap transaction (base64) from a Jupiter quote. */
export async function buildJupiterSwapTx(params: BuildSwapParams): Promise<string> {
  const res = await fetch(`${base()}/swap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      quoteResponse: params.quoteResponse,
      userPublicKey: params.userPublicKey,
      destinationTokenAccount: params.destinationTokenAccount,
      wrapAndUnwrapSol: params.wrapAndUnwrapSol ?? true,
      dynamicComputeUnitLimit: true,
      dynamicSlippage: false,
      prioritizationFeeLamports: {
        priorityLevelWithMaxLamports: {
          maxLamports: 1_000_000,
          priorityLevel: "medium",
        },
      },
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Jupiter swap ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as { swapTransaction?: string; error?: string };
  if (!data.swapTransaction) {
    throw new Error(`Jupiter swap missing transaction: ${data.error ?? "unknown error"}`);
  }
  return data.swapTransaction;
}
