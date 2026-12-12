import { router } from 'expo-router'
import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { StatusTone } from '../format'
import { tap } from '../haptics'
import { colors, mono, radius } from '../theme'
import { Icon, type IconName } from './Icon'

export function Screen({
  children,
  footer,
  refreshing,
  onRefresh,
  scroll = true,
}: {
  children: ReactNode
  footer?: ReactNode
  refreshing?: boolean
  onRefresh?: () => void
  scroll?: boolean
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={!!refreshing}
                onRefresh={onRefresh}
                tintColor={colors.text2}
                colors={[colors.onLight]}
                progressBackgroundColor={colors.text}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>{children}</View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  )
}

/** Back arrow, optional title, optional actions on the right. */
export function TopBar({ title, right }: { title?: string; right?: ReactNode }) {
  return (
    <View style={styles.topBar}>
      <IconButton
        name="back"
        label="Back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <Text style={styles.topTitle} numberOfLines={1}>
        {title ?? ''}
      </Text>
      <View style={styles.topRight}>{right}</View>
    </View>
  )
}

export function IconButton({ name, label, onPress }: { name: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={() => {
        tap()
        onPress()
      }}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Icon name={name} size={22} />
    </Pressable>
  )
}

type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'small' | 'label' | 'mono'

export function Txt({
  children,
  variant = 'body',
  style,
  numberOfLines,
  selectable,
}: {
  children: ReactNode
  variant?: TextVariant
  style?: StyleProp<TextStyle>
  numberOfLines?: number
  selectable?: boolean
}) {
  return (
    <Text style={[text[variant], style]} numberOfLines={numberOfLines} selectable={selectable}>
      {children}
    </Text>
  )
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  style,
}: {
  title: string
  onPress: () => void | Promise<void>
  variant?: 'primary' | 'secondary' | 'quiet'
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const primary = variant === 'primary'
  const inactive = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={() => {
        tap()
        void onPress()
      }}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : variant === 'secondary' ? styles.buttonSecondary : styles.buttonQuiet,
        inactive && styles.buttonInactive,
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? colors.onLight : colors.text} />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? <Icon name={icon} size={18} color={primary ? colors.onLight : colors.text} /> : null}
          <Text style={[styles.buttonText, primary && styles.buttonTextPrimary]}>{title}</Text>
        </View>
      )}
    </Pressable>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function Divider() {
  return <View style={styles.divider} />
}

/** A label on the left, a value on the right. */
export function Row({ label, value, mono: isMono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {typeof value === 'string' ? (
        <Text style={[styles.rowValue, isMono && styles.mono]} numberOfLines={2} selectable>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  )
}

/**
 * Status as a word with a dot, never a pill. Done: filled dot. Open: ring. Needs attention:
 * marigold dot and heavier text. Muted: ring, dimmer text.
 */
export function StatusText({ label, tone }: { label: string; tone: StatusTone }) {
  return (
    <View style={styles.status}>
      <View
        style={[
          styles.statusDot,
          tone === 'done' && { backgroundColor: colors.text2 },
          tone === 'attention' && { backgroundColor: colors.accent, borderColor: colors.accent },
          tone === 'muted' && { borderColor: colors.text4 },
        ]}
      />
      <Text
        style={[
          styles.statusText,
          tone === 'attention' && styles.statusAttention,
          tone === 'muted' && { color: colors.text4 },
        ]}
      >
        {label}
      </Text>
    </View>
  )
}

/** Small marigold dot before a section label, as on the website. */
export function Label({ children }: { children: ReactNode }) {
  return (
    <View style={styles.label}>
      <View style={styles.labelDot} />
      <Text style={text.label}>{children}</Text>
    </View>
  )
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.text4}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        {...props}
        style={[styles.input, props.multiline && styles.inputMultiline, props.style]}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  )
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              tap()
              onChange(o.value)
            }}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{o.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function ToggleRow({
  title,
  detail,
  value,
  onChange,
}: {
  title: string
  detail?: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.fill}>
        <Text style={text.heading}>{title}</Text>
        {detail ? <Text style={[text.small, styles.gapTop]}>{detail}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          tap()
          onChange(v)
        }}
        trackColor={{ false: colors.bg3, true: colors.text2 }}
        thumbColor={value ? colors.text : colors.text3}
      />
    </View>
  )
}

/** An inline message. Problems are worded plainly; nothing here is red. */
export function Notice({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return (
    <View style={[styles.notice, strong && styles.noticeStrong]}>
      {strong ? <View style={styles.labelDot} /> : null}
      <Text style={[text.small, styles.fill, strong && { color: colors.text }]}>{children}</Text>
    </View>
  )
}

export function CoinGeckoCredit() {
  return <Text style={styles.credit}>Data by CoinGecko API</Text>
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.text2} />
    </View>
  )
}

export const text = StyleSheet.create({
  display: { color: colors.text, fontSize: 38, fontWeight: '600', letterSpacing: -1.2, lineHeight: 42 },
  title: { color: colors.text, fontSize: 26, fontWeight: '600', letterSpacing: -0.6, lineHeight: 31 },
  heading: { color: colors.text, fontSize: 16, fontWeight: '600', letterSpacing: -0.1 },
  body: { color: colors.text2, fontSize: 15, lineHeight: 22 },
  small: { color: colors.text3, fontSize: 13, lineHeight: 18 },
  label: { color: colors.text2, fontSize: 13, fontWeight: '500' },
  mono: { color: colors.text2, fontSize: 13, fontFamily: mono },
})

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 16 },
  fill: { flex: 1 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  topTitle: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    backgroundColor: colors.fill,
  },
  pressed: { opacity: 0.7 },
  button: {
    minHeight: 52,
    borderRadius: radius.pill,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: { backgroundColor: colors.text },
  buttonSecondary: { borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.fill },
  buttonQuiet: { backgroundColor: 'transparent', minHeight: 44 },
  buttonInactive: { opacity: 0.45 },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  buttonTextPrimary: { color: colors.onLight },
  card: {
    backgroundColor: colors.bg2,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 18,
    gap: 12,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 },
  rowLabel: { color: colors.text3, fontSize: 14 },
  rowValue: { color: colors.text, fontSize: 14, flexShrink: 1, textAlign: 'right' },
  mono: { fontFamily: mono, fontSize: 13 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: colors.text2 },
  statusText: { color: colors.text2, fontSize: 13, fontWeight: '500' },
  statusAttention: { color: colors.text, fontWeight: '600' },
  label: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  labelDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  field: { gap: 8 },
  fieldLabel: { color: colors.text2, fontSize: 13, fontWeight: '500' },
  fieldHint: { color: colors.text4, fontSize: 12 },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg2,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inputMultiline: { minHeight: 84, textAlignVertical: 'top' },
  segmented: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg2,
    padding: 4,
    gap: 4,
  },
  segment: { flex: 1, minHeight: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.fill2 },
  segmentText: { color: colors.text3, fontSize: 14, fontWeight: '500' },
  segmentTextActive: { color: colors.text },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  gapTop: { marginTop: 4 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.fill,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  noticeStrong: { borderColor: colors.lineStrong },
  credit: { color: colors.text4, fontSize: 12, textAlign: 'center' },
  loading: { paddingVertical: 48, alignItems: 'center' },
})
