// =============================================================================
// poolsar v0.2.2 — App Conductor: Subida de Documentos KYC
// Flujo: elegir foto → presign → PUT a MinIO → POST /users/me/documentos
// =============================================================================
import React, { useState } from 'react';
import {
    View, Text, TouchableOpacity, ScrollView,
    StyleSheet, Alert, ActivityIndicator, Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '../../services/api.service';

interface DocImagen {
    uri: string;
    base64?: string;
    mimeType: string;
}

interface FormDoc {
    tipo: string;
    numero: string;
    fechaVencimiento: string;
    frente: DocImagen | null;
    reverso: DocImagen | null;
    selfie: DocImagen | null;
}

const TIPOS_DOC = [
    { value: 'cedula', label: 'Cédula de identidad' },
    { value: 'licencia', label: 'Licencia de conducir' },
    { value: 'pasaporte', label: 'Pasaporte' },
];

async function seleccionarImagen(): Promise<DocImagen | null> {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
        Alert.alert('Permiso requerido', 'Se necesita acceso a la galería.');
        return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: true,
        aspect: [4, 3],
    });
    if (result.canceled || !result.assets[0]) return null;
    const asset = result.assets[0];
    return { uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg' };
}

async function tomarFoto(): Promise<DocImagen | null> {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
        Alert.alert('Permiso requerido', 'Se necesita acceso a la cámara.');
        return null;
    }
    const result = await ImagePicker.launchCameraAsync({
        quality: 0.8,
        allowsEditing: true,
        aspect: [4, 3],
    });
    if (result.canceled || !result.assets[0]) return null;
    const asset = result.assets[0];
    return { uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg' };
}

async function subirImagen(
    imagen: DocImagen,
    tipo: string,
    sufijo: string,
): Promise<string> {
    // 1. Obtener URL presignada
    const { uploadUrl, publicUrl } = await apiClient.post<{
        uploadUrl: string; publicUrl: string; key: string;
    }>('/storage/presign', {
        tipo,
        contentType: imagen.mimeType,
        sufijo,
    });

    // 2. Subir imagen directamente a MinIO
    const response = await fetch(imagen.uri);
    const blob = await response.blob();

    await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': imagen.mimeType },
        body: blob,
    });

    return publicUrl;
}

