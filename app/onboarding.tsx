import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Bouncy, Button, C, Chip, H1, Muted, ProgressBar, R } from '@/components/ui';
import { INTERESTS, SPOKEN_LANGUAGES, SUGGESTED_CITIES } from '@/lib/data';
import { APP_LANGUAGES, type TKey } from '@/lib/i18n';
import { useStore } from '@/lib/store';

const AVATARS = ['🦊', '🐯', '🦄', '🐻', '🐼', '🦁', '🐬', '🐸', '🐙', '🦋', '🐵', '🐧'];
const COLORS = ['#FFB4A2', '#A0E7E5', '#FBC4E2', '#B4F8C8', '#E0C3FC', '#FFE5A5', '#B5DEFF', '#C1F0C1'];
const TOTAL = 5;

export default function Onboarding() {
  const { t, lang, setLanguage, completeOnboarding } = useStore();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(AVATARS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [interests, setInterests] = useState<string[]>([]);
  const [city, setCity] = useState('');
  const [languages, setLanguages] = useState<string[]>([lang]);

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const canNext = [true, name.trim().length > 0, interests.length >= 3, city.trim().length > 1, languages.length > 0][step];
  const cityMatches = SUGGESTED_CITIES.filter((c) => c.toLowerCase().startsWith(city.trim().toLowerCase()) && c !== city).slice(0, 6);

  const next = () => {
    if (step < TOTAL - 1) setStep(step + 1);
    else completeOnboarding({ name, emoji, color, interests, city, languages, appLanguage: lang });
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <View style={{ paddingHorizontal: 24 }}>
        <ProgressBar ratio={(step + 1) / TOTAL} />
        <Muted style={{ marginTop: 8 }}>{t('onb.step', { n: step + 1, total: TOTAL })}</Muted>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <>
            <Text style={{ fontSize: 64, textAlign: 'center' }}>🤝</Text>
            <H1 style={{ textAlign: 'center', marginTop: 8 }}>{t('app.name')}</H1>
            <Muted style={{ textAlign: 'center', marginBottom: 28 }}>{t('app.tagline')}</Muted>
            <Text style={styles.label}>{t('onb.pickLanguage')}</Text>
            {APP_LANGUAGES.map((l) => (
              <Bouncy key={l.code} onPress={() => { setLanguage(l.code); setLanguages([l.code]); }} style={[styles.option, lang === l.code && styles.optionOn]}>
                <Text style={{ fontSize: 26 }}>{l.flag}</Text>
                <Text style={styles.optionText}>{l.label}</Text>
                {lang === l.code && <Text style={{ fontSize: 18 }}>✅</Text>}
              </Bouncy>
            ))}
          </>
        )}

        {step === 1 && (
          <>
            <H1>{t('onb.aboutYou')}</H1>
            <View style={{ alignItems: 'center', marginVertical: 20 }}>
              <Avatar emoji={emoji} color={color} size={110} />
            </View>
            <Text style={styles.label}>{t('onb.name')}</Text>
            <TextInput value={name} onChangeText={setName} placeholder={t('onb.namePlaceholder')} placeholderTextColor={C.muted} style={styles.input} autoFocus testID="name-input" />
            <Text style={[styles.label, { marginTop: 20 }]}>{t('onb.avatar')}</Text>
            <View style={styles.grid}>
              {AVATARS.map((a) => (
                <Bouncy key={a} onPress={() => setEmoji(a)} style={[styles.avatarPick, emoji === a && { borderColor: C.primary }]}>
                  <Text style={{ fontSize: 28 }}>{a}</Text>
                </Bouncy>
              ))}
            </View>
            <View style={[styles.grid, { marginTop: 8 }]}>
              {COLORS.map((c) => (
                <Bouncy key={c} onPress={() => setColor(c)} style={[styles.colorPick, { backgroundColor: c }, color === c && { borderColor: C.ink }]}>
                  <View />
                </Bouncy>
              ))}
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <H1>{t('onb.interests')}</H1>
            <Muted style={{ marginBottom: 18 }}>{t('onb.interestsHint')}</Muted>
            <View style={styles.tiles}>
              {INTERESTS.map((i) => {
                const on = interests.includes(i.id);
                return (
                  <Bouncy key={i.id} onPress={() => setInterests(toggle(interests, i.id))} style={[styles.tile, { backgroundColor: on ? i.color : '#fff', borderColor: on ? i.color : C.line }]} testID={`interest-${i.id}`}>
                    <Text style={{ fontSize: 34 }}>{i.emoji}</Text>
                    <Text style={[styles.tileText, on && { color: '#fff' }]}>{t(`interest.${i.id}` as TKey)}</Text>
                  </Bouncy>
                );
              })}
            </View>
          </>
        )}

        {step === 3 && (
          <>
            <H1>{t('onb.city')}</H1>
            <TextInput value={city} onChangeText={setCity} placeholder={t('onb.cityPlaceholder')} placeholderTextColor={C.muted} style={[styles.input, { marginTop: 18 }]} autoFocus testID="city-input" />
            <View style={[styles.grid, { marginTop: 14 }]}>
              {(city.trim() ? cityMatches : SUGGESTED_CITIES.slice(0, 8)).map((c) => (
                <Chip key={c} label={`📍 ${c}`} onPress={() => setCity(c)} />
              ))}
            </View>
          </>
        )}

        {step === 4 && (
          <>
            <H1>{t('onb.languages')}</H1>
            <Muted style={{ marginBottom: 18 }}>{t('onb.languagesHint')}</Muted>
            <View style={styles.grid}>
              {SPOKEN_LANGUAGES.map((l) => (
                <Chip key={l.code} label={l.label} selected={languages.includes(l.code)} onPress={() => setLanguages(toggle(languages, l.code))} />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <View style={{ flexDirection: 'row', paddingHorizontal: 24, gap: 12 }}>
        {step > 0 && <Button title={t('common.back')} kind="ghost" onPress={() => setStep(step - 1)} />}
        <Button title={step === TOTAL - 1 ? t('onb.finish') : t('common.next')} onPress={next} disabled={!canNext} style={{ flex: 1 }} testID="next" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg },
  label: { fontSize: 15, fontWeight: '800', color: C.ink, marginBottom: 10 },
  input: { backgroundColor: '#fff', borderRadius: R.md, borderWidth: 2, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17, color: C.ink },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderRadius: R.md, padding: 16, marginBottom: 10, borderWidth: 2, borderColor: C.line },
  optionOn: { borderColor: C.primary, backgroundColor: C.primarySoft },
  optionText: { flex: 1, fontSize: 17, fontWeight: '700', color: C.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  avatarPick: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', margin: 4, borderWidth: 3, borderColor: 'transparent' },
  colorPick: { width: 36, height: 36, borderRadius: 18, margin: 5, borderWidth: 3, borderColor: 'transparent' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '31%', aspectRatio: 0.95, borderRadius: R.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: 10, padding: 6 },
  tileText: { fontSize: 13, fontWeight: '800', color: C.ink, marginTop: 6, textAlign: 'center' },
});
