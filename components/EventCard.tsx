import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { interestById, languageLabel } from '@/lib/data';
import { rosterFor } from '@/lib/game';
import { formatWhen, type TKey } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { EventItem } from '@/lib/types';
import { Avatar, Bouncy, Button, C, R } from './ui';

export function JoinButton({ event, compact }: { event: EventItem; compact?: boolean }) {
  const { t, myRsvp, join, leave, rsvps } = useStore();
  const mine = myRsvp(event.id);
  const { going, waitlist } = rosterFor(event.id, rsvps);
  const full = going.length >= event.capacity;
  const style = compact ? { paddingVertical: 9, paddingHorizontal: 16 } : undefined;

  if (mine?.status === 'going') return <Button title={t('event.joined')} kind="good" onPress={() => leave(event.id)} style={style} />;
  if (mine?.status === 'waitlist') {
    const pos = waitlist.findIndex((r) => r.userId === mine.userId) + 1;
    return <Button title={t('event.onWaitlist', { n: pos })} kind="soft" onPress={() => leave(event.id)} style={style} />;
  }
  return <Button title={full ? t('event.waitlist') : t('event.join')} kind={full ? 'soft' : 'primary'} onPress={() => join(event.id)} style={style} testID={`join-${event.id}`} />;
}

export function EventCard({ event, wide }: { event: EventItem; wide?: boolean }) {
  const { t, lang, rsvps, userById } = useStore();
  const interest = interestById(event.interestId);
  const { going } = rosterFor(event.id, rsvps);
  const left = event.capacity - going.length;

  return (
    <Bouncy onPress={() => router.push(`/event/${event.id}`)} style={[styles.card, wide ? { width: 280, marginRight: 14 } : { marginBottom: 14 }]}>
      <View style={[styles.hero, { backgroundColor: interest.color }]}>
        <Text style={styles.heroEmoji}>{interest.emoji}</Text>
        <View style={styles.badgeRow}>
          {event.source === 'auto' && <Text style={styles.pill}>✨ {t('event.auto')}</Text>}
          <Text style={styles.pill}>{t(`interest.${interest.id}` as TKey)}</Text>
        </View>
      </View>
      <View style={{ padding: 14 }}>
        <Text style={styles.title} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={styles.meta}>🗓 {formatWhen(lang, event.startsAt)}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          📍 {event.venue} · 🗣 {languageLabel(event.language)}
        </Text>
        <View style={styles.footer}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {going.slice(0, 4).map((r, i) => {
              const u = userById(r.userId);
              return u ? (
                <View key={r.userId} style={{ marginLeft: i === 0 ? 0 : -10 }}>
                  <Avatar emoji={u.emoji} color={u.color} size={28} ring="#fff" />
                </View>
              ) : null;
            })}
            <Text style={[styles.meta, { marginLeft: 8, marginTop: 0 }]}>
              {left > 0 ? t('event.spots', { n: left }) : t('event.full')}
            </Text>
          </View>
          <JoinButton event={event} compact />
        </View>
      </View>
    </Bouncy>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.lg, overflow: 'hidden', shadowColor: '#7C3AED', shadowOpacity: 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  hero: { height: 110, alignItems: 'center', justifyContent: 'center' },
  heroEmoji: { fontSize: 56 },
  badgeRow: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  pill: { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 4, fontSize: 12, fontWeight: '800', color: C.ink, overflow: 'hidden' },
  title: { fontSize: 17, fontWeight: '800', color: C.ink },
  meta: { fontSize: 13, color: C.muted, marginTop: 4 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
});
