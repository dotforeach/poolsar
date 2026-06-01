// =============================================================================
// poolsar v0.2.2 — App Pasajero: Tabs Layout con SOS
// Orden: Inicio | Buscar | Mis Viajes | Rides | SOS | Perfil
// =============================================================================
import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';
import { useSOSStore } from '../../store/sos.store';

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
}

function SosTabIcon({ focused }: { focused: boolean }) {
  const { sosActivo } = useSOSStore();
  return (
    <View>
      <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>🆘</Text>
      {sosActivo && (
        <View style={{
          position: 'absolute', top: -2, right: -2,
          width: 8, height: 8, borderRadius: 4,
          backgroundColor: '#DC2626',
        }} />
      )}
    </View>
  );
}

export default function PasajeroTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: '#fff' },
        headerTitleStyle: { color: '#111827', fontWeight: '600' },
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: '#E5E7EB' },
        tabBarActiveTintColor: '#111827',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🏠" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="buscar"
        options={{
          title: 'Buscar',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🔍" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="mis-viajes"
        options={{
          title: 'Mis Viajes',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🗺️" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="mis-rides"
        options={{
          title: 'Rides',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🚗" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="sos"
        options={{
          title: 'SOS',
          tabBarIcon: ({ focused }) => <SosTabIcon focused={focused} />,
          tabBarActiveTintColor: '#DC2626',
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ focused }) => <TabIcon emoji="👤" focused={focused} />,
        }}
      />
    </Tabs>
  );
}