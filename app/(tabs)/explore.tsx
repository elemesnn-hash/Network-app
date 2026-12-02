import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventCard } from '@/components/EventCard';
import { Avatar, Bouncy, Button, C, Chip, H1, Muted, R } from '@/components/ui';
import { INTERESTS, interestById, languageLabel } from '@/lib/data';
import type { TKey } from '@/lib/i18n';
import { ME_ID, useStore } from '@/lib/store';

type DateFilter = 'any' | 'today' | 'week';

export default function Explore() {
  const { t, me, visibleEvents, users, following, toggleFollow } = useStore();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ interest?: string }>();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'events' | 'people'>('events');
  const [interest, setInterest] = useState<string | null>(params.interest ?? null);
  const [date, setDate] = useState<DateFilter>('any');
  const [language, setLanguage] = useState<string | null>(null);

  useEffect(() => {
    if (params.interest) setInterest(params.interest);
  }, [params.interest]);

  const query = q.trim().toLowerCase();
  const matchesInterestName = (id: string) => t(`interest.${id}` as TKey).toLowerCase().includes(query);

  const events = useMemo(() => {
    const now = new Date();
    const endToday = new Date(now);
    endToday.setHours(23, 59, 59, 999);
    const endWeek = now.getTime() + 7 * 86400_000;
    return visibleEvents
      .filter((e) => new Date(e.startsAt) > now)
      .filter((e) => !interest || e.interestId === interest)
      .filter((e) => !language || e.language === language)
      .filter((e) => {
        const ts = new Date(e.startsAt).getTime();
        if (date === 'today') return ts <= endToday.getTime();
        if (date === 'week') return ts <= endWeek;
        return true;
      })
      .filter((e) => !query || e.title.toLowerCase().includes(query) || e.venue.toLowerCase().includes(query) || matchesInterestName(e.interestId))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleEvents, interest, language, date, query, t]);

  const people = users
    .filter((u) => u.id !== ME_ID)
    .filter((u) => !interest || u.interests.includes(interest))
    .filter((u) => !language || u.languages.includes(language))
    .filter((u) => !query || u.name.toLowerCase().includes(query) || u.username.includes(query) || u.interests.some(matchesInterestName));

  const langs = Array.from(new Set(me?.languages ?? []));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 12 }}>
      <View style={{ paddingHorizontal: 20 }}>
        <H1>{t('tab.explore')}</H1>
        <TextInput value={q} onChangeText={setQ} placeholder={`🔍 ${t('explore.search')}`} placeholderTextColor={C.muted} style={styles.search} />
        <View style={styles.segment}>
          {(['events', 'people'] as const).map((m) => (
            <Bouncy key={m} onPress={() => setMode(m)} style={[styles.segBtn, mode === m && styles.segOn]}>
              <Text style={[styles.segText, mode === m && { color: '#fff' }]}>{t(m === 'events' ? 'explore.events' : 'explore.people')}</Text>
            </Bouncy>
          ))}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12 }}>
        {INTERESTS.map((i) => (
          <Chip key={i.id} label={`${i.emoji} ${t(`interest.${i.id}` as TKey)}`} color={i.color} selected={interest === i.id} onPress={() => setInterest(interest === i.id ? null : i.id)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20 }}>
        {mode === 'events' &&
          (['any', 'today', 'week'] as const).map((d) => (
            <Chip key={d} label={t(d === 'any' ? 'explore.anyDate' : d === 'today' ? 'explore.today' : 'explore.week')} selected={date === d} onPress={() => setDate(d)} color={C.ink} />
          ))}
        <Chip label={t('explore.anyLanguage')} selected={!language} onPress={() => setLanguage(null)} color={C.mint} />
        {langs.map((l) => (
          <Chip key={l} label={languageLabel(l)} selected={language === l} onPress={() => setLanguage(l)} color={C.mint} />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }}>
        {mode === 'events' && events.map((e) => <EventCard key={e.id} event={e} />)}
        {mode === 'people' &&
          people.map((u) => (
            <Bouncy key={u.id} onPress={() => router.push(`/user/${u.id}`)} style={styles.person}>
              <Avatar emoji={u.emoji} color={u.color} size={52} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.personName}>
                  {u.name} {u.verified ? '✔️' : ''}
                </Text>
                <Muted numberOfLines={1}>{u.interests.map((i) => interestById(i).emoji).join(' ')} · {u.languages.map(languageLabel).join(', ')}</Muted>
              </View>
              {u.id !== 'crew' && (
                <Button
                  title={following.includes(u.id) ? t('profile.followingBtn') : t('profile.follow')}
                  kind={following.includes(u.id) ? 'soft' : 'primary'}
                  onPress={() => toggleFollow(u.id)}
                  style={{ paddingVertical: 8, paddingHorizontal: 14 }}
                />
              )}
            </Bouncy>
          ))}
        {((mode === 'events' && events.length === 0) || (mode === 'people' && people.length === 0)) && (
          <View style={{ alignItems: 'center', marginTop: 40 }}>
            <Text style={{ fontSize: 48 }}>🌱</Text>
            <Muted style={{ marginTop: 8 }}>{t('explore.empty')}</Muted>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  search: { backgroundColor: '#fff', borderRadius: R.pill, borderWidth: 2, borderColor: C.line, paddingHorizontal: 18, paddingVertical: 12, fontSize: 16, color: C.ink, marginTop: 12 },
  segment: { flexDirection: 'row', backgroundColor: C.line, borderRadius: R.pill, padding: 4, marginTop: 12 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: R.pill, alignItems: 'center' },
  segOn: { backgroundColor: C.primary },
  segText: { fontWeight: '800', color: C.ink },
  person: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: R.md, padding: 12, marginBottom: 10 },
  personName: { fontSize: 16, fontWeight: '800', color: C.ink },
});
