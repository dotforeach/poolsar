// ============================================
// TIPOS COMPARTIDOS - Conductor y Pasajero
// ============================================

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatar?: string;
  role: 'conductor' | 'pasajero';
  rating: number;
  createdAt: string;
}

export interface Vehicle {
  id: string;
  placa: string;
  marca: string;
  modelo: string;
  color: string;
  fotoUrl?: string;
  soatUrl?: string;
  revisionTecnicaUrl?: string;
  estadoVerificacion: 'pendiente' | 'aprobada' | 'rechazada';
  conductorId: string;
}

export interface Ride {
  id: string;
  conductorId: string;
  conductorNombre: string;
  conductorRating: number;
  origen: string;
  destino: string;
  origenLat: number;
  origenLng: number;
  destinoLat: number;
  destinoLng: number;
  fechaHora: string;
  asientosDisponibles: number;
  precioPorAsiento: number;
  estado: 'disponible' | 'completo' | 'en_curso' | 'completado' | 'cancelado';
  pasajeros: RidePassenger[];
}

export interface RidePassenger {
  id: string;
  userId: string;
  userName: string;
  asientos: number;
  estado: 'pendiente' | 'aceptado' | 'rechazado' | 'cancelado';
  calificadoConductor?: boolean;
  calificadoPasajero?: boolean;
}

export interface ContactoEmergencia {
  id: string;
  nombre: string;
  telefono: string;
  email?: string;
}

export interface Plan {
  id: 'free' | 'basic' | 'pro';
  nombre: string;
  precio: number;
  ridesMensuales: number;
  beneficios: string[];
}

export interface MetodoPago {
  id: string;
  ultimosDigitos: string;
  marca: string;
  esDefault: boolean;
}

export interface Calificacion {
  id: string;
  rideId: string;
  calificadorId: string;
  calificadoId: string;
  puntuacion: number;
  comentario?: string;
  createdAt: string;
}

export type SosPriority = 'baja' | 'media' | 'alta' | 'critica';
export type SosStatus = 'activo' | 'atendido' | 'falsa_alarma' | 'cerrado';

export interface SosAlerta {
  id: string;
  activadoPor: string;
  activadoPorRol: string;
  rideId: string | null;
  lat: number;
  lng: number;
  direccionAproximada: string | null;
  prioridad: SosPriority;
  estado: SosStatus;
  afectadoNombre: string;
  afectadoTelefono: string | null;
  afectadoFotoUrl: string | null;
  vehiculoPlaca: string | null;
  vehiculoMarca: string | null;
  vehiculoModelo: string | null;
  vehiculoColor: string | null;
  atendidoPor: string | null;
  atendidoEn: string | null;
  notasAtencion: string | null;
  activadoEn: string;
  cerradoEn: string | null;
  contactoNotificado: boolean;
  smsEnviado: boolean;
}
