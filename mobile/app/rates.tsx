import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { getRates } from '../src/api'
import { Icon } from '../src/components/Icon'
import { TokenAvatar } from '../src/components/TokenAvatar'
import { Button, CoinGeckoCredit, Field, Loading, Notice, Screen, Segmented, TopBar, Txt } from '../src/components/ui'
import { FIAT_CURRENCIES, FIAT_SYMBOLS, type FiatCurrency } from '../src/config'
import { friendlyError } from '../src/errors'
import { cleanAmountInput, formatUsd } from '../src/format'
import { tap } from '../src/haptics'
import { crossRates, formatMoney, formatQuantity, fromUsd, toUsd, type Unit } from '../src/rates'
import { colors, radius } from '../src/theme'

/** Live converter between NGN, USD, EUR, GBP and the listed tokens, at CoinGecko rates. */
export default function RatesScreen() {
  const [amount, setAmount] = useState('100')
  const [unit, setUnit] = useState<Unit>({ kind: 'fiat', code: 'USD' })
  const q = useQuery({ queryKey: ['rates'], queryFn: getRates, refetchInterval: 60_000, staleTime: 30_000 })

  const value = Number(amount)
  const usd = q.data && value > 0 ? toUsd(value, unit, q.data.rates) : null

  // An invoice is always in a currency: a token amount becomes its dollar value, to the cent.
  const invoice = useMemo(() => {
    if (usd == null || usd <= 0) return null
    if (unit.kind === 'fiat') return { amount: value.toFixed(2), currency: unit.code }
    return { amount: usd.toFixed(2), currency: 'USD' as FiatCurrency }
  }, [usd, unit, value])

  if (!q.data) {
    return (
      <Screen>
        <TopBar title="Rates" />
        {q.error ? (
          <>
            <Notice strong>{friendlyError(q.error)}</Notice>
            <Button title="Try again" variant="secondary" onPress={() => void q.refetch()} />
          </>
        ) : (
          <Loading />
        )}
      </Screen>
    )
  }

  const { rates, tokens } = q.data
  const fiatOut = FIAT_CURRENCIES.filter((c) => unit.kind !== 'fiat' || c !== unit.code)
  const tokenOut = tokens.filter((t) => t.priceUsd && (unit.kind !== 'token' || t.mint !== unit.token.mint))

  return (
    <Screen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      footer={
        invoice ? (
          <Button
            title={`Invoice ${formatMoney(Number(invoice.amount), invoice.currency)}`}
            icon="plus"
            onPress={() => router.push({ pathname: '/new', params: { amount: invoice.amount, currency: invoice.currency } })}
          />
        ) : null
      }
    >
      <TopBar title="Rates" />

      <Field
        label={unit.kind === 'fiat' ? `Amount in ${unit.code}` : `Amount of ${unit.token.symbol}`}
        value={amount}
        onChangeText={(t) => setAmount(cleanAmountInput(t, unit.kind === 'token' ? 9 : 2))}
        keyboardType="decimal-pad"
        placeholder="0.00"
      />

      {unit.kind === 'fiat' ? (
        <Segmented
          options={FIAT_CURRENCIES.map((c) => ({ value: c, label: c }))}
          value={unit.code}
          onChange={(code) => setUnit({ kind: 'fiat', code })}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tap()
            if (usd != null) setAmount(usd.toFixed(2))
            setUnit({ kind: 'fiat', code: 'USD' })
          }}
          style={styles.fromToken}
        >
          <TokenAvatar uri={unit.token.image} symbol={unit.token.symbol} size={28} />
          <Text style={styles.fromTokenText}>Converting from {unit.token.symbol}</Text>
          <Icon name="close" size={18} color={colors.text2} />
        </Pressable>
      )}

      <View style={styles.list}>
        {fiatOut.map((code) => {
          const out = usd != null ? fromUsd(usd, { kind: 'fiat', code }, rates) : null
          return (
            <View key={code} style={styles.row}>
              <View style={styles.fiatBadge}>
                <Text style={styles.fiatSymbol}>{FIAT_SYMBOLS[code]}</Text>
              </View>
              <Text style={styles.rowLabel}>{code}</Text>
              <Text style={styles.rowValue}>{out != null ? formatMoney(out, code) : '—'}</Text>
            </View>
          )
        })}
      </View>

      <Txt variant="label">In tokens</Txt>
      <View style={styles.list}>
        {tokenOut.map((t) => {
          const out = usd != null ? fromUsd(usd, { kind: 'token', token: t }, rates) : null
          return (
            <Pressable
              key={t.mint}
              accessibilityRole="button"
              accessibilityLabel={`Convert from ${t.symbol}`}
              onPress={() => {
                tap()
                if (out != null && out > 0) setAmount(cleanAmountInput(formatQuantity(out).replace(/,/g, ''), 9))
                setUnit({ kind: 'token', token: t })
              }}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fill2 }]}
            >
              <TokenAvatar uri={t.image} symbol={t.symbol} size={28} />
              <View style={styles.flex}>
                <Text style={styles.rowLabel}>{t.symbol}</Text>
                <Text style={styles.rowSub}>
                  {formatUsd(Number(t.priceUsd))}
                  {t.change24h != null ? ` · ${t.change24h >= 0 ? '+' : ''}${t.change24h.toFixed(1)}% today` : ''}
                </Text>
              </View>
              <Text style={styles.rowValue}>{out != null ? formatQuantity(out) : '—'}</Text>
            </Pressable>
          )
        })}
      </View>

      <View style={styles.cross}>
        {crossRates(rates).map((r) => (
          <Txt key={r.code} variant="small">
            1 USD = {r.perUsd}
          </Txt>
        ))}
        <Txt variant="small">Tap a token to convert from it. Rates refresh every minute.</Txt>
      </View>
      <CoinGeckoCredit />
    </Screen>
  )
}

const styles = StyleSheet.create({
  list: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.bg2,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  flex: { flex: 1 },
  fiatBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg3,
  },
  fiatSymbol: { color: colors.text2, fontSize: 14, fontWeight: '600' },
  rowLabel: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  rowSub: { color: colors.text3, fontSize: 12, marginTop: 2 },
  rowValue: { color: colors.text, fontSize: 15, fontWeight: '500', fontVariant: ['tabular-nums'] },
  fromToken: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg2,
  },
  fromTokenText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '500' },
  cross: { gap: 4 },
})
