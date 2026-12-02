import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { JoinButton } from '@/components/EventCard';
import { Avatar, Bouncy, Button, C, Card, H1, H2, Muted, R } from '@/components/ui';
import { interestById, languageLabel } from '@/lib/data';
import { rosterFor, XP } from '@/lib/game';
import { formatWhen, type TKey } from '@/lib/i18n';
import { ME_ID, useStore } from '@/lib/store';

export default function EventDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, events, rsvps, userById, myRsvp, checkIn, following, toggleFollow, attended, canCheckIn } = useStore();
  const event = events.find((e) => e.id === id);
  if (!event) return <Muted style={{ padding: 20 }}>🤷</Muted>;

  const interest = interestById(event.interestId);
  const host = userById(event.hostId);
  const { going, waitlist } = rosterFor(event.id, rsvps);
  const mine = myRsvp(event.id);
  const firstTime = !attended.some((a) => a.interestId === event.interestId);
  const metPeople = going.map((r) => userById(r.userId)).filter((u) => u && u.id !== ME_ID && !u.isOrg && !following.includes(u.id));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={[styles.hero, { backgroundColor: interest.color }]}>
        <Text style={{ fontSize: 96 }}>{interest.emoji}</Text>
      </View>
      <View style={{ padding: 20 }}>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
          {event.source === 'auto' && <Text style={[styles.tag, { backgroundColor: C.sun }]}>✨ {t('event.auto')}</Text>}
          <Text style={styles.tag}>{t(`event.visibility.${event.visibility}` as TKey)}</Text>
        </View>
        <H1>{event.title}</H1>
        <Text style={styles.meta}>🗓 {formatWhen(lang, event.startsAt)}</Text>
        <Text style={styles.meta}>📍 {event.venue}</Text>
        <Text style={styles.meta}>
          🗣 {t('event.language')}: {languageLabel(event.language)}
        </Text>
        <Text style={styles.meta}>
          👥 {t('event.going', { n: going.length })} / {event.capacity} · {t('event.minNeeded', { n: event.minAttendees })}
        </Text>
        {!!event.description && <Text style={styles.desc}>{event.description}</Text>}

        {event.source === 'auto' && (
          <Card style={{ marginTop: 14, backgroundColor: '#FFF6D6' }}>
            <Text style={{ color: C.ink, lineHeight: 20 }}>✨ {t('event.autoWhy', { place: t(`interest.${interest.id}` as TKey) })}</Text>
          </Card>
        )}

        {host && (
          <Bouncy onPress={() => router.push(`/user/${host.id}`)} style={styles.hostRow}>
            <Avatar emoji={host.emoji} color={host.color} size={40} />
            <View style={{ marginLeft: 10 }}>
              <Muted>{t('event.host')}</Muted>
              <Text style={{ fontWeight: '800', color: C.ink }}>
                {host.name} {host.verified ? '✔️' : ''}
              </Text>
            </View>
          </Bouncy>
        )}

        <View style={{ marginTop: 18 }}>
          <JoinButton event={event} />
        </View>
        {mine?.status === 'going' &&
          (mine.checkedIn ? (
            <Text style={[styles.checked]}>{t('event.checkedIn')}</Text>
          ) : !canCheckIn(event) ? (
            <Muted style={{ textAlign: 'center', marginTop: 12 }}>⏰ {t('event.checkInSoon')}</Muted>
          ) : (
            <Button title={t('event.checkIn', { xp: XP.attend + (firstTime ? XP.firstTimeActivity : 0) })} kind="hot" onPress={() => checkIn(event.id)} style={{ marginTop: 10 }} testID="check-in" />
          ))}

        {mine?.checkedIn && metPeople.length > 0 && (
          <Card style={{ marginTop: 18 }}>
            <H2>🤝 {t('event.metAt', { title: event.title })}</H2>
            <Muted style={{ marginVertical: 6 }}>{t('event.metAtHint')}</Muted>
            {metPeople.map(
              (u) =>
                u && (
                  <View key={u.id} style={styles.personRow}>
                    <Avatar emoji={u.emoji} color={u.color} size={36} />
                    <Text style={styles.personName}>{u.name}</Text>
                    <Button title={t('profile.follow')} onPress={() => toggleFollow(u.id)} style={{ paddingVertical: 7, paddingHorizontal: 14 }} />
                  </View>
                ),
            )}
          </Card>
        )}

        <H2 style={{ marginTop: 26, marginBottom: 10 }}>{t('event.attendees')}</H2>
        {going.map((r) => {
          const u = userById(r.userId);
          if (!u) return null;
          return (
            <Bouncy key={r.userId} onPress={() => u.id !== ME_ID && router.push(`/user/${u.id}`)} style={styles.personRow}>
              <Avatar emoji={u.emoji} color={u.color} size={36} />
              <Text style={styles.personName}>
                {u.name} {u.id === event.hostId ? '👑' : ''}
              </Text>
            </Bouncy>
          );
        })}

        {waitlist.length > 0 && (
          <>
            <H2 style={{ marginTop: 20, marginBottom: 10 }}>⏳ {t('event.waitlistTitle')}</H2>
            {waitlist.map((r, i) => {
              const u = userById(r.userId);
              return (
                u && (
                  <View key={r.userId} style={styles.personRow}>
                    <Text style={{ width: 24, fontWeight: '800', color: C.muted }}>{i + 1}</Text>
                    <Avatar emoji={u.emoji} color={u.color} size={36} />
                    <Text style={styles.personName}>{u.name}</Text>
                  </View>
                )
              );
            })}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { height: 200, alignItems: 'center', justifyContent: 'center' },
  tag: { backgroundColor: '#fff', borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 4, fontSize: 12, fontWeight: '800', color: C.ink, overflow: 'hidden' },
  meta: { fontSize: 15, color: C.ink, marginTop: 8 },
  desc: { fontSize: 15, color: C.muted, marginTop: 12, lineHeight: 21 },
  hostRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18, backgroundColor: '#fff', borderRadius: R.md, padding: 12 },
  checked: { textAlign: 'center', marginTop: 12, fontWeight: '800', color: C.good, fontSize: 16 },
  personRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 },
  personName: { flex: 1, fontWeight: '700', color: C.ink, fontSize: 15 },
});
