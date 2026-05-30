import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { router } from 'expo-router';

const RELACIONES = ['Padre', 'Madre', 'Esposo/a', 'Hermano/a', 'Amigo/a', 'Otro'];

// Validación de teléfono simple
const esTelefonoValido = (telefono: string): boolean => {
  const telefonoLimpio = telefono.replace(/[\s\-\(\)]/g, '');
  const regexTelefono = /^[0-9]{7,15}$/;
  return regexTelefono.test(telefonoLimpio);
};

export default function NuevoContactoScreen() {
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [relacion, setRelacion] = useState('Amigo/a');
  const [loading, setLoading] = useState(false);
  const [showRelaciones, setShowRelaciones] = useState(false);

  const handleGuardar = async () => {
    if (!nombre.trim()) {
      Alert.alert('Error', 'El nombre es requerido');
      return;
    }
    if (!esTelefonoValido(telefono)) {
      Alert.alert('Error', 'Ingresa un número de teléfono válido');
      return;
    }

    setLoading(true);
    
    // Simular guardado
    setTimeout(() => {
      setLoading(false);
      Alert.alert('Éxito', 'Contacto de emergencia guardado', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    }, 1000);
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Nuevo Contacto de Emergencia</Text>
      
      <Text style={styles.label}>Nombre completo *</Text>
      <TextInput
        style={styles.input}
        placeholder="Ej: Juan Pérez"
        value={nombre}
        onChangeText={setNombre}
      />

      <Text style={styles.label}>Teléfono *</Text>
      <TextInput
        style={styles.input}
        placeholder="Ej: 3001234567"
        value={telefono}
        onChangeText={setTelefono}
        keyboardType="phone-pad"
      />

      <Text style={styles.label}>Relación</Text>
      <TouchableOpacity 
        style={styles.selectButton} 
        onPress={() => setShowRelaciones(!showRelaciones)}
      >
        <Text style={styles.selectText}>{relacion}</Text>
        <Text style={styles.selectArrow}>▼</Text>
      </TouchableOpacity>
      
      {showRelaciones && (
        <View style={styles.optionsContainer}>
          {RELACIONES.map((opcion) => (
            <TouchableOpacity
              key={opcion}
              style={styles.option}
              onPress={() => {
                setRelacion(opcion);
                setShowRelaciones(false);
              }}
            >
              <Text style={styles.optionText}>{opcion}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <TouchableOpacity style={styles.saveButton} onPress={handleGuardar} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.saveButtonText}>Guardar Contacto</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    color: '#333',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#555',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 20,
    backgroundColor: '#f9f9f9',
  },
  selectButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 14,
    marginBottom: 20,
    backgroundColor: '#f9f9f9',
  },
  selectText: {
    fontSize: 16,
    color: '#333',
  },
  selectArrow: {
    fontSize: 12,
    color: '#999',
  },
  optionsContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    marginTop: -15,
    marginBottom: 20,
    backgroundColor: '#fff',
  },
  option: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  optionText: {
    fontSize: 16,
    color: '#333',
  },
  saveButton: {
    backgroundColor: '#000',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
