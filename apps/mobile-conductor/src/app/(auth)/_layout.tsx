import { Redirect, Stack } from 'expo-router';
import { useAuthStore }    from '../../store/auth.store';

export default function AuthLayout() {
  const { isAuthenticated, hasPlan, hasVehicle } = useAuthStore();

  if (isAuthenticated) {
    if (!hasPlan) return <Redirect href="/onboarding" />;
    if (!hasVehicle) return <Redirect href="/vehiculos/nuevo" />;
    return <Redirect href="/(tabs)" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
