import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { interestById, languageLabel } from '@/lib/data';
import { APP_LANGUAGES, type TKey } from '@/lib/i18n';
import { ME_ID, useStore } from '@/lib/store';
import type { User } from '@/lib/types';
import { Avatar, Bouncy, Button, C, Card, Chip, H2, Muted, R } from './ui';

export function ProfileView({ user, inTab }: { user: User; inTab?: boolean }) {
  const store = useStore();
  const { t, posts, following, toggleFollow, setLanguage, lang, reset, statsFor, live } = store;
  const insets = useSafeAreaInsets();
  const isMe = user.id === ME_ID;

  const st = statsFor(user.id);
  const eventsCount = st.events;
  const followerCount = st.followers;
  const followingCount = st.following;
  const photos = posts.filter((x) => x.authorId === user.id);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, paddingTop: inTab ? insets.top + 12 : 8, paddingBottom: 60 }}>
      <View style={styles.head}>
        <Avatar emoji={user.emoji} color={user.color} size={96} ring={C.primary} />
        <View style={styles.stats}>
          {[
            [eventsCount, t('profile.events')],
            [followerCount, t('profile.followers')],
            [followingCount, t('profile.following')],
          ].map(([n, label]) => (
            <View key={String(label)} style={{ alignItems: 'center' }}>
              <Text style={styles.statN}>{n}</Text>
              <Text style={styles.statL}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={styles.name}>
        {user.name} {user.verified ? '✔️' : ''}
      </Text>
      <Muted>
        @{user.username} · 📍 {user.city}
      </Muted>
      {user.isOrg && <Text style={styles.org}>🏛 {t('profile.org')}</Text>}
      {!!user.bio && <Text style={styles.bio}>{user.bio}</Text>}
      <Muted>🗣 {user.languages.map(languageLabel).join(', ')}</Muted>

      {!isMe && user.id !== 'crew' && (
        <Button
          title={following.includes(user.id) ? t('profile.followingBtn') : t('profile.follow')}
          kind={following.includes(user.id) ? 'soft' : 'primary'}
          onPress={() => toggleFollow(user.id)}
          style={{ marginTop: 14 }}
        />
      )}

      <H2 style={styles.section}>{t('profile.interests')}</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {user.interests.map((id) => {
          const i = interestById(id);
          return <Chip key={id} label={`${i.emoji} ${t(`interest.${id}` as TKey)}`} selected color={i.color} onPress={() => router.push({ pathname: '/explore', params: { interest: id } })} />;
        })}
      </View>

      {photos.length > 0 && (
        <>
          <H2 style={styles.section}>{t('profile.photos')}</H2>
          <View style={styles.grid}>
            {photos.map((ph) => (
              <View key={ph.id} style={[styles.photo, { backgroundColor: ph.color }]}>
                <Text style={{ fontSize: 40 }}>{ph.emoji}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      {isMe && (
        <>
          <H2 style={styles.section}>⚙️ {t('profile.settings')}</H2>
          <Text style={styles.settingLabel}>{t('profile.appLanguage')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {APP_LANGUAGES.map((l) => (
              <Chip key={l.code} label={`${l.flag} ${l.label}`} selected={lang === l.code} onPress={() => setLanguage(l.code)} />
            ))}
          </View>
          <Bouncy onPress={reset} style={{ marginTop: 18 }}>
            <Text style={{ color: C.hot, fontWeight: '800' }}>{live ? `👋 ${t('profile.signOut')}` : `↺ ${t('profile.reset')}`}</Text>
          </Bouncy>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  stats: { flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 12 },
  statN: { fontSize: 20, fontWeight: '800', color: C.ink },
  statL: { fontSize: 12, color: C.muted, fontWeight: '600' },
  name: { fontSize: 22, fontWeight: '800', color: C.ink, marginTop: 14 },
  org: { marginTop: 6, fontWeight: '700', color: C.primary },
  bio: { fontSize: 15, color: C.ink, marginVertical: 8, lineHeight: 21 },
  section: { marginTop: 24, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -2 },
  photo: { width: '33.33%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.bg },
  settingLabel: { fontWeight: '700', color: C.muted, marginBottom: 8 },
});
