import { ProfileView } from '@/components/ProfileView';
import { useStore } from '@/lib/store';

export default function MyProfile() {
  const { me } = useStore();
  if (!me) return null;
  return <ProfileView user={me} inTab />;
}
