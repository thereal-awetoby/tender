import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { formatUsd } from '../format'
import { tap } from '../haptics'
import { colors } from '../theme'
import type { Level, LiquidityReport, SafetyReport } from '../types'
import { Card, StatusText } from './ui'

const tone = (level: Level) => (level === 'green' ? ('done' as const) : ('attention' as const))

/** Token checks and market depth from CoinGecko, worded plainly. Warnings cannot be dismissed. */
export function Checks({ safety, liquidity }: { safety: SafetyReport; liquidity: LiquidityReport }) {
  const [open, setOpen] = useState(safety.level !== 'green')
  const flagged = safety.checks.filter((c) => c.level === 'yellow' || c.level === 'red')

  return (
    <Card>
      <View style={styles.head}>
        <Text style={styles.heading}>Token checks</Text>
        <StatusText label={safety.title} tone={tone(safety.level)} />
      </View>

      {flagged.map((c) => (
        <Text key={c.id} style={styles.flag}>
          {c.label}: {c.detail}
        </Text>
      ))}

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          tap()
          setOpen((v) => !v)
        }}
        hitSlop={8}
      >
        <Text style={styles.toggle}>{open ? 'Hide all checks' : `Show all ${safety.checks.length} checks`}</Text>
      </Pressable>

      {open
        ? safety.checks.map((c) => (
            <View key={c.id} style={styles.row}>
              <Text style={styles.rowLabel}>{c.label}</Text>
              <Text style={[styles.rowValue, c.level !== 'green' && c.level !== 'info' && styles.rowValueStrong]}>
                {c.value}
              </Text>
            </View>
          ))
        : null}

      <View style={styles.rule} />

      <View style={styles.head}>
        <Text style={styles.heading}>Market depth</Text>
        <StatusText label={liquidity.title} tone={tone(liquidity.level)} />
      </View>
      <Text style={styles.detail}>{liquidity.detail}</Text>
      {liquidity.reserveUsd != null || liquidity.impactPct != null ? (
        <Text style={styles.detail}>
          {[
            liquidity.reserveUsd != null ? `${formatUsd(liquidity.reserveUsd)} in pools` : null,
            liquidity.volume24hUsd != null ? `${formatUsd(liquidity.volume24hUsd)} traded today` : null,
            liquidity.impactPct != null ? `${liquidity.impactPct.toFixed(2)}% price impact` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heading: { color: colors.text, fontSize: 15, fontWeight: '600' },
  flag: { color: colors.text, fontSize: 14, lineHeight: 20 },
  toggle: { color: colors.text2, fontSize: 13, fontWeight: '500', textDecorationLine: 'underline' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { color: colors.text3, fontSize: 13 },
  rowValue: { color: colors.text2, fontSize: 13 },
  rowValueStrong: { color: colors.text, fontWeight: '600' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  detail: { color: colors.text3, fontSize: 13, lineHeight: 18 },
})
