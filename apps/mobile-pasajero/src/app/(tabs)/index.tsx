import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function PasajeroHomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Inicio</Text>
      <Text style={styles.subtitle}>Encuentra tu próximo viaje</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: '300' },
  subtitle: { fontSize: 14, color: '#666', marginTop: 8 },
});
