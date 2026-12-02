import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Bouncy, Button, C, Chip, H1, Muted, R } from '@/components/ui';
import { INTERESTS, interestById, languageLabel } from '@/lib/data';
import type { TKey } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import type { Visibility } from '@/lib/types';

const TIMES = ['07:00', '08:00', '09:00', '10:00', '12:00', '15:00', '18:00', '19:00', '20:00', '21:00'];

export default function Create() {
  const { t, lang, me, following, userById, createEvent } = useStore();
  const insets = useSafeAreaInsets();
  const [interestId, setInterestId] = useState(me?.interests[0] ?? INTERESTS[0].id);
  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [day, setDay] = useState(1);
  const [time, setTime] = useState('19:00');
  const [capacity, setCapacity] = useState(interestById(interestId).maxAttendees);
  const [language, setLanguage] = useState(me?.languages[0] ?? 'en');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [groupIds, setGroupIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const label = i < 2 ? t(`create.days.${i}` as TKey) : d.toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'kk-KZ', { weekday: 'short', day: 'numeric' });
    return { i, label };
  });

  const pickInterest = (id: string) => {
    setInterestId(id);
    setCapacity(interestById(id).maxAttendees);
  };

  const [busy, setBusy] = useState(false);
  const publish = async () => {
    if (!title.trim() || !venue.trim()) {
      setError(t('create.missing'));
      return;
    }
    const d = new Date();
    d.setDate(d.getDate() + day);
    const [hh, mm] = time.split(':').map(Number);
    d.setHours(hh, mm, 0, 0);
    if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
    setBusy(true);
    const id = await createEvent({
      title: title.trim(),
      interestId,
      venue: venue.trim(),
      startsAt: d.toISOString(),
      capacity,
      language,
      visibility,
      groupIds: visibility === 'group' ? groupIds : undefined,
    });
    setBusy(false);
    if (!id) return;
    setTitle('');
    setVenue('');
    setError('');
    router.push(`/event/${id}`);
  };

  const langs = Array.from(new Set([...(me?.languages ?? []), 'en']));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <H1>{t('create.title')}</H1>

      <Text style={styles.label}>{t('create.activity')}</Text>
      <View style={styles.wrap}>
        {INTERESTS.map((i) => (
          <Chip key={i.id} label={`${i.emoji} ${t(`interest.${i.id}` as TKey)}`} color={i.color} selected={interestId === i.id} onPress={() => pickInterest(i.id)} />
        ))}
      </View>

      <Text style={styles.label}>{t('create.name')}</Text>
      <TextInput value={title} onChangeText={setTitle} placeholder={t('create.namePlaceholder')} placeholderTextColor={C.muted} style={styles.input} testID="create-title" />

      <Text style={styles.label}>{t('create.place')}</Text>
      <TextInput value={venue} onChangeText={setVenue} placeholder={`📍 ${t('create.placePlaceholder')}`} placeholderTextColor={C.muted} style={styles.input} testID="create-venue" />

      <Text style={styles.label}>{t('create.when')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {days.map((d) => (
          <Chip key={d.i} label={d.label} selected={day === d.i} onPress={() => setDay(d.i)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {TIMES.map((tm) => (
          <Chip key={tm} label={tm} selected={time === tm} onPress={() => setTime(tm)} color={C.ink} />
        ))}
      </ScrollView>

      <Text style={styles.label}>{t('create.capacity')}</Text>
      <View style={styles.stepper}>
        <Bouncy onPress={() => setCapacity(Math.max(2, capacity - 1))} style={styles.stepBtn}>
          <Text style={styles.stepText}>−</Text>
        </Bouncy>
        <Text style={styles.capacity}>{capacity}</Text>
        <Bouncy onPress={() => setCapacity(Math.min(100, capacity + 1))} style={styles.stepBtn}>
          <Text style={styles.stepText}>+</Text>
        </Bouncy>
      </View>

      <Text style={styles.label}>{t('create.language')}</Text>
      <View style={styles.wrap}>
        {langs.map((l) => (
          <Chip key={l} label={languageLabel(l)} selected={language === l} onPress={() => setLanguage(l)} color={C.mint} />
        ))}
      </View>

      <Text style={styles.label}>{t('create.visibility')}</Text>
      {(['public', 'connections', 'group'] as const).map((v) => (
        <Bouncy key={v} onPress={() => setVisibility(v)} style={[styles.option, visibility === v && styles.optionOn]}>
          <Text style={styles.optionText}>{t(`event.visibility.${v}` as TKey)}</Text>
          {visibility === v && <Text>✅</Text>}
        </Bouncy>
      ))}
      {visibility === 'group' && (
        <View style={{ marginTop: 6 }}>
          <Muted style={{ marginBottom: 8 }}>{t('create.pickPeople')}</Muted>
          {following.length === 0 && <Muted>👉 {t('explore.people')}</Muted>}
          <View style={styles.wrap}>
            {following.map((id) => {
              const u = userById(id);
              if (!u) return null;
              const on = groupIds.includes(id);
              return (
                <Bouncy key={id} onPress={() => setGroupIds(on ? groupIds.filter((x) => x !== id) : [...groupIds, id])} style={[styles.person, on && { borderColor: C.primary }]}>
                  <Avatar emoji={u.emoji} color={u.color} size={30} />
                  <Text style={{ fontWeight: '700', marginLeft: 6, color: C.ink }}>{u.name}</Text>
                </Bouncy>
              );
            })}
          </View>
        </View>
      )}

      {!!error && <Text style={styles.error}>{error}</Text>}
      <Button title={busy ? '…' : t('create.publish')} onPress={publish} disabled={busy} style={{ marginTop: 20 }} testID="publish" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: '800', color: C.ink, marginTop: 20, marginBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  input: { backgroundColor: '#fff', borderRadius: R.md, borderWidth: 2, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 13, fontSize: 16, color: C.ink },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 24, fontWeight: '800', color: C.primary },
  capacity: { fontSize: 24, fontWeight: '800', color: C.ink, width: 70, textAlign: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: R.md, padding: 14, marginBottom: 8, borderWidth: 2, borderColor: C.line },
  optionOn: { borderColor: C.primary, backgroundColor: C.primarySoft },
  optionText: { flex: 1, fontSize: 15, fontWeight: '700', color: C.ink },
  person: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: R.pill, paddingVertical: 4, paddingLeft: 4, paddingRight: 12, marginRight: 8, marginBottom: 8, borderWidth: 2, borderColor: C.line },
  error: { color: C.hot, fontWeight: '700', marginTop: 14 },
});
