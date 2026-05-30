import { Stack }               from 'expo-router';
import { useEffect, useState }  from 'react';
import { View, ActivityIndicator } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage            from '@react-native-async-storage/async-storage';
import * as SecureStore        from 'expo-secure-store';
import { useAuthStore }        from '../store/auth.store';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

// Limpia todo storage antes de montar el store
async function limpiarStorage() {
  await AsyncStorage.removeItem('poolsar-conductor-auth-storage').catch(() => {});
  await SecureStore.deleteItemAsync('poolsar_access_token').catch(() => {});
  await SecureStore.deleteItemAsync('poolsar_refresh_token').catch(() => {});
  await SecureStore.deleteItemAsync('poolsar_user_role').catch(() => {});
  await SecureStore.deleteItemAsync('poolsar_user_id').catch(() => {});
  await SecureStore.deleteItemAsync('poolsar_public_user_id').catch(() => {});
}

export default function RootLayout() {
  const { isLoading, restore } = useAuthStore();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    limpiarStorage()
      .then(() => restore())
      .finally(() => setIsReady(true));
  }, []);

  if (!isReady || isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#111827" />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Stack screenOptions={{ headerShown: false }} />
    </QueryClientProvider>
  );
}
