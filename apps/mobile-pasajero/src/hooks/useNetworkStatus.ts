// =============================================================================
// poolsar v0.2.0 — Hook useNetworkStatus + pantalla sin conexión
// Detecta cuando el dispositivo pierde conectividad y muestra aviso.
// apps/mobile-conductor/src/hooks/useNetworkStatus.ts
// apps/mobile-pasajero/src/hooks/useNetworkStatus.ts
// =============================================================================
import { useState, useEffect } from 'react';
import NetInfo                 from '@react-native-community/netinfo';

export function useNetworkStatus() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    });
    return unsub;
  }, []);

  return { online };
}
