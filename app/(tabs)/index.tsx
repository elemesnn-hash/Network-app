import { router } from 'expo-router';
import { Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventCard } from '@/components/EventCard';
import { Avatar, Bouncy, Button, C, Card, H1, H2, Muted, R } from '@/components/ui';
import { interestById } from '@/lib/data';
import type { TKey } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { siteUrl } from '@/lib/supabase';

export default function Home() {
  const { t, me, visibleEvents, posts, userById, live } = useStore();
  const insets = useSafeAreaInsets();
  if (!me) return null;

  const now = Date.now();
  const weekAhead = now + 7 * 86400_000;
  const upcoming = visibleEvents
    .filter((e) => new Date(e.startsAt).getTime() > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const auto = upcoming.filter((e) => e.source === 'auto');
  const forYou = upcoming
    .filter((e) => e.source === 'user' && new Date(e.startsAt).getTime() < weekAhead)
    .sort((a, b) => Number(me.interests.includes(b.interestId)) - Number(me.interests.includes(a.interestId)));
  const link = siteUrl();
  const share = async () => {
    const message = `${t('app.tagline')} ${link}`;
    try {
      if (Platform.OS === 'web') {
        const nav = globalThis.navigator as Navigator | undefined;
        if (nav?.share) return await nav.share({ title: 'Connect', text: t('app.tagline'), url: link });
        await nav?.clipboard?.writeText(link);
        return;
      }
      await Share.share({ message });
    } catch {}
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 40 }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <H1>{t('home.hello', { name: me.name })}</H1>
          <Muted>📍 {me.city}</Muted>
        </View>
        <Bouncy onPress={() => router.push('/profile')}>
          <Avatar emoji={me.emoji} color={me.color} size={44} ring={C.primary} />
        </Bouncy>
      </View>

      {/* Stories-style interest highlights */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 14 }}>
        {me.interests.map((id) => {
          const i = interestById(id);
          return (
            <Bouncy key={id} onPress={() => router.push({ pathname: '/explore', params: { interest: id } })} style={styles.story}>
              <View style={[styles.storyRing, { borderColor: i.color }]}>
                <View style={[styles.storyInner, { backgroundColor: i.color + '33' }]}>
                  <Text style={{ fontSize: 30 }}>{i.emoji}</Text>
                </View>
              </View>
              <Text style={styles.storyLabel} numberOfLines={1}>
                {t(`interest.${id}` as TKey)}
              </Text>
            </Bouncy>
          );
        })}
      </ScrollView>


      {auto.length > 0 && (
        <>
          <View style={styles.section}>
            <H2>{t('home.autoEvents')}</H2>
            <Muted>{t('home.autoHint')}</Muted>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}>
            {auto.map((e) => (
              <EventCard key={e.id} event={e} wide />
            ))}
          </ScrollView>
        </>
      )}

      {live && !!link && (
        <Card style={{ marginHorizontal: 20, marginTop: 14, backgroundColor: C.primarySoft }}>
          <H2>{t('home.invite')}</H2>
          <Muted style={{ marginTop: 4 }}>{t('home.inviteHint')}</Muted>
          <Text selectable style={styles.link}>{link}</Text>
          <Button title={`📤 ${t('home.share')}`} onPress={share} style={{ marginTop: 10 }} />
        </Card>
      )}

      <View style={styles.section}>
        <H2>{t('home.forYou', { city: me.city })}</H2>
      </View>
      <View style={{ paddingHorizontal: 20 }}>
        {forYou.map((e) => (
          <EventCard key={e.id} event={e} />
        ))}
        {forYou.length === 0 && (
          <Bouncy onPress={() => router.push('/create')} style={styles.empty}>
            <Text style={{ fontSize: 40 }}>🌱</Text>
            <Muted style={{ textAlign: 'center', marginTop: 6 }}>{t('home.emptyCity', { city: me.city })}</Muted>
          </Bouncy>
        )}
      </View>

      {posts.length > 0 && (
        <View style={styles.section}>
          <H2>{t('home.friends')}</H2>
        </View>
      )}
      {posts.map((p) => {
        const u = userById(p.authorId);
        if (!u) return null;
        return (
          <Card key={p.id} style={{ marginHorizontal: 20, marginBottom: 14, padding: 0, overflow: 'hidden' }}>
            <Bouncy onPress={() => router.push(`/user/${u.id}`)} style={styles.postHead}>
              <Avatar emoji={u.emoji} color={u.color} size={36} />
              <Text style={styles.postName}>
                {u.name} {u.verified ? '✔️' : ''}
              </Text>
            </Bouncy>
            <View style={[styles.postImg, { backgroundColor: p.color }]}>
              <Text style={{ fontSize: 90 }}>{p.emoji}</Text>
            </View>
            <View style={{ padding: 14 }}>
              <Text style={styles.postCaption}>
                <Text style={{ fontWeight: '800' }}>{u.username} </Text>
                {p.caption}
              </Text>
              <Muted style={{ marginTop: 6 }}>❤️ {p.likes}</Muted>
            </View>
          </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 },
  story: { alignItems: 'center', marginRight: 14, width: 72 },
  storyRing: { width: 70, height: 70, borderRadius: 35, borderWidth: 3, padding: 3 },
  storyInner: { flex: 1, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  storyLabel: { fontSize: 12, fontWeight: '700', color: C.ink, marginTop: 6 },
  section: { paddingHorizontal: 20, marginTop: 18, marginBottom: 12 },
  link: { marginTop: 8, fontWeight: '800', color: C.primary, fontSize: 15 },
  empty: { alignItems: 'center', padding: 24, borderRadius: R.lg, borderWidth: 2, borderStyle: 'dashed', borderColor: C.line },
  postHead: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  postName: { fontWeight: '800', color: C.ink, fontSize: 15 },
  postImg: { height: 220, alignItems: 'center', justifyContent: 'center' },
  postCaption: { color: C.ink, fontSize: 15, lineHeight: 21 },
});
