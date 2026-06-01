// =============================================================================
// poolsar v0.2.2 — Pantalla Contactos de Emergencia
// Lista, agrega y elimina contactos que reciben SMS al activar SOS
// =============================================================================
import React from 'react';
import {
    View, Text, TouchableOpacity, ScrollView,
    StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../services/api.service';

interface Contacto {
    id: string;
    nombre: string;
    telefono: string;
    relacion: string;
    es_principal: boolean;
    created_at: string;
}

export default function ContactosEmergenciaScreen() {
    const queryClient = useQueryClient();

    const { data: contactos, isLoading } = useQuery<Contacto[]>({
        queryKey: ['contactos'],
        queryFn: () => apiClient.get('/users/me/contactos-emergencia'),
    });

    const { mutate: eliminar } = useMutation({
        mutationFn: (id: string) => apiClient.delete(`/users/me/contactos-emergencia/${id}`),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['contactos'] });
            queryClient.invalidateQueries({ queryKey: ['perfil'] });
        },
        onError: (err) => {
            console.error('Error eliminando contacto:', err);
            Alert.alert('Error', `No se pudo eliminar: ${err instanceof Error ? err.message : JSON.stringify(err)}`);
        },
    });

    const handleEliminar = (contacto: Contacto) => {
        Alert.alert(
            'Eliminar contacto',
            `¿Eliminar a ${contacto.nombre} de tus contactos de emergencia?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Eliminar', style: 'destructive', onPress: () => eliminar(contacto.id) },
            ]
        );
    };

    if (isLoading) {
        return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;
    }

    return (
        <ScrollView style={s.container} contentContainerStyle={s.content}>
            <Text style={s.titulo}>Contactos de emergencia</Text>
            <Text style={s.subtitulo}>
                Estas personas recibirán un SMS con tu ubicación cuando actives el botón SOS.
            </Text>

            {/* Aviso */}
            <View style={s.aviso}>
                <Text style={s.avisoText}>
                    🚨 Agrega al menos un contacto de confianza. Se les notificará automáticamente en una emergencia.
                </Text>
            </View>

            {/* Botón agregar */}
            <TouchableOpacity style={s.btnAgregar} onPress={() => router.push('/perfil/contactos/nuevo')}>
                <Text style={s.btnAgregarText}>+ Agregar contacto</Text>
            </TouchableOpacity>

            {/* Lista */}
            {(contactos ?? []).length === 0 ? (
                <View style={s.vacio}>
                    <Text style={s.vacioEmoji}>👥</Text>
                    <Text style={s.vacioTitulo}>Sin contactos aún</Text>
                    <Text style={s.vacioSub}>Agrega un contacto de emergencia para mayor seguridad.</Text>
                </View>
            ) : (
                <View style={s.lista}>
                    {(contactos ?? []).map((c) => (
                        <View key={c.id} style={s.card}>
                            <View style={s.cardLeft}>
                                <View style={s.inicial}>
                                    <Text style={s.inicialText}>{c.nombre.charAt(0).toUpperCase()}</Text>
                                </View>
                                <View style={s.cardInfo}>
                                    <View style={s.cardNombreRow}>
                                        <Text style={s.cardNombre}>{c.nombre}</Text>
                                        {c.es_principal && (
                                            <View style={s.badgePrincipal}>
                                                <Text style={s.badgePrincipalText}>Principal</Text>
                                            </View>
                                        )}
                                    </View>
                                    <Text style={s.cardTelefono}>{c.telefono}</Text>
                                    <Text style={s.cardRelacion}>{c.relacion}</Text>
                                </View>
                            </View>
                            <TouchableOpacity onPress={() => handleEliminar(c)} style={s.btnEliminar}>
                                <Text style={s.btnEliminarText}>🗑️</Text>
                            </TouchableOpacity>
                        </View>
                    ))}
                </View>
            )}

            <Text style={s.nota}>
                Máximo 3 contactos de emergencia. El contacto principal recibe el SMS primero.
            </Text>
        </ScrollView>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#fff' },
    content: { padding: 24, paddingBottom: 40 },
    titulo: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 6 },
    subtitulo: { fontSize: 14, color: '#6B7280', lineHeight: 21, marginBottom: 16 },
    aviso: { backgroundColor: '#FEF3C7', borderRadius: 12, padding: 12, marginBottom: 20, borderWidth: 1, borderColor: '#FDE68A' },
    avisoText: { fontSize: 13, color: '#92400E', lineHeight: 19 },
    btnAgregar: { backgroundColor: '#EFF6FF', borderRadius: 12, padding: 14, alignItems: 'center', marginBottom: 20 },
    btnAgregarText: { color: '#1D4ED8', fontWeight: '700', fontSize: 15 },
    vacio: { alignItems: 'center', paddingVertical: 40 },
    vacioEmoji: { fontSize: 48, marginBottom: 12 },
    vacioTitulo: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 6 },
    vacioSub: { fontSize: 14, color: '#6B7280', textAlign: 'center' },
    lista: { gap: 10 },
    card: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F9FAFB', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' },
    cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
    inicial: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
    inicialText: { color: '#fff', fontSize: 18, fontWeight: '700' },
    cardInfo: { flex: 1 },
    cardNombreRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
    cardNombre: { fontSize: 15, fontWeight: '600', color: '#111827' },
    badgePrincipal: { backgroundColor: '#D1FAE5', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
    badgePrincipalText: { fontSize: 10, color: '#059669', fontWeight: '700' },
    cardTelefono: { fontSize: 13, color: '#374151', fontFamily: 'monospace' },
    cardRelacion: { fontSize: 12, color: '#9CA3AF', marginTop: 1 },
    btnEliminar: { padding: 8 },
    btnEliminarText: { fontSize: 20 },
    nota: { fontSize: 12, color: '#9CA3AF', textAlign: 'center', marginTop: 20 },
});