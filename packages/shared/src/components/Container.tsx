import React, { ReactNode } from 'react';
import { View, StyleSheet, ViewStyle, SafeAreaView } from 'react-native';

interface ContainerProps {
  children: ReactNode;
  style?: ViewStyle;
}

export function Container({ children, style }: ContainerProps) {
  return (
    <SafeAreaView style={[styles.safeArea, style]}>
      <View style={[styles.container, style]}>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
});
