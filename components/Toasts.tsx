import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore, type Toast } from '@/lib/store';
import { C, R } from './ui';

function ToastView({ toast }: { toast: Toast }) {
  const y = useRef(new Animated.Value(-30)).current;
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 14 }),
      Animated.timing(o, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();
  }, [o, y]);
  return (
    <Animated.View style={[styles.toast, { opacity: o, transform: [{ translateY: y }] }]}>
      <Text style={{ fontSize: 22, marginRight: 8 }}>{toast.emoji}</Text>
      <Text style={styles.text}>{toast.text}</Text>
    </Animated.View>
  );
}

export function Toasts() {
  const { toasts } = useStore();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + 8 }]}>
      {toasts.map((t) => (
        <ToastView key={t.id} toast={t} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 100 },
  toast: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.ink, borderRadius: R.pill, paddingHorizontal: 18, paddingVertical: 10, marginBottom: 6, maxWidth: 360 },
  text: { color: '#fff', fontWeight: '800', fontSize: 15, flexShrink: 1 },
});
