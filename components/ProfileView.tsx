import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { interestById, languageLabel } from '@/lib/data';
import { ALL_BADGES, levelFromXp, levelName, levelProgress } from '@/lib/game';
import { APP_LANGUAGES, type TKey } from '@/lib/i18n';
import { ME_ID, useStore } from '@/lib/store';
import type { User } from '@/lib/types';
import { Avatar, Bouncy, Button, C, Card, Chip, H2, Muted, ProgressBar, R } from './ui';

/** Stable pseudo-random number for demo stats of seeded people. */
const seed = (s: string, mod: number) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % mod;

export function ProfileView({ user, inTab }: { user: User; inTab?: boolean }) {
  const store = useStore();
  const { t, rsvps, posts, following, followers, toggleFollow, attended, badges, xpTotal, users, setLanguage, lang, reset } = store;
  const insets = useSafeAreaInsets();
  const isMe = user.id === ME_ID;

  const xp = isMe ? xpTotal : 150 + seed(user.id, 1400);
  const p = isMe ? store.progress : levelProgress(xp);
  const eventsCount = isMe ? attended.length : rsvps.filter((r) => r.userId === user.id).length + seed(user.id, 30);
  const followerCount = isMe ? followers.length : 20 + seed(user.username, 400) + (following.includes(user.id) ? 1 : 0);
  const followingCount = isMe ? following.length : 15 + seed(user.name, 200);
  const earned = isMe ? badges : ALL_BADGES.filter((_, i) => seed(user.id + i, 3) === 0).map((b) => b.id);
  const photos = posts.filter((x) => x.authorId === user.id);

  const leaderboard = isMe
    ? [...users.filter((u) => !u.isOrg).map((u) => ({ u, xp: 20 + seed(u.id + 'week', 260) })), { u: user, xp: Math.min(xpTotal, 400) }]
        .sort((a, b) => b.xp - a.xp)
        .slice(0, 5)
    : [];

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

      <Card style={{ marginTop: 18 }}>
        <Text style={styles.level}>⚡ {t('profile.level', { n: levelFromXp(xp), name: t(`level.${levelName(p.level)}` as TKey) })}</Text>
        <View style={{ marginVertical: 8 }}>
          <ProgressBar ratio={p.ratio} color={C.sun} />
        </View>
        <Muted>{t('profile.xp', { current: p.current, needed: p.needed })}</Muted>
        {isMe && store.streak > 0 && <Text style={[styles.level, { marginTop: 8 }]}>{t('home.streak', { n: store.streak })}</Text>}
      </Card>

      <H2 style={styles.section}>{t('profile.badges')}</H2>
      <View style={styles.badges}>
        {ALL_BADGES.filter((b) => isMe || earned.includes(b.id)).map((b) => {
          const on = earned.includes(b.id);
          return (
            <View key={b.id} style={[styles.badge, !on && { opacity: 0.35 }]}>
              <View style={[styles.badgeIcon, on && { backgroundColor: C.sun }]}>
                <Text style={{ fontSize: 26 }}>{on ? b.emoji : '🔒'}</Text>
              </View>
              <Text style={styles.badgeName} numberOfLines={2}>
                {t(b.name as TKey)}
              </Text>
            </View>
          );
        })}
      </View>

      <H2 style={styles.section}>{t('profile.interests')}</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {user.interests.map((id) => {
          const i = interestById(id);
          return <Chip key={id} label={`${i.emoji} ${t(`interest.${id}` as TKey)}`} selected color={i.color} onPress={() => router.push({ pathname: '/explore', params: { interest: id } })} />;
        })}
      </View>

      {isMe && (
        <>
          <H2 style={styles.section}>🏆 {t('profile.leaderboard')}</H2>
          <Card style={{ paddingVertical: 6 }}>
            {leaderboard.map((row, idx) => (
              <View key={row.u.id} style={[styles.lbRow, row.u.id === ME_ID && { backgroundColor: C.primarySoft }]}>
                <Text style={styles.lbRank}>{['🥇', '🥈', '🥉'][idx] ?? idx + 1}</Text>
                <Avatar emoji={row.u.emoji} color={row.u.color} size={32} />
                <Text style={styles.lbName}>{row.u.name}</Text>
                <Text style={styles.lbXp}>{row.xp} XP</Text>
              </View>
            ))}
          </Card>
        </>
      )}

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
            <Text style={{ color: C.hot, fontWeight: '800' }}>↺ {t('profile.reset')}</Text>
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
  level: { fontSize: 16, fontWeight: '800', color: C.ink },
  section: { marginTop: 24, marginBottom: 12 },
  badges: { flexDirection: 'row', flexWrap: 'wrap' },
  badge: { width: '25%', alignItems: 'center', marginBottom: 14 },
  badgeIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' },
  badgeName: { fontSize: 11, fontWeight: '700', color: C.ink, textAlign: 'center', marginTop: 4, paddingHorizontal: 2 },
  lbRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: R.sm, gap: 10 },
  lbRank: { width: 26, fontSize: 18, textAlign: 'center', fontWeight: '800', color: C.ink },
  lbName: { flex: 1, fontWeight: '700', color: C.ink },
  lbXp: { fontWeight: '800', color: C.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -2 },
  photo: { width: '33.33%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.bg },
  settingLabel: { fontWeight: '700', color: C.muted, marginBottom: 8 },
});
