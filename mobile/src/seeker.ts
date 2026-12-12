import { address, createSolanaRpc } from '@solana/kit'
import { getPrimarySkrDomain, getSkrDomains } from '@solana-mobile/skr-domain'
import { hasSeekerGenesisToken } from '@solana-mobile/skr-genesis-token'
import { useQuery } from '@tanstack/react-query'
import { RPC_URL } from './config'

// .skr names and the Seeker Genesis Token live on mainnet. These are read-only lookups against
// the public RPC; if it is busy, the app falls back to the short wallet address.
const rpc = createSolanaRpc(RPC_URL)

/** The wallet's .skr name: the one it chose, else the first it owns, else null. */
export async function getSkrName(wallet: string): Promise<string | null> {
  const owner = address(wallet)
  const primary = await getPrimarySkrDomain(rpc, owner)
  if (primary) return primary
  const owned = await getSkrDomains(rpc, owner).catch(() => [] as string[])
  return owned[0] ?? null
}

export async function hasGenesisToken(wallet: string): Promise<boolean> {
  return hasSeekerGenesisToken(rpc, address(wallet))
}

export function useSkrName(wallet: string | null | undefined) {
  return useQuery({
    queryKey: ['skr-name', wallet],
    queryFn: () => getSkrName(wallet as string),
    enabled: !!wallet,
    staleTime: 30 * 60 * 1000,
    retry: 1,
  })
}

export function useGenesisToken(wallet: string | null | undefined) {
  return useQuery({
    queryKey: ['genesis-token', wallet],
    queryFn: () => hasGenesisToken(wallet as string),
    enabled: !!wallet,
    staleTime: 30 * 60 * 1000,
    retry: 1,
  })
}
