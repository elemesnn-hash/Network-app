import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

export const C = {
  bg: '#FFF8F0',
  card: '#FFFFFF',
  ink: '#1F1B2E',
  muted: '#6B6680',
  line: '#EFE7DD',
  primary: '#7C3AED',
  primarySoft: '#EDE4FF',
  hot: '#FF5A5F',
  sun: '#FFC145',
  mint: '#2EC4B6',
  good: '#16A34A',
};

export const R = { sm: 10, md: 16, lg: 24, pill: 999 };

export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flex: 1, backgroundColor: C.bg }, style]}>{children}</View>;
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h1, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h2, style]}>{children}</Text>;
}
export function Muted({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return (
    <Text style={[s.muted, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Bouncy press feedback for every tappable thing. */
export function Bouncy({ onPress, children, style, disabled, testID }: { onPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; disabled?: boolean; testID?: string }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 12 }).start();
  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled}
      onPressIn={() => to(0.95)}
      onPressOut={() => to(1)}
      testID={testID}
      style={[style, { transform: [{ scale }] }, disabled && { opacity: 0.5 }]}>
      {children}
    </AnimatedPressable>
  );
}

export function Button({ title, onPress, kind = 'primary', disabled, style, testID }: { title: string; onPress?: () => void; kind?: 'primary' | 'soft' | 'ghost' | 'hot' | 'good'; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const bg = { primary: C.primary, soft: C.primarySoft, ghost: 'transparent', hot: C.hot, good: C.good }[kind];
  const fg = kind === 'soft' || kind === 'ghost' ? C.primary : '#fff';
  return (
    <Bouncy onPress={onPress} disabled={disabled} style={[s.btn, { backgroundColor: bg }, kind === 'ghost' && { borderWidth: 2, borderColor: C.primarySoft }, style]} testID={testID}>
      <Text style={[s.btnText, { color: fg }]}>{title}</Text>
    </Bouncy>
  );
}

export function Chip({ label, selected, onPress, color = C.primary }: { label: string; selected?: boolean; onPress?: () => void; color?: string }) {
  return (
    <Bouncy onPress={onPress} style={[s.chip, selected ? { backgroundColor: color, borderColor: color } : null]}>
      <Text style={[s.chipText, selected ? { color: '#fff' } : null]}>{label}</Text>
    </Bouncy>
  );
}

export function Avatar({ emoji, color, size = 44, ring }: { emoji: string; color: string; size?: number; ring?: string }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: ring ? 3 : 0,
        borderColor: ring,
      }}>
      <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
    </View>
  );
}

export function ProgressBar({ ratio, color = C.primary, height = 10 }: { ratio: number; color?: string; height?: number }) {
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(w, { toValue: Math.max(0, Math.min(1, ratio)), duration: 700, useNativeDriver: false }).start();
  }, [ratio, w]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: C.line, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height, backgroundColor: color, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

const s = StyleSheet.create({
  h1: { fontSize: 28, fontWeight: '800', color: C.ink, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '800', color: C.ink, letterSpacing: -0.3 },
  muted: { fontSize: 14, color: C.muted, lineHeight: 20 },
  btn: { paddingVertical: 14, paddingHorizontal: 22, borderRadius: R.pill, alignItems: 'center' },
  btnText: { fontSize: 16, fontWeight: '800' },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 2, borderColor: C.line, backgroundColor: '#fff', marginRight: 8, marginBottom: 8 },
  chipText: { fontSize: 14, fontWeight: '700', color: C.ink },
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: 16, shadowColor: '#7C3AED', shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
});
