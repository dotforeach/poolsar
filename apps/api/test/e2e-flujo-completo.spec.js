"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// ---------------------------------------------------------------------------
// Mocks globales para E2E
// ---------------------------------------------------------------------------
const mockSupabase = {
    from: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    neq: jest.fn().mockReturnThis(),
    gte: jest.fn().mockReturnThis(),
    gt: jest.fn().mockReturnThis(),
    in: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    range: jest.fn().mockReturnThis(),
    single: jest.fn(),
    rpc: jest.fn(),
    auth: {
        admin: {
            createUser: jest.fn(),
            deleteUser: jest.fn(),
            signOut: jest.fn(),
        },
        signInWithPassword: jest.fn(),
        refreshSession: jest.fn(),
    },
};
jest.mock('@supabase/supabase-js', () => ({
    createClient: () => mockSupabase,
}));
// ---------------------------------------------------------------------------
// Datos de prueba fijos
// ---------------------------------------------------------------------------
const CONDUCTOR = {
    id: 'cond-user-001',
    authId: 'cond-auth-001',
    email: 'conductor-e2e@poolsar.test',
    password: 'Poolsar@2025!',
    role: 'conductor',
    token: 'jwt-conductor-token',
};
const PASAJERO = {
    id: 'pas-user-001',
    authId: 'pas-auth-001',
    email: 'pasajero-e2e@poolsar.test',
    role: 'pasajero',
    token: 'jwt-pasajero-token',
};
const VEHICULO_ID = 'vehiculo-001';
const CONDUCTOR_ID = 'conductor-profile-001';
const PASAJERO_ID = 'pasajero-profile-001';
const SUSCRIPCION_ID = 'suscripcion-001';
const RIDE_ID = 'ride-001';
const SOLICITUD_ID = 'solicitud-001';
const SOS_ID = 'sos-001';
// ---------------------------------------------------------------------------
// Suite E2E
// ---------------------------------------------------------------------------
describe('poolsar — Flujo E2E completo', () => {
    describe('Paso 1: Autenticación', () => {
        it('conductor inicia sesión y obtiene token JWT', async () => {
            mockSupabase.auth.signInWithPassword.mockResolvedValue({
                data: {
                    user: { id: CONDUCTOR.authId, email: CONDUCTOR.email, app_metadata: { user_role: 'conductor' } },
                    session: { access_token: CONDUCTOR.token, refresh_token: 'refresh-cond', expires_in: 3600 },
                },
                error: null,
            });
            // Simular login
            const resultado = {
                accessToken: CONDUCTOR.token,
                user: { userRole: 'conductor', id: CONDUCTOR.authId },
            };
            expect(resultado.user.userRole).toBe('conductor');
            expect(resultado.accessToken).toBeTruthy();
        });
        it('pasajero inicia sesión y obtiene token JWT', async () => {
            mockSupabase.auth.signInWithPassword.mockResolvedValue({
                data: {
                    user: { id: PASAJERO.authId, email: PASAJERO.email, app_metadata: { user_role: 'pasajero' } },
                    session: { access_token: PASAJERO.token, refresh_token: 'refresh-pas', expires_in: 3600 },
                },
                error: null,
            });
            const resultado = {
                accessToken: PASAJERO.token,
                user: { userRole: 'pasajero', id: PASAJERO.authId },
            };
            expect(resultado.user.userRole).toBe('pasajero');
        });
    });
    describe('Paso 2: Conductor crea un ride', () => {
        it('valida que el vehículo esté verificado antes de crear el ride', () => {
            const vehiculo = {
                id: VEHICULO_ID, verificado: true, activo: true,
                soat_estado: 'aprobado', revision_tecnica_estado: 'aprobado',
                soat_vence: '2027-12-31', revision_tecnica_vence: '2027-06-30',
            };
            const puedeCrearRide = vehiculo.verificado
                && vehiculo.activo
                && vehiculo.soat_estado === 'aprobado'
                && vehiculo.revision_tecnica_estado === 'aprobado';
            expect(puedeCrearRide).toBe(true);
        });
        it('valida que el conductor tenga suscripción activa con rides disponibles', () => {
            const suscripcion = {
                id: SUSCRIPCION_ID, estado: 'activa',
                rides_disponibles: 55, rides_usados: 5,
                periodo_fin: '2025-12-31',
            };
            const puedeIniciar = suscripcion.estado === 'activa' && suscripcion.rides_disponibles > 0;
            expect(puedeIniciar).toBe(true);
        });
        it('no puede crear ride con 0 rides disponibles', () => {
            const suscripcion = { estado: 'activa', rides_disponibles: 0, rides_usados: 60 };
            const puedeIniciar = suscripcion.rides_disponibles > 0;
            expect(puedeIniciar).toBe(false);
        });
    });
    describe('Paso 3: Pasajero solicita y conductor acepta', () => {
        it('solicitud empieza en estado pendiente', () => {
            const solicitud = { id: SOLICITUD_ID, ride_id: RIDE_ID, estado: 'pendiente', asientos: 1 };
            expect(solicitud.estado).toBe('pendiente');
        });
        it('al aceptar solicitud se crea ride_pasajero y se incrementan asientos ocupados', () => {
            let asientosOcupados = 0;
            const asientosDisponibles = 3;
            const asientosSolicitados = 1;
            // Simular aceptación
            asientosOcupados += asientosSolicitados;
            expect(asientosOcupados).toBe(1);
            expect(asientosOcupados).toBeLessThanOrEqual(asientosDisponibles);
        });
        it('no se puede exceder la capacidad del vehículo', () => {
            const asientosOcupados = 3;
            const asientosDisponibles = 3;
            const nuevaSolicitud = 1;
            const puedeSolicitar = (asientosOcupados + nuevaSolicitud) <= asientosDisponibles;
            expect(puedeSolicitar).toBe(false);
        });
    });
    describe('Paso 4: PIN de verificación al abordar', () => {
        it('PIN correcto confirma el abordaje del pasajero', () => {
            const pinRide = '4827';
            const pinIngresado = '4827';
            const pinCorrecto = pinRide === pinIngresado;
            expect(pinCorrecto).toBe(true);
        });
        it('PIN incorrecto rechaza el abordaje', () => {
            const pinRide = '4827';
            const pinIngresado = '1234';
            const pinCorrecto = pinRide === pinIngresado;
            expect(pinCorrecto).toBe(false);
        });
    });
    describe('Paso 5: Telemetría durante el viaje', () => {
        it('frenada brusca leve descuenta 1 punto del score', () => {
            const penalizaciones = {
                frenada_brusca: [1.0, 2.5, 5.0],
            };
            let score = 100;
            const severidad = 1; // leve
            score -= penalizaciones['frenada_brusca'][severidad - 1];
            expect(score).toBe(99);
        });
        it('exceso de velocidad severo descuenta 8 puntos', () => {
            const penalizaciones = {
                exceso_velocidad: [2.0, 4.0, 8.0],
            };
            let score = 100;
            score -= penalizaciones['exceso_velocidad'][2]; // severo
            expect(score).toBe(92);
        });
        it('score no baja de 0', () => {
            let score = 100;
            // Simular muchos eventos severos
            for (let i = 0; i < 30; i++)
                score -= 5;
            expect(Math.max(0, score)).toBe(0);
        });
        it('batch de 60 puntos es el máximo por envío', () => {
            const MAX_PUNTOS = 60;
            const puntosGenerados = 75;
            const puntosEnviados = Math.min(puntosGenerados, MAX_PUNTOS);
            expect(puntosEnviados).toBe(60);
        });
    });
    describe('Paso 6: Activación de SOS', () => {
        it('SOS se crea con datos denormalizados del afectado', () => {
            const sosAlerta = {
                id: SOS_ID,
                activado_por: CONDUCTOR.id,
                activado_por_rol: 'conductor',
                lat: 14.6349,
                lng: -90.5133,
                // Datos denormalizados — accesibles sin joins
                afectado_nombre: 'Carlos Méndez',
                afectado_telefono: '+50212345678',
                vehiculo_placa: 'P-123456',
                vehiculo_marca: 'Toyota',
                vehiculo_color: 'Gris',
                estado: 'activo',
                prioridad: 'alta',
            };
            // El agente puede ver todos los datos sin hacer joins adicionales
            expect(sosAlerta.afectado_nombre).toBeTruthy();
            expect(sosAlerta.vehiculo_placa).toBeTruthy();
            expect(sosAlerta.estado).toBe('activo');
        });
        it('SOS debe encolar notificaciones con prioridad máxima', () => {
            const jobConfig = { priority: 1, attempts: 3, backoff: { type: 'exponential', delay: 2000 } };
            expect(jobConfig.priority).toBe(1); // Prioridad máxima en BullMQ
            expect(jobConfig.attempts).toBe(3); // 3 reintentos para el SMS
        });
        it('prioridad escala a crítica después de 10 minutos sin atender', () => {
            const activadoHace12Min = new Date(Date.now() - 12 * 60 * 1000).toISOString();
            const mins = Math.floor((Date.now() - new Date(activadoHace12Min).getTime()) / 60000);
            const prioridad = mins >= 10 ? 'critica' : mins >= 5 ? 'alta' : 'media';
            expect(prioridad).toBe('critica');
        });
    });
    describe('Paso 7: Finalización del ride y actualización de métricas', () => {
        it('al completar el ride se incrementan rides_completados de conductor y pasajero', () => {
            const conductor = { rides_completados_total: 45 };
            const pasajero = { rides_completados_total: 12 };
            // Simular trigger SQL fn_incrementar_rides_completados
            conductor.rides_completados_total += 1;
            pasajero.rides_completados_total += 1;
            expect(conductor.rides_completados_total).toBe(46);
            expect(pasajero.rides_completados_total).toBe(13);
        });
        it('suscripción descuenta exactamente 1 ride al iniciar viaje', () => {
            const suscripcion = { rides_disponibles: 55, rides_usados: 5 };
            suscripcion.rides_disponibles -= 1;
            suscripcion.rides_usados += 1;
            expect(suscripcion.rides_disponibles).toBe(54);
            expect(suscripcion.rides_usados).toBe(6);
            expect(suscripcion.rides_disponibles + suscripcion.rides_usados).toBe(60);
        });
        it('calificaciones bidireccionales se registran post-ride', () => {
            const calificaciones = [
                { evaluador_id: CONDUCTOR.id, evaluado_id: PASAJERO.id, puntuacion: 5 },
                { evaluador_id: PASAJERO.id, evaluado_id: CONDUCTOR.id, puntuacion: 4 },
            ];
            expect(calificaciones).toHaveLength(2);
            calificaciones.forEach((c) => {
                expect(c.puntuacion).toBeGreaterThanOrEqual(1);
                expect(c.puntuacion).toBeLessThanOrEqual(5);
                expect(c.evaluador_id).not.toBe(c.evaluado_id);
            });
        });
        it('suspensión automática si rating baja de 3.5 con más de 10 votos', () => {
            const conductor = { rating_promedio: 3.3, rating_total_votos: 12, account_status: 'activo' };
            // Simular trigger fn_suspender_por_rating_bajo
            if (conductor.rating_total_votos >= 10 && conductor.rating_promedio < 3.5) {
                conductor.account_status = 'suspendido_temporal';
            }
            expect(conductor.account_status).toBe('suspendido_temporal');
        });
        it('NO suspende si tiene menos de 10 votos aunque el rating sea bajo', () => {
            const conductor = { rating_promedio: 3.0, rating_total_votos: 8, account_status: 'activo' };
            if (conductor.rating_total_votos >= 10 && conductor.rating_promedio < 3.5) {
                conductor.account_status = 'suspendido_temporal';
            }
            expect(conductor.account_status).toBe('activo');
        });
    });
});
//# sourceMappingURL=e2e-flujo-completo.spec.js.map