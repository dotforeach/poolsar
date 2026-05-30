import { Redirect, Stack } from 'expo-router';
import { useAuthStore }    from '../../store/auth.store';

export default function AuthLayout() {
  const { isAuthenticated, hasProfile } = useAuthStore();

  if (isAuthenticated) {
    if (!hasProfile) return <Redirect href="/onboarding" />;
    return <Redirect href="/(tabs)" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}