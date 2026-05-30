import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { useAuthStore } from '../../store/auth.store';

export default function CompletarPerfilScreen() {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const { setProfileCompleted } = useAuthStore();

  const handleSave = () => {
    if (!nombre || !telefono) {
      Alert.alert('Error', 'Completa todos los campos');
      return;
    }

    setProfileCompleted();
    Alert.alert('Éxito', 'Perfil completado', [
      { text: 'Ir al inicio', onPress: () => router.replace('/(tabs)') }
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Completa tu perfil</Text>
      
      <TextInput 
        style={styles.input} 
        placeholder="Nombre completo *" 
        value={nombre} 
        onChangeText={setNombre} 
      />
      
      <TextInput 
        style={styles.input} 
        placeholder="Teléfono *" 
        value={telefono} 
        onChangeText={setTelefono} 
        keyboardType="phone-pad"
      />

      <TouchableOpacity style={styles.button} onPress={handleSave}>
        <Text style={styles.buttonText}>Guardar y continuar</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 24, paddingTop: 60 },
  title: { fontSize: 28, fontWeight: '300', marginBottom: 32 },
  input: { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 12, padding: 16, fontSize: 16, marginBottom: 16, backgroundColor: '#fafafa' },
  button: { backgroundColor: '#000', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '500' },
});
