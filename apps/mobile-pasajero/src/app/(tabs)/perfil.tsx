import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function PasajeroPerfilScreen() {
  return (
    <View style={styles.container}>
      <Text>Mi Perfil</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
