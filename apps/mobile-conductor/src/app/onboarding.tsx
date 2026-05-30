import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '../store/auth.store';

export default function OnboardingScreen() {
  const [selectedPlan, setSelectedPlan] = useState('free');
  const { setPlanCompleted } = useAuthStore();

  const planes = {
    free: { name: 'FREE', price: 'Gratis', rides: 8, desc: 'Empieza gratis – 8 rides/mes sin costo', color: '#4CAF50' },
    basic: { name: 'Básico', price: '$8/mes', rides: 30, desc: '30 rides incluidos', color: '#2196F3' },
    pro: { name: 'Pro', price: '$18/mes', rides: 80, desc: '80 rides + prioridad', color: '#FF5722' },
  };

  const handleContinue = () => {
    setPlanCompleted();
    router.push('/vehiculos/nuevo');
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>¡Bienvenido a poolsar!</Text>
      <Text style={styles.subtitle}>Conectamos conductores con pasajeros. Gana dinero haciendo tus trayectos diarios.</Text>

      <Text style={styles.sectionTitle}>Elige tu plan</Text>

      {Object.entries(planes).map(([key, plan]) => (
        <TouchableOpacity key={key} style={[styles.planCard, selectedPlan === key && styles.planCardSelected]} onPress={() => setSelectedPlan(key)}>
          <View style={styles.planHeader}>
            <Text style={[styles.planName, { color: plan.color }]}>{plan.name}</Text>
            <Text style={styles.planPrice}>{plan.price}</Text>
          </View>
          <Text style={styles.planDesc}>{plan.desc}</Text>
          <Text style={styles.planRides}>🎯 {plan.rides} rides/mes</Text>
        </TouchableOpacity>
      ))}

      <TouchableOpacity style={styles.button} onPress={handleContinue}>
        <Text style={styles.buttonText}>Comenzar →</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 24 },
  title: { fontSize: 32, fontWeight: '300', marginBottom: 12 },
  subtitle: { fontSize: 15, color: '#666', lineHeight: 22, marginBottom: 32 },
  sectionTitle: { fontSize: 20, fontWeight: '300', marginBottom: 16 },
  planCard: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 16, padding: 20, marginBottom: 12 },
  planCardSelected: { borderColor: '#000', backgroundColor: '#fafafa' },
  planHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  planName: { fontSize: 18, fontWeight: '600' },
  planPrice: { fontSize: 16, fontWeight: '500', color: '#000' },
  planDesc: { fontSize: 14, color: '#666', marginBottom: 8 },
  planRides: { fontSize: 13, color: '#999' },
  button: { backgroundColor: '#000', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 16, marginBottom: 40 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '500' },
});
