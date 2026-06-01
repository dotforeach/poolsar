import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '../../store/auth.store';

export default function NuevoVehiculoScreen() {
  const [placa, setPlaca] = useState('');
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [color, setColor] = useState('');
  const { setVehicleCompleted } = useAuthStore();

  const handleSave = () => {
    if (!placa || !marca || !modelo || !color) {
      Alert.alert('Error', 'Completa todos los campos');
      return;
    }

    setVehicleCompleted();
    
    Alert.alert('Éxito', 'Vehículo registrado', [
      { text: 'Ir al inicio', onPress: () => router.replace('/(tabs)') }
    ]);
  };

  const handleSkip = () => {
    Alert.alert(
      '¿Saltar por ahora?',
      'Puedes agregar tu vehículo después desde el perfil.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Saltar', onPress: () => router.replace('/(tabs)') }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Agrega tu vehículo</Text>
      <Text style={styles.subtitle}>Para publicar rides necesitas registrar tu vehículo.</Text>

      <TextInput style={styles.input} placeholderTextColor="#9CA3AF" placeholder="Placa (ej: AB-123)" value={placa} onChangeText={setPlaca} />
      <TextInput style={styles.input} placeholderTextColor="#9CA3AF" placeholder="Marca (ej: Toyota)" value={marca} onChangeText={setMarca} />
      <TextInput style={styles.input} placeholderTextColor="#9CA3AF" placeholder="Modelo (ej: Corolla)" value={modelo} onChangeText={setModelo} />
      <TextInput style={styles.input} placeholderTextColor="#9CA3AF" placeholder="Color (ej: Blanco)" value={color} onChangeText={setColor} />

      <TouchableOpacity style={styles.button} onPress={handleSave}>
        <Text style={styles.buttonText}>Agregar vehículo →</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={handleSkip}>
        <Text style={styles.skipText}>Saltar por ahora</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 24, paddingTop: 60 },
  title: { fontSize: 28, fontWeight: '300', marginBottom: 12 },
  subtitle: { fontSize: 14, color: '#666', marginBottom: 32 },
  input: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 12, padding: 16, fontSize: 16, marginBottom: 16, backgroundColor: '#fafafa' },
  button: { backgroundColor: '#000', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '500' },
  skipText: { textAlign: 'center', color: '#999', marginTop: 16 },
});
