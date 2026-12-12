import { type Connection, VersionedTransaction } from '@solana/web3.js'
import { toUint8Array } from '@wallet-ui/react-native-web3js'

type SignAndSend = (transaction: VersionedTransaction, minContextSlot: number) => Promise<string>

/**
 * Sends a transaction the Tender server built (base64, unsigned) through the wallet. The wallet
 * shows what it does, signs it and submits it; the app gets the signature back.
 */
export async function sendBuiltTransaction(
  base64: string,
  signAndSend: SignAndSend,
  connection: Connection,
): Promise<string> {
  const transaction = VersionedTransaction.deserialize(toUint8Array(base64))
  let minContextSlot = 0
  try {
    minContextSlot = await connection.getSlot('confirmed')
  } catch {
    // The public RPC can be busy; the wallet sends with its own RPC either way.
  }
  return signAndSend(transaction, minContextSlot)
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