export function SubirDocumentosScreen() {
    const [form, setForm] = useState<FormDoc>({
        tipo: 'cedula',
        numero: '',
        fechaVencimiento: '',
        frente: null,
        reverso: null,
        selfie: null,
    });
    const [subiendo, setSubiendo] = useState(false);
    const [paso, setPaso] = useState<'form' | 'exito'>('form');

    const elegirImagen = async (campo: 'frente' | 'reverso' | 'selfie') => {
        Alert.alert('Seleccionar imagen', '¿Cómo deseas agregar la foto?', [
            { text: 'Cámara', onPress: async () => { const img = await tomarFoto(); if (img) setForm(f => ({ ...f, [campo]: img })); } },
            { text: 'Galería', onPress: async () => { const img = await seleccionarImagen(); if (img) setForm(f => ({ ...f, [campo]: img })); } },
            { text: 'Cancelar', style: 'cancel' },
        ]);
    };

    const handleSubmit = async () => {
        if (!form.numero.trim()) {
            Alert.alert('Error', 'Ingresa el número del documento.');
            return;
        }
        if (!form.frente) {
            Alert.alert('Error', 'La foto del frente es obligatoria.');
            return;
        }

        setSubiendo(true);
        try {
            // Subir imágenes en paralelo
            const [urlFrente, urlReverso, urlSelfie] = await Promise.all([
                subirImagen(form.frente, form.tipo, 'frente'),
                form.reverso ? subirImagen(form.reverso, form.tipo, 'reverso') : Promise.resolve(undefined),
                form.selfie ? subirImagen(form.selfie, form.tipo, 'selfie') : Promise.resolve(undefined),
            ]);

            // Registrar documento en el API
            await apiClient.post('/users/me/documentos', {
                tipo: form.tipo,
                numero: form.numero.trim(),
                fechaVencimiento: form.fechaVencimiento || undefined,
                urlFrente,
                urlReverso,
                urlSelfie,
            });

            setPaso('exito');
        } catch (err) {
            Alert.alert('Error', 'No se pudo subir el documento. Intenta de nuevo.');
            console.error('Error subiendo documento:', err);
        } finally {
            setSubiendo(false);
        }
    };

    if (paso === 'exito') {
        return (
            <View style={styles.exitoContainer}>
                <Text style={styles.exitoEmoji}>✅</Text>
                <Text style={styles.exitoTitulo}>Documento enviado</Text>
                <Text style={styles.exitoSub}>
                    Nuestro equipo revisará tu documento en las próximas 24 horas.
                    Te notificaremos cuando sea verificado.
                </Text>
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <Text style={styles.titulo}>Verificación de documentos</Text>
            <Text style={styles.subtitulo}>
                Sube tus documentos para que podamos verificar tu identidad y habilitar tu cuenta.
            </Text>

            {/* Tipo de documento */}
            <Text style={styles.label}>Tipo de documento</Text>
            <View style={styles.tiposContainer}>
                {TIPOS_DOC.map((t) => (
                    <TouchableOpacity
                        key={t.value}
                        style={[styles.tipoBtnContainer, form.tipo === t.value && styles.tipoBtnActivo]}
                        onPress={() => setForm(f => ({ ...f, tipo: t.value }))}
                    >
                        <Text style={[styles.tipoBtnTexto, form.tipo === t.value && styles.tipoBtnTextoActivo]}>
                            {t.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Número */}
            <Text style={styles.label}>Número del documento</Text>
            <View style={styles.inputContainer}>
                <Text
                    style={styles.input}
                    onPress={() => {
                        Alert.prompt('Número del documento', '', (text) => {
                            if (text) setForm(f => ({ ...f, numero: text }));
                        }, 'plain-text', form.numero);
                    }}
                >
                    {form.numero || 'Toca para ingresar...'}
                </Text>
            </View>

            {/* Fecha de vencimiento */}
            <Text style={styles.label}>Fecha de vencimiento (opcional)</Text>
            <View style={styles.inputContainer}>
                <Text
                    style={styles.input}
                    onPress={() => {
                        Alert.prompt('Fecha de vencimiento (AAAA-MM-DD)', '', (text) => {
                            if (text) setForm(f => ({ ...f, fechaVencimiento: text }));
                        }, 'plain-text', form.fechaVencimiento);
                    }}
                >
                    {form.fechaVencimiento || 'AAAA-MM-DD'}
                </Text>
            </View>

            {/* Fotos */}
            {[
                { campo: 'frente' as const, label: 'Foto del frente *', emoji: '📄' },
                { campo: 'reverso' as const, label: 'Foto del reverso', emoji: '📄' },
                { campo: 'selfie' as const, label: 'Selfie con el documento', emoji: '🤳' },
            ].map(({ campo, label, emoji }) => (
                <View key={campo} style={styles.fotoContainer}>
                    <Text style={styles.label}>{emoji} {label}</Text>
                    {form[campo] ? (
                        <TouchableOpacity onPress={() => elegirImagen(campo)}>
                            <Image source={{ uri: form[campo]!.uri }} style={styles.fotoPreview} />
                            <Text style={styles.fotoTexto}>Toca para cambiar</Text>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity style={styles.fotoBtn} onPress={() => elegirImagen(campo)}>
                            <Text style={styles.fotoBtnEmoji}>📷</Text>
                            <Text style={styles.fotoBtnTexto}>Agregar foto</Text>
                        </TouchableOpacity>
                    )}
                </View>
            ))}

            {/* Botón enviar */}
            <TouchableOpacity
                style={[styles.btnEnviar, subiendo && styles.btnEnviarDisabled]}
                onPress={handleSubmit}
                disabled={subiendo}
            >
                {subiendo ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <ActivityIndicator color="#fff" size="small" />
                        <Text style={styles.btnEnviarTexto}>Subiendo documentos...</Text>
                    </View>
                ) : (
                    <Text style={styles.btnEnviarTexto}>Enviar para verificación</Text>
                )}
            </TouchableOpacity>

            <Text style={styles.aviso}>
                🔒 Tus documentos son confidenciales y solo serán revisados por nuestro equipo de verificación.
            </Text>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F9FAFB' },
    content: { padding: 20, paddingBottom: 40 },
    titulo: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 8 },
    subtitulo: { fontSize: 14, color: '#6B7280', lineHeight: 20, marginBottom: 24 },
    label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8, marginTop: 16 },
    tiposContainer: { gap: 8 },
    tipoBtnContainer: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, padding: 12 },
    tipoBtnActivo: { borderColor: '#111827', backgroundColor: '#F3F4F6' },
    tipoBtnTexto: { fontSize: 14, color: '#6B7280' },
    tipoBtnTextoActivo: { color: '#111827', fontWeight: '600' },
    inputContainer: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, padding: 14, backgroundColor: '#fff' },
    input: { fontSize: 15, color: '#111827' },
    fotoContainer: { marginTop: 4 },
    fotoPreview: { width: '100%', height: 180, borderRadius: 12, resizeMode: 'cover' },
    fotoTexto: { fontSize: 12, color: '#6B7280', textAlign: 'center', marginTop: 6 },
    fotoBtn: { borderWidth: 2, borderColor: '#D1D5DB', borderStyle: 'dashed', borderRadius: 12, padding: 24, alignItems: 'center', backgroundColor: '#fff' },
    fotoBtnEmoji: { fontSize: 32, marginBottom: 8 },
    fotoBtnTexto: { fontSize: 14, color: '#6B7280', fontWeight: '600' },
    btnEnviar: { backgroundColor: '#111827', borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 28 },
    btnEnviarDisabled: { opacity: 0.6 },
    btnEnviarTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
    aviso: { fontSize: 12, color: '#9CA3AF', textAlign: 'center', marginTop: 16, lineHeight: 18 },
    exitoContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#F9FAFB' },
    exitoEmoji: { fontSize: 64, marginBottom: 20 },
    exitoTitulo: { fontSize: 24, fontWeight: '700', color: '#111827', marginBottom: 12 },
    exitoSub: { fontSize: 15, color: '#6B7280', textAlign: 'center', lineHeight: 22 },
});