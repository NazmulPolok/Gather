import { Redirect } from 'expo-router';

import { routeGuard, useSessionStore } from '@/auth/sessionStore';

// Entry point: sends the user to the default tab (Feed, matching the web decision) or to sign-in.
export default function Index() {
  const status = useSessionStore((s) => s.status);
  return <Redirect href={routeGuard(status).showApp ? '/feed' : '/sign-in'} />;
}
