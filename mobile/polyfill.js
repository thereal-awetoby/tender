// Runs before anything else. Solana libraries need Web Crypto (random values, SHA-256) and Buffer,
// which Hermes does not ship.
import { install } from 'react-native-quick-crypto'
import { Buffer } from 'buffer'

install()

if (typeof global.Buffer === 'undefined') {
  global.Buffer = Buffer
}
