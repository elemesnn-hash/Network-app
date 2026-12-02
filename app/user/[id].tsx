import { Stack, useLocalSearchParams } from 'expo-router';

import { ProfileView } from '@/components/ProfileView';
import { Muted, Screen } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function UserProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userById } = useStore();
  const user = userById(id);
  if (!user) return <Screen><Muted>🤷</Muted></Screen>;
  return (
    <>
      <Stack.Screen options={{ title: user.username }} />
      <ProfileView user={user} />
    </>
  );
}
