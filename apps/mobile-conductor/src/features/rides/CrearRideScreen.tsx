// @ts-nocheck
// =============================================================================
// poolsar v0.2.2 — App Conductor: Pantalla Crear Ride
// Cambios respecto a v0.1:
//   - DateTimePicker nativo para hora de salida (antes era TextInput libre)
//   - Geocodificación con Nominatim/OpenStreetMap para el destino
//     (antes pedía latitud/longitud manualmente)
//   - Sugerencias de destino al escribir
// =============================================================================
import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Switch, FlatList, Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Location              from 'expo-location';
import { router }                 from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ridesService, vehiclesService } from '../../services/api.service';
import type { Vehiculo }          from '@poolsar/types';

// ---------------------------------------------------------------------------
// Nominatim — geocodificación gratuita con OpenStreetMap
// Rate limit: 1 req/s — usamos debounce de 500ms
// ---------------------------------------------------------------------------
interface NominatimResult {
  display_name: string;
  lat:          string;
  lon:          string;
}

async function buscarLugar(texto: string): Promise<NominatimResult[]> {
  if (texto.length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(texto)}&format=json&countrycodes=pa&limit=5&addressdetails=1`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'poolsar-app/0.2.2 (conductor)' },
  });
  return res.json();
}

export default function CrearRideScreen() {
  const queryClient = useQueryClient();

  const [origenNombre,    setOrigenNombre]    = useState('');
  const [origenDir,       setOrigenDir]       = useState('');
  const [origenCoords,    setOrigenCoords]    = useState<{ lat: number; lng: number } | null>(null);

  const [destinoTexto,    setDestinoTexto]    = useState('');
  const [destinoNombre,   setDestinoNombre]   = useState('');
  const [destinoDir,      setDestinoDir]      = useState('');
  const [destinoCoords,   setDestinoCoords]   = useState<{ lat: number; lng: number } | null>(null);
  const [sugerencias,     setSugerencias]     = useState<NominatimResult[]>([]);
  const [buscandoDestino, setBuscandoDestino] = useState(false);
  const debounceRef                           = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [vehiculoId,      setVehiculoId]      = useState('');
  const [asientos,        setAsientos]        = useState('3');
  const [horaSalida,      setHoraSalida]      = useState<Date>(() => {
    const d = new Date();
    d.setHours(d.getHours() + 1, 0, 0, 0);
    return d;
  });
  const [showPicker,      setShowPicker]      = useState(false);
  const [precio,          setPrecio]          = useState('');
  const [notas,           setNotas]           = useState('');
  const [permiteEquipaje, setPermiteEquipaje] = useState(false);
  const [soloMujeres,     setSoloMujeres]     = useState(false);

  const { data: vehiculos } = useQuery<Vehiculo[]>({
    queryKey: ['vehicles'],
    queryFn:  () => vehiclesService.getVehiculos() as Promise<Vehiculo[]>,
  });

  const vehiculosActivos = (vehiculos ?? []).filter((v) => v.activo && v.verificado);

  // Usar ubicación actual como origen
  const usarUbicacionActual = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Se necesita acceso a la ubicación.');
      return;
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    setOrigenCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    setOrigenNombre('Mi ubicación actual');
    setOrigenDir(`${loc.coords.latitude.toFixed(5)}, ${loc.coords.longitude.toFixed(5)}`);
  }, []);

  // Búsqueda de destino con Nominatim (debounce 500ms)
  const onDestinoChange = (texto: string) => {
    setDestinoTexto(texto);
    setDestinoCoords(null);
    setSugerencias([]);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (texto.length < 3) return;

    debounceRef.current = setTimeout(async () => {
      setBuscandoDestino(true);
      try {
        const resultados = await buscarLugar(texto);
        setSugerencias(resultados);
      } catch {
        // Sin internet — ignorar
      } finally {
        setBuscandoDestino(false);
      }
    }, 500);
  };

  const seleccionarDestino = (lugar: NominatimResult) => {
    setDestinoTexto(lugar.display_name.split(',')[0]!);
    setDestinoNombre(lugar.display_name.split(',')[0]!);
    setDestinoDir(lugar.display_name);
    setDestinoCoords({ lat: parseFloat(lugar.lat), lng: parseFloat(lugar.lon) });
    setSugerencias([]);
  };

  const { mutate: crear, isPending } = useMutation({
    mutationFn: () => ridesService.crear({
      vehiculoId,
      origenNombre,
      origenDireccion:     origenDir,
      origenLat:           origenCoords!.lat,
      origenLng:           origenCoords!.lng,
      destinoNombre,
      destinoDireccion:    destinoDir,
      destinoLat:          destinoCoords?.lat ?? 0,
      destinoLng:          destinoCoords?.lng ?? 0,
      asientosDisponibles: parseInt(asientos, 10),
      horaSalida:          horaSalida.toISOString(),
      precioSugerido:      precio ? parseFloat(precio) : undefined,
      notas:               notas || undefined,
      permiteEquipaje,
      soloMujeres,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rides', 'mis-rides'] });
      Alert.alert('¡Ride publicado!', 'Los pasajeros ya pueden ver tu ride.', [
        { text: 'Ver mis rides', onPress: () => router.replace('/(tabs)/rides') },
      ]);
    },
    onError: (err: Error) => Alert.alert('Error', err.message),
  });

  const validar = () => {
    if (!vehiculoId)    return Alert.alert('Error', 'Selecciona un vehículo.');
    if (!origenCoords)  return Alert.alert('Error', 'Establece el punto de origen.');
    if (!destinoNombre) return Alert.alert('Error', 'Indica el destino.');
    if (!destinoCoords) return Alert.alert('Error', 'Selecciona un destino de la lista de sugerencias.');
    if (horaSalida < new Date()) return Alert.alert('Error', 'La hora de salida debe ser en el futuro.');
    if (parseInt(asientos, 10) < 1) return Alert.alert('Error', 'Mínimo 1 asiento.');
    crear();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      
      {/* Vehículo */}
      <Text style={styles.sectionTitle}>Vehículo</Text>
      {vehiculosActivos.length === 0 ? (
        <View style={styles.alertBox}>
          <Text style={styles.alertText}>No tienes vehículos verificados activos.</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/perfil')}>
            <Text style={styles.alertLink}>Registrar vehículo →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.vehiculosList}>
          {vehiculosActivos.map((v) => (
            <TouchableOpacity
              key={v.id}
              style={[styles.vehiculoCard, vehiculoId === v.id && styles.vehiculoCardSelected]}
              onPress={() => setVehiculoId(v.id)}
            >
              <Text style={styles.vehiculoPlaca}>{v.placa}</Text>
              <Text style={styles.vehiculoDesc}>{v.marca} {v.modelo}</Text>
              <Text style={styles.vehiculoColor}>{v.color} · {v.capacidadPasajeros} asientos</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Origen */}
      <Text style={styles.sectionTitle}>Origen</Text>
      <TouchableOpacity style={styles.btnUbicacion} onPress={usarUbicacionActual}>
        <Text style={styles.btnUbicacionText}>📍 Usar mi ubicación actual</Text>
      </TouchableOpacity>
      <TextInput style={styles.input} placeholder="Nombre del punto de origen"
        placeholderTextColor="#9CA3AF" value={origenNombre} onChangeText={setOrigenNombre} />
      {origenCoords && (
        <Text style={styles.coordsText}>✓ {origenCoords.lat.toFixed(5)}, {origenCoords.lng.toFixed(5)}</Text>
      )}

      {/* Destino con Nominatim */}
      <Text style={styles.sectionTitle}>Destino</Text>
      <View style={{ position: 'relative', zIndex: 10 }}>
        <View style={styles.searchRow}>
          <TextInput
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
            placeholder="Buscar destino (ej: Albrook, El Dorado...)"
            placeholderTextColor="#9CA3AF"
            value={destinoTexto}
            onChangeText={onDestinoChange}
            autoCorrect={false}
          />
          {buscandoDestino && (
            <ActivityIndicator size="small" color="#6B7280" style={{ marginLeft: 8 }} />
          )}
        </View>

        {sugerencias.length > 0 && (
          <View style={styles.sugerenciasContainer}>
            {sugerencias.map((s, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.sugerencia, i < sugerencias.length - 1 && styles.sugerenciaBorder]}
                onPress={() => seleccionarDestino(s)}
              >
                <Text style={styles.sugerenciaNombre} numberOfLines={1}>
                  {s.display_name.split(',')[0]}
                </Text>
                <Text style={styles.sugerenciaDireccion} numberOfLines={1}>
                  {s.display_name.split(',').slice(1, 3).join(',')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {destinoCoords && (
          <Text style={styles.coordsText}>✓ Destino: {destinoNombre}</Text>
        )}
      </View>

      {/* Detalles del viaje */}
      <Text style={styles.sectionTitle}>Detalles del viaje</Text>
      <View style={styles.row}>
        <View style={styles.inputWrap}>
          <Text style={styles.inputLabel}>Asientos disponibles</Text>
          <TextInput style={styles.input} keyboardType="number-pad"
            value={asientos} onChangeText={setAsientos} />
        </View>
        <View style={styles.inputWrap}>
          <Text style={styles.inputLabel}>Precio sugerido ($)</Text>
          <TextInput style={styles.input} keyboardType="decimal-pad"
            placeholder="0 = gratis" placeholderTextColor="#9CA3AF"
            value={precio} onChangeText={setPrecio} />
        </View>
      </View>

      <Text style={styles.inputLabel}>Hora de salida</Text>
      <TouchableOpacity style={styles.dateButton} onPress={() => {
        if (Platform.OS === 'android') {
          DateTimePickerAndroid.open({
            value: horaSalida,
            mode: 'date',
            minimumDate: new Date(),
            onChange: (_, date) => {
              if (!date) return;
              // Después de seleccionar fecha, abrir selector de hora
              DateTimePickerAndroid.open({
                value: date,
                mode: 'time',
                is24Hour: true,
                onChange: (_, time) => {
                  if (time) setHoraSalida(time);
                },
              });
            },
          });
        } else {
          setShowPicker(true);
        }
      }}>
        <Text style={styles.dateButtonText}>
          🕐 {horaSalida.toLocaleString('es', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
          })}
        </Text>
        <Text style={styles.dateButtonEdit}>Cambiar</Text>
      </TouchableOpacity>

      {showPicker && Platform.OS === 'ios' && (
        <DateTimePicker
          value={horaSalida}
          mode="datetime"
          display="inline"
          minimumDate={new Date()}
          onChange={(_, date) => {
            setShowPicker(false);
            if (date) setHoraSalida(date);
          }}
        />
      )}

      <TextInput
        style={[styles.input, styles.inputMultiline]}
        placeholder="Notas para los pasajeros (opcional)"
        placeholderTextColor="#9CA3AF"
        value={notas} onChangeText={setNotas}
        multiline numberOfLines={3}
      />

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Permite equipaje</Text>
        <Switch value={permiteEquipaje} onValueChange={setPermiteEquipaje} trackColor={{ true: '#111827' }} />
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Solo mujeres</Text>
        <Switch value={soloMujeres} onValueChange={setSoloMujeres} trackColor={{ true: '#111827' }} />
      </View>

      <TouchableOpacity
        style={[styles.btnPublicar, (isPending || vehiculosActivos.length === 0) && styles.btnDisabled]}
        onPress={validar}
        disabled={isPending || vehiculosActivos.length === 0}
      >
        {isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.btnPublicarText}>Publicar ride</Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:            { flex: 1, backgroundColor: '#F9FAFB' },
  content:              { padding: 20, paddingBottom: 60 },
  sectionTitle:         { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 20, marginBottom: 10 },
  vehiculosList:        { marginBottom: 8 },
  vehiculoCard:         { borderWidth: 2, borderColor: '#E5E7EB', borderRadius: 12, padding: 14, marginRight: 12, minWidth: 140, backgroundColor: '#fff' },
  vehiculoCardSelected: { borderColor: '#111827', backgroundColor: '#F0F0F0' },
  vehiculoPlaca:        { fontFamily: 'monospace', fontSize: 18, fontWeight: 'bold', color: '#111827' },
  vehiculoDesc:         { fontSize: 13, color: '#374151', marginTop: 2 },
  vehiculoColor:        { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  alertBox:             { backgroundColor: '#FEF2F2', borderRadius: 10, padding: 14, marginBottom: 8 },
  alertText:            { color: '#991B1B', fontSize: 14 },
  alertLink:            { color: '#2563EB', fontSize: 14, marginTop: 6, fontWeight: '600' },
  btnUbicacion:         { backgroundColor: '#EFF6FF', borderRadius: 8, padding: 12, alignItems: 'center', marginBottom: 10 },
  btnUbicacionText:     { color: '#1D4ED8', fontSize: 14, fontWeight: '500' },
  coordsText:           { fontSize: 12, color: '#059669', marginBottom: 6, marginTop: -4 },
  input:                { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, padding: 12, fontSize: 15, color: '#111827', backgroundColor: '#fff', marginBottom: 10 },
  inputMultiline:       { minHeight: 80, textAlignVertical: 'top' },
  inputWrap:            { flex: 1 },
  row:                  { flexDirection: 'row', gap: 10 },
  inputLabel:           { fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 4 },
  searchRow:            { flexDirection: 'row', alignItems: 'center', marginBottom: 0 },
  sugerenciasContainer: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, marginTop: 2, marginBottom: 8, overflow: 'hidden' },
  sugerencia:           { padding: 12 },
  sugerenciaBorder:     { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  sugerenciaNombre:     { fontSize: 14, fontWeight: '600', color: '#111827' },
  sugerenciaDireccion:  { fontSize: 12, color: '#6B7280', marginTop: 2 },
  dateButton:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, padding: 14, backgroundColor: '#fff', marginBottom: 10 },
  dateButtonText:       { fontSize: 15, color: '#111827' },
  dateButtonEdit:       { fontSize: 13, color: '#6366F1', fontWeight: '600' },
  switchRow:            { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  switchLabel:          { fontSize: 15, color: '#374151' },
  btnPublicar:          { backgroundColor: '#111827', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 24 },
  btnPublicarText:      { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnDisabled:          { opacity: 0.5 },
});