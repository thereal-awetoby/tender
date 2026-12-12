import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { createInvoice } from '../src/api'
import { Button, Card, Field, Notice, Screen, Segmented, ToggleRow, TopBar, Txt } from '../src/components/ui'
import { DUE_OPTIONS, FIAT_CURRENCIES, FIAT_SYMBOLS, type FiatCurrency } from '../src/config'
import { friendlyError, isDeclined } from '../src/errors'
import { cleanAmountInput, formatFiat, shortAddress } from '../src/format'
import { fail, success } from '../src/haptics'
import { useSession } from '../src/session'

const NAME_KEY = 'tender.name'

export default function NewInvoice() {
  // The converter and the Clients screen open this with the amount, currency or client filled in.
  const params = useLocalSearchParams<{ amount?: string; currency?: string; client?: string }>()
  const paramCurrency = (FIAT_CURRENCIES as readonly string[]).includes(params.currency ?? '')
    ? (params.currency as FiatCurrency)
    : null
  const { wallet, connect } = useSession()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [client, setClient] = useState(params.client ?? '')
  const [description, setDescription] = useState('')
  const [currency, setCurrency] = useState<FiatCurrency>(paramCurrency ?? 'USD')
  const [amount, setAmount] = useState(params.amount ? cleanAmountInput(params.amount) : '')
  const [dueInDays, setDueInDays] = useState(0)
  const [autoConvert, setAutoConvert] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Remember the freelancer's name and currency between invoices.
  useEffect(() => {
    AsyncStorage.getItem(NAME_KEY)
      .then((raw) => {
        if (!raw) return
        const saved = JSON.parse(raw) as { name?: string; currency?: FiatCurrency }
        if (saved.name) setName(saved.name)
        if (!paramCurrency && saved.currency && FIAT_CURRENCIES.includes(saved.currency)) setCurrency(saved.currency)
      })
      .catch(() => null)
  }, [paramCurrency])

  const ready = name.trim() && description.trim() && Number(amount) > 0

  async function onCreate() {
    setError(null)
    setBusy(true)
    try {
      const recipient = wallet ?? (await connect())
      const { id } = await createInvoice({
        recipient,
        freelancerName: name.trim(),
        clientName: client.trim(),
        description: description.trim(),
        currency,
        amount,
        autoConvert,
        dueInDays,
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
    <Screen
      footer={
        <Button
          title={wallet ? 'Create invoice' : 'Connect wallet and create'}
          loading={busy}
          disabled={!ready}
          onPress={onCreate}
        />
      }
    >
      <TopBar title="New invoice" />

      <Field
        label="Your name or business"
        value={name}
        onChangeText={setName}
        placeholder="Ada Okafor Studio"
        autoCapitalize="words"
        maxLength={80}
      />
      <Field
        label="Client (optional)"
        value={client}
        onChangeText={setClient}
        placeholder="Who is paying"
        autoCapitalize="words"
        maxLength={80}
      />
      <Field
        label="What it's for"
        value={description}
        onChangeText={setDescription}
        placeholder="Brand identity, final files"
        multiline
        maxLength={280}
      />

      <Txt variant="label">Currency</Txt>
      <Segmented
        options={FIAT_CURRENCIES.map((c) => ({ value: c, label: c }))}
        value={currency}
        onChange={setCurrency}
      />

      <Field
        label={`Amount in ${currency}`}
        value={amount}
        onChangeText={(t) => setAmount(cleanAmountInput(t))}
        placeholder={`${FIAT_SYMBOLS[currency]}0.00`}
        keyboardType="decimal-pad"
        hint={
          Number(amount) > 0
            ? `${formatFiat(amount, currency)}. Its value in US dollars is locked when you create the invoice.`
            : "Its value in US dollars is locked when you create the invoice, at CoinGecko's rate."
        }
      />

      <Txt variant="label">Due</Txt>
      <Segmented options={DUE_OPTIONS.map((d) => ({ value: d.days, label: d.label }))} value={dueInDays} onChange={setDueInDays} />

      <Card>
        <ToggleRow
          title="Receive USDC"
          detail="Whatever token your client pays with is converted to USDC in the same transaction."
          value={autoConvert}
          onChange={setAutoConvert}
        />
      </Card>

      <Txt variant="small">
        {wallet ? `Payments go to ${shortAddress(wallet)}.` : 'Payments go to the wallet you connect.'}
      </Txt>

      {error ? <Notice strong>{error}</Notice> : null}
    </Screen>
  )
}
