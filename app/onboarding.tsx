import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Bouncy, Button, C, Chip, H1, Muted, ProgressBar, R } from '@/components/ui';
import { INTERESTS, SPOKEN_LANGUAGES, SUGGESTED_CITIES } from '@/lib/data';
import { APP_LANGUAGES, type TKey } from '@/lib/i18n';
import { useStore } from '@/lib/store';

const AVATARS = ['🦊', '🐯', '🦄', '🐻', '🐼', '🦁', '🐬', '🐸', '🐙', '🦋', '🐵', '🐧'];
const COLORS = ['#FFB4A2', '#A0E7E5', '#FBC4E2', '#B4F8C8', '#E0C3FC', '#FFE5A5', '#B5DEFF', '#C1F0C1'];
type Step = 'lang' | 'auth' | 'name' | 'interests' | 'city' | 'langs';

export default function Onboarding() {
  const { t, lang, setLanguage, completeOnboarding, live, signedIn, signUp, signIn, signOut } = useStore();
  const insets = useSafeAreaInsets();
  const steps: Step[] = ['lang', ...(live ? (['auth'] as Step[]) : []), 'name', 'interests', 'city', 'langs'];
  const TOTAL = steps.length;
  const [stepKey, setStepKey] = useState<Step>('lang');
  const step = steps.indexOf(stepKey);
  const setStep = (i: number) => setStepKey(steps[i]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signUp' | 'signIn'>('signUp');
  const [authMsg, setAuthMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(AVATARS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [interests, setInterests] = useState<string[]>([]);
  const [city, setCity] = useState('');
  const [languages, setLanguages] = useState<string[]>([lang]);

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const canNext = {
    lang: true,
    auth: signedIn || (email.includes('@') && password.length >= 6),
    name: name.trim().length > 0,
    interests: interests.length >= 3,
    city: city.trim().length > 1,
    langs: languages.length > 0,
  }[stepKey] && !busy;
  const cityMatches = SUGGESTED_CITIES.filter((c) => c.toLowerCase().startsWith(city.trim().toLowerCase()) && c !== city).slice(0, 6);

  const next = async () => {
    if (stepKey === 'lang' && signedIn) return setStepKey('name');
    if (stepKey === 'auth' && !signedIn) {
      setBusy(true);
      setAuthMsg('');
      const err = await (mode === 'signUp' ? signUp : signIn)(email, password);
      setBusy(false);
      if (err) return setAuthMsg(err);
      // A returning user with a profile is taken straight into the app.
      return setStepKey('name');
    }
    if (step < TOTAL - 1) return setStep(step + 1);
    setBusy(true);
    await completeOnboarding({ name, emoji, color, interests, city, languages, appLanguage: lang });
    setBusy(false);
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <View style={{ paddingHorizontal: 24 }}>
        <ProgressBar ratio={(step + 1) / TOTAL} />
        <Muted style={{ marginTop: 8 }}>{t('onb.step', { n: step + 1, total: TOTAL })}</Muted>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {stepKey === 'lang' && (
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

        {stepKey === 'auth' && (
          <>
            <H1>{mode === 'signUp' ? t('auth.title') : t('auth.loginTitle')}</H1>
            {signedIn ? (
              <Muted style={{ marginTop: 12 }}>✅ {email}</Muted>
            ) : (
              <>
                <Text style={[styles.label, { marginTop: 20 }]}>{t('auth.email')}</Text>
                <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={C.muted} style={styles.input} autoCapitalize="none" keyboardType="email-address" autoComplete="email" testID="email-input" />
                <Text style={[styles.label, { marginTop: 16 }]}>{t('auth.password')}</Text>
                <TextInput value={password} onChangeText={setPassword} placeholder="••••••" placeholderTextColor={C.muted} style={styles.input} secureTextEntry autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'} testID="password-input" onSubmitEditing={() => canNext && next()} />
                {!!authMsg && <Text style={styles.error}>{authMsg}</Text>}
                <Bouncy onPress={() => { setMode(mode === 'signUp' ? 'signIn' : 'signUp'); setAuthMsg(''); }} style={{ marginTop: 18 }}>
                  <Text style={styles.link}>{mode === 'signUp' ? t('auth.haveAccount') : t('auth.noAccount')}</Text>
                </Bouncy>
              </>
            )}
          </>
        )}

        {stepKey === 'name' && (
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

        {stepKey === 'interests' && (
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

        {stepKey === 'city' && (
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

        {stepKey === 'langs' && (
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
        {step > 0 && <Button title={t('common.back')} kind="ghost" onPress={() => (stepKey === 'name' && signedIn ? (signOut(), setStepKey('auth')) : setStep(step - 1))} />}
        <Button
          title={busy ? '…' : step === TOTAL - 1 ? t('onb.finish') : stepKey === 'auth' && !signedIn ? t(mode === 'signUp' ? 'auth.signUp' : 'auth.signIn') : t('common.next')}
          onPress={next}
          disabled={!canNext}
          style={{ flex: 1 }}
          testID="next"
        />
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
  error: { color: C.hot, fontWeight: '700', marginTop: 12 },
  link: { color: C.primary, fontWeight: '800', fontSize: 15 },
  tileText: { fontSize: 13, fontWeight: '800', color: C.ink, marginTop: 6, textAlign: 'center' },
});
