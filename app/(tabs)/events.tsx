import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventCard } from '@/components/EventCard';
import { Bouncy, C, H1, Muted, R } from '@/components/ui';
import { ME_ID, useStore } from '@/lib/store';

type Tab = 'upcoming' | 'waitlist' | 'hosting';

export default function Events() {
  const { t, events, rsvps } = useStore();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('upcoming');

  const mine = (status: 'going' | 'waitlist') =>
    rsvps
      .filter((r) => r.userId === ME_ID && r.status === status)
      .map((r) => events.find((e) => e.id === r.eventId))
      .filter((e) => !!e)
      .sort((a, b) => a!.startsAt.localeCompare(b!.startsAt));

  const list = tab === 'upcoming' ? mine('going') : tab === 'waitlist' ? mine('waitlist') : events.filter((e) => e.hostId === ME_ID);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 12 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <H1>{t('tab.events')}</H1>
        <View style={styles.segment}>
          {(['upcoming', 'waitlist', 'hosting'] as const).map((m) => (
            <Bouncy key={m} onPress={() => setTab(m)} style={[styles.segBtn, tab === m && styles.segOn]}>
              <Text style={[styles.segText, tab === m && { color: '#fff' }]}>{t(`events.${m}`)}</Text>
            </Bouncy>
          ))}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {list.map((e) => e && <EventCard key={e.id} event={e} />)}
        {list.length === 0 && (
          <View style={{ alignItems: 'center', marginTop: 50 }}>
            <Text style={{ fontSize: 56 }}>🗓️</Text>
            <Muted style={{ marginTop: 8, textAlign: 'center' }}>{t('events.empty')}</Muted>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: C.line, borderRadius: R.pill, padding: 4, marginTop: 12 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: R.pill, alignItems: 'center' },
  segOn: { backgroundColor: C.primary },
  segText: { fontWeight: '800', color: C.ink, fontSize: 13 },
});
