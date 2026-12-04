import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';

import { C } from '@/components/ui';
import { useStore } from '@/lib/store';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 24, opacity: focused ? 1 : 0.45, transform: [{ scale: focused ? 1.15 : 1 }] }}>{emoji}</Text>;
  };

function CreateIcon() {
  return (
    <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', marginTop: -18, shadowColor: C.primary, shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
      <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800', marginTop: -2 }}>+</Text>
    </View>
  );
}

export default function TabLayout() {
  const { t } = useStore();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: C.line, height: 64, paddingBottom: 8, paddingTop: 6 },
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11 },
        sceneStyle: { backgroundColor: C.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: t('tab.home'), tabBarIcon: icon('🏠') }} />
      <Tabs.Screen name="explore" options={{ title: t('tab.explore'), tabBarIcon: icon('🔍') }} />
      <Tabs.Screen name="create" options={{ title: '', tabBarIcon: CreateIcon }} />
      <Tabs.Screen name="events" options={{ title: t('tab.events'), tabBarIcon: icon('🎟️') }} />
      <Tabs.Screen name="profile" options={{ title: t('tab.profile'), tabBarIcon: icon('😎') }} />
    </Tabs>
  );
}
