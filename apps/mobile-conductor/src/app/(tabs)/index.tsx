import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '../../store/auth.store';

export default function HomeScreen() {
  const { user } = useAuthStore();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.greeting}>¡Hola, {user?.fullName?.split(' ')[0] || 'Conductor'}!</Text>
        <Text style={styles.subtitle}>¿Qué deseas hacer hoy?</Text>
      </View>

      <View style={styles.menuGrid}>
        <TouchableOpacity style={styles.menuCard} onPress={() => router.push('/(tabs)/rides')}>
          <Text style={styles.menuEmoji}>🚗</Text>
          <Text style={styles.menuTitle}>Mis Rides</Text>
          <Text style={styles.menuDesc}>Ver y gestionar viajes</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuCard} onPress={() => router.push('/(tabs)/crear')}>
          <Text style={styles.menuEmoji}>➕</Text>
          <Text style={styles.menuTitle}>Crear Ride</Text>
          <Text style={styles.menuDesc}>Publicar nuevo viaje</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuCard} onPress={() => router.push('/(tabs)/perfil')}>
          <Text style={styles.menuEmoji}>👤</Text>
          <Text style={styles.menuTitle}>Perfil</Text>
          <Text style={styles.menuDesc}>Tu información</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { padding: 24, paddingTop: 20 },
  greeting: { fontSize: 28, fontWeight: '300', color: '#000', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#666' },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 12, gap: 12 },
  menuCard: { width: '30%', backgroundColor: '#f5f5f5', borderRadius: 16, padding: 16, alignItems: 'center', marginHorizontal: '1.5%', marginBottom: 16 },
  menuEmoji: { fontSize: 32, marginBottom: 8 },
  menuTitle: { fontSize: 14, fontWeight: '600', color: '#000', marginBottom: 4 },
  menuDesc: { fontSize: 10, color: '#666', textAlign: 'center' },
});
