import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';

export default function OnboardingScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>¡Bienvenido a poolsar!</Text>
      <Text style={styles.subtitle}>
        Encuentra viajes seguros y económicos en tu ciudad
      </Text>

      <TouchableOpacity 
        style={styles.button} 
        onPress={() => router.push('/perfil/completar')}
      >
        <Text style={styles.buttonText}>Comenzar a viajar →</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 32, fontWeight: '300', marginBottom: 16, textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#666', textAlign: 'center', marginBottom: 48 },
  button: { backgroundColor: '#000', borderRadius: 12, padding: 16, alignItems: 'center', width: '100%' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '500' },
});
