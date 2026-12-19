import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { getStatusTone } from '../lib/format';

export function Card({ children, style }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Badge({ label, status, tone }) {
  const { colors } = useTheme();
  const resolved = tone || getStatusTone(status || label);
  const bgMap = {
    success: colors.successSoft,
    warning: colors.warningSoft,
    danger: colors.dangerSoft,
    info: colors.infoSoft,
    accent: colors.accentSoft,
    neutral: colors.surfaceAlt,
  };
  const txtMap = {
    success: colors.successText,
    warning: colors.warningText,
    danger: colors.dangerText,
    info: colors.infoText,
    accent: colors.accentText,
    neutral: colors.textSecondary,
  };
  const text = String(label || status || '').replace(/([a-z])([A-Z])/g, '$1 $2');

  return (
    <View style={[styles.badge, { backgroundColor: bgMap[resolved] || colors.surfaceAlt }]}>
      <Text style={[styles.badgeText, { color: txtMap[resolved] || colors.textSecondary }]}>
        {text}
      </Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon = null,
  style,
}) {
  const { colors } = useTheme();
  const bgMap = {
    primary: colors.accent,
    success: colors.success,
    danger: colors.danger,
    secondary: colors.surface,
    ghost: 'transparent',
  };
  const txtMap = {
    primary: '#ffffff',
    success: '#ffffff',
    danger: '#ffffff',
    secondary: colors.text,
    ghost: colors.accentText,
  };

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.btn,
        size === 'sm' ? styles.btnSm : styles.btnMd,
        {
          backgroundColor: bgMap[variant] || colors.accent,
          borderColor: variant === 'secondary' ? colors.borderStrong : 'transparent',
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: disabled || loading ? 0.6 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={txtMap[variant]} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 15 : 17} color={txtMap[variant]} /> : null}
          <Text style={[styles.btnText, size === 'sm' && { fontSize: 13 }, { color: txtMap[variant] }]}>
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

export function Input({ label, style, ...props }) {
  const { colors } = useTheme();
  return (
    <View style={styles.inputGroup}>
      {label ? <Text style={[styles.label, { color: colors.text }]}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: colors.borderStrong,
            color: colors.text,
          },
          props.multiline && { minHeight: 88, textAlignVertical: 'top' },
          style,
        ]}
        {...props}
      />
    </View>
  );
}

export function StatCard({ label, value, sub, icon, tone = 'accent' }) {
  const { colors } = useTheme();
  const iconBg = colors[`${tone}Soft`] || colors.accentSoft;
  const iconColor = colors[tone] || colors.accent;

  return (
    <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.statTop}>
        <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
          {label}
        </Text>
        <View style={[styles.statIcon, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={17} color={iconColor} />
        </View>
      </View>
      <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      {sub ? (
        <Text style={[styles.statSub, { color: colors.textMuted }]} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export function LoadingView({ label = 'Loading...' }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.bg }]}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={[styles.helperText, { color: colors.textSecondary, marginTop: 12 }]}>{label}</Text>
    </View>
  );
}

export function EmptyView({ icon = 'document-text-outline', title, subtitle }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
        <Ionicons name={icon} size={26} color={colors.textMuted} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.emptySub, { color: colors.textSecondary }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  btn: {
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  btnMd: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  btnSm: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 9,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  statTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  statSub: {
    fontSize: 11,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  helperText: {
    fontSize: 13.5,
  },
  empty: {
    paddingVertical: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
