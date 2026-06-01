// =============================================================================
// poolsar v0.2.2 — App Conductor: Tabs Layout con SOS
// Orden: Inicio | Mis Rides | Crear | SOS | Perfil
// =============================================================================
import { Tabs }         from 'expo-router';
import { Redirect }     from 'expo-router';
import { Text, View }   from 'react-native';
import { useAuthStore } from '../../store/auth.store';
import { useSOSStore }  from '../../store/sos.store';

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

export default function TabsLayout() {
  const { isAuthenticated, userRole } = useAuthStore();

  if (!isAuthenticated || userRole !== 'conductor') {
    return <Redirect href="/(auth)" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown:             true,
        headerStyle:             { backgroundColor: '#fff' },
        headerTitleStyle:        { color: '#111827', fontWeight: '600' },
        tabBarStyle:             { backgroundColor: '#fff', borderTopColor: '#E5E7EB' },
        tabBarActiveTintColor:   '#111827',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarLabelStyle:        { fontSize: 11, fontWeight: '600' },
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
        name="rides"
        options={{
          title: 'Mis Rides',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🚗" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="crear"
        options={{
          title: 'Crear',
          tabBarIcon: ({ focused }) => <TabIcon emoji="➕" focused={focused} />,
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