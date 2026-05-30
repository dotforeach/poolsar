import { Tabs } from 'expo-router';
import { View, Text } from 'react-native';

export default function PasajeroTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: '#fff' },
        headerTitleStyle: { color: '#000', fontWeight: '300' },
        tabBarStyle: { backgroundColor: '#fff' },
        tabBarActiveTintColor: '#000',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="buscar" options={{ title: 'Buscar' }} />
      <Tabs.Screen name="mis-viajes" options={{ title: 'Mis Viajes' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
