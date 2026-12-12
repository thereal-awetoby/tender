import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { createInvoice, getRates } from '../src/api'
import { Button, Card, Field, Notice, Screen, Segmented, ToggleRow, TopBar, Txt } from '../src/components/ui'
import { FIAT_CURRENCIES, FIAT_SYMBOLS, NAME_KEY, type FiatCurrency } from '../src/config'
import { friendlyError, isDeclined } from '../src/errors'
import { formatAmountInput, formatFiat, formatUsd, typeAmount } from '../src/format'
import { fail, success, tap } from '../src/haptics'
import { toUsd } from '../src/rates'
import { useSession } from '../src/session'
import { colors } from '../src/theme'

/**
 * Take a payment in person: type the amount, tap Charge, and the customer scans the code to pay in any token.
 * It is an invoice due on receipt, so it shows up on the dashboard like any other.
 */
export default function Charge() {
  const { wallet, connect } = useSession()
  const queryClient = useQueryClient()
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState<FiatCurrency>('NGN')
  const [name, setName] = useState('')
  const [savedName, setSavedName] = useState<string | null>(null)
  const [editingName, setEditingName] = useState(false)
  const [note, setNote] = useState('')
  const [autoConvert, setAutoConvert] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ratesQ = useQuery({ queryKey: ['rates'], queryFn: getRates, staleTime: 60_000 })

  useEffect(() => {
    AsyncStorage.getItem(NAME_KEY)
      .then((raw) => {
        if (!raw) return setSavedName('')
        const saved = JSON.parse(raw) as { name?: string; currency?: FiatCurrency }
        setSavedName(saved.name ?? '')
        if (saved.name) setName(saved.name)
        if (saved.currency && FIAT_CURRENCIES.includes(saved.currency)) setCurrency(saved.currency)
      })
      .catch(() => setSavedName(''))
  }, [])

  const value = Number(amount)
  const ready = value > 0 && name.trim().length > 0
  const usd = ratesQ.data && value > 0 ? toUsd(value, { kind: 'fiat', code: currency }, ratesQ.data.rates) : null
  const showNameField = savedName === '' || editingName
  const symbol = FIAT_SYMBOLS[currency]

  async function onCharge() {
    setError(null)
    setBusy(true)
    try {
      const recipient = wallet ?? (await connect())
      const { id } = await createInvoice({
        recipient,
        freelancerName: name.trim(),
        clientName: '',
        description: note.trim() || 'In-person payment',
        currency,
        amount,
        autoConvert,
        dueInDays: 0,
      })
      success()
      await AsyncStorage.setItem(NAME_KEY, JSON.stringify({ name: name.trim(), currency })).catch(() => null)
      void queryClient.invalidateQueries({ queryKey: ['my-invoices'] })
      router.replace(`/invoice/${id}`)
    } catch (e) {
      if (!isDeclined(e)) {
        fail()
        setError(friendlyError(e))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <TopBar title="Charge" />

      {showNameField ? (
        <Field
          label="Your name or business"
          value={name}
          onChangeText={setName}
          placeholder="Shown to the person paying"
          autoCapitalize="words"
        />
      ) : null}

      <Segmented
        options={FIAT_CURRENCIES.map((c) => ({ value: c, label: c }))}
        value={currency}
        onChange={(c) => {
          tap()
          setCurrency(c)
        }}
      />

      {/* The phone's number keyboard opens with the screen, like a bank app's transfer amount. */}
      <View style={styles.display}>
        <TextInput
          accessibilityLabel={`Amount in ${currency}`}
          value={amount ? `${symbol}${formatAmountInput(amount)}` : ''}
          onChangeText={(t) => setAmount(typeAmount(t))}
          placeholder={`${symbol}0`}
          placeholderTextColor={colors.text4}
          selectionColor={colors.accent}
          underlineColorAndroid="transparent"
          keyboardType="decimal-pad"
          autoFocus
          style={styles.amount}
        />
        <Text style={styles.hint}>
          {currency !== 'USD' && usd != null
            ? `About ${formatUsd(usd)}. The dollar value locks when you charge.`
            : 'They pay with any Solana token. The value locks when you charge.'}
        </Text>
      </View>

      <Field label="What it's for (optional)" value={note} onChangeText={setNote} placeholder="In-person payment" />

      <Button
        title={ready ? `Charge ${formatFiat(amount, currency)}` : 'Charge'}
        disabled={!ready}
        loading={busy}
        onPress={onCharge}
      />

      {error ? <Notice strong>{error}</Notice> : null}

      {!showNameField && savedName ? (
        <View style={styles.as}>
          <Txt variant="small" style={styles.flex}>
            Charging as {name}
          </Txt>
          <Pressable accessibilityRole="button" onPress={() => setEditingName(true)} hitSlop={10}>
            <Text style={styles.edit}>Edit</Text>
          </Pressable>
        </View>
      ) : null}

      <Card>
        <ToggleRow
          title="Receive USDC"
          detail="Whatever token they pay with is converted to USDC in the same transaction."
          value={autoConvert}
          onChange={setAutoConvert}
        />
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  display: { alignItems: 'stretch', gap: 6, paddingVertical: 6 },
  amount: {
    color: colors.text,
    fontSize: 46,
    fontWeight: '600',
    letterSpacing: -1.4,
    textAlign: 'center',
    paddingVertical: 4,
    backgroundColor: 'transparent',
  },
  hint: { color: colors.text3, fontSize: 13, textAlign: 'center' },
  as: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  edit: { color: colors.text, fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
})
