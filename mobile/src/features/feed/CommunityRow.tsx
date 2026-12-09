import { useRouter } from 'expo-router';

import type { Community } from '@/api/types/feed';
import { Avatar } from '@/components/ui/Avatar';
import { ListRow } from '@/components/ui/ListRow';

export function CommunityRow({ community }: { community: Community }) {
  const router = useRouter();
  const kind = community.privacy === 'private' ? 'Private community' : 'Public page';
  const state = community.isAdmin
    ? 'Admin'
    : community.isMember
      ? 'Joined'
      : community.isPending
        ? 'Requested'
        : null;
  return (
    <ListRow
      title={community.name}
      subtitle={`${kind} · ${community.memberCount} member${community.memberCount === 1 ? '' : 's'}${state ? ` · ${state}` : ''}`}
      leading={<Avatar name={community.name} uri={community.avatarUrl} size={44} />}
      chevron
      onPress={() => router.push({ pathname: '/space/[slug]', params: { slug: community.slug } })}
    />
  );
}
