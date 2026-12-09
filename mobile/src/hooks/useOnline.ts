import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

/** True unless the OS reports no usable connection. Unknown counts as online to avoid false alarms. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((s) => {
      setOnline(s.isConnected !== false && s.isInternetReachable !== false);
    });
    return unsubscribe;
  }, []);
  return online;
}
