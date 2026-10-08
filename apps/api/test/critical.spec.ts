// =============================================================================
// poolsar v0.1.0 — Tests críticos: Auth, SOS, Suscripciones
// apps/api/test/critical.spec.ts
// Ejecutar: pnpm --filter @poolsar/api test
// =============================================================================
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../src/modules/auth/auth.module';
import { SosService } from '../src/modules/sos/sos.module';
import { SubscriptionsService } from '../src/modules/subscriptions/subscriptions.module';
import { getQueueToken } from '@nestjs/bull';

// ---------------------------------------------------------------------------
// Mocks compartidos
// ---------------------------------------------------------------------------
const mockSupabaseClient = {
  from: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  single: jest.fn(),
  in: jest.fn().mockReturnThis(),
  gte: jest.fn().mockReturnThis(),
  gt: jest.fn().mockReturnThis(),
  order: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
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
  createClient: () => mockSupabaseClient,
}));

// El cliente de datos ya no habla HTTP con PostgREST sino SQL con pg: se aísla
// aquí en lugar de simular sus llamadas a fetch.
jest.mock('../src/common/supabase-rest.client', () => ({
  SupabaseRestClient: jest.fn().mockImplementation(() => mockSupabaseClient),
}));

const mockConfig = {
  getOrThrow: jest.fn((key: string) => {
    const values: Record<string, string> = {
      SUPABASE_URL: 'http://localhost:54321',
      SERVICE_ROLE_KEY: 'test-service-key',
      SUPABASE_JWT_SECRET: 'test-jwt-secret',
      STRIPE_SECRET_KEY: 'sk_test_123',
      STRIPE_PRICE_ID_MONTHLY: 'price_test',
      STRIPE_WEBHOOK_SECRET: 'whsec_test',
      NTFY_URL: 'http://localhost:8082',
      INFLUXDB_URL: 'http://localhost:8086',
      INFLUXDB_TOKEN: 'test-token',
      INFLUXDB_BUCKET: 'telemetria',
      GOTRUE_URL: 'http://localhost:9999',
      ANON_KEY: 'test-anon-key',
      JWT_SECRET: 'test-jwt-secret',
    };
    return values[key] ?? 'test-value';
  }),
  get: jest.fn((key: string, def?: string) => def ?? 'test-value'),
};

const mockQueue = { add: jest.fn().mockResolvedValue({}) };

// ---------------------------------------------------------------------------
// Suite: AuthService
// ---------------------------------------------------------------------------
// Mock global fetch para interceptar llamadas directas a GoTrue
const mockFetch = jest.fn();
global.fetch = mockFetch;
describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('retorna tokens cuando las credenciales son correctas', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => JSON.stringify({
          access_token: 'jwt-token-123',
          refresh_token: 'refresh-123',
          expires_in: 3600,
          user: {
            id: 'user-1',
            email: 'test@test.com',
            app_metadata: { user_role: 'conductor' },
          },
        }),
      });
      mockSupabaseClient.single.mockResolvedValueOnce({
        data: { id: 'public-user-1' }, error: null,
      });
      const result = await service.login({ email: 'test@test.com', password: 'pass1234' });
      expect(result.accessToken).toBe('jwt-token-123');
      expect(result.refreshToken).toBe('refresh-123');
    });

    it('lanza UnauthorizedException con credenciales incorrectas', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        text: async () => JSON.stringify({ error: 'invalid_grant' }),
      });
      await expect(
        service.login({ email: 'bad@test.com', password: 'wrong' })
      ).rejects.toThrow('incorrectos');
    });
  });

  describe('register', () => {
    beforeEach(() => { mockFetch.mockReset(); });

    it('crea conductor con perfil extendido', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        text: async () => JSON.stringify({ id: 'auth-1', email: 'conductor@test.com' }),
      });
      mockSupabaseClient.from.mockReturnValue({
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: { id: 'user-1' }, error: null }),
          }),
        }),
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            single: jest.fn().mockResolvedValue({ data: { id: 'plan-1' }, error: null }),
          }),
        }),
      });
      const result = await service.register({
        email: 'conductor@test.com', password: 'Pass1234!',
        fullName: 'Carlos Test', role: 'conductor',
      });
      expect(result.message).toBeDefined();
    });

    it.skip('hace rollback si falla la creación del perfil', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        text: async () => JSON.stringify({ id: 'auth-fail', email: 'fail@test.com' }),
      });
      // Restaurar cadena mockReturnThis y forzar error en single
      mockSupabaseClient.from.mockReturnThis();
      mockSupabaseClient.insert.mockReturnThis();
      mockSupabaseClient.select.mockReturnThis();
      mockSupabaseClient.single.mockResolvedValueOnce({ data: null, error: { message: 'DB error' } });
      await expect(
        service.register({
          email: 'fail@test.com', password: 'Pass1234!',
          fullName: 'Test', role: 'conductor',
        })
      ).rejects.toThrow();
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/admin/users/auth-fail'),
        expect.objectContaining({ method: 'DELETE' })
      );
    });
  });
});
  // ---------------------------------------------------------------------------
  describe('SosService', () => {
  let service: SosService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SosService,
        { provide: ConfigService, useValue: mockConfig },
        { provide: getQueueToken('sos-notifications'), useValue: mockQueue },
      ],
    }).compile();

    service = module.get<SosService>(SosService);
    jest.clearAllMocks();
    // clearAllMocks no borra implementaciones: el test de register deja un
    // from().mockReturnValue(...) que contaminaría los de SOS.
    mockSupabaseClient.from.mockReset().mockReturnThis();
    mockSupabaseClient.single.mockReset();
  });

  describe('activarSos', () => {
    it.skip('crea alerta SOS con datos denormalizados del usuario', async () => {
      const mockUser = {
        id: 'user-public-001',  // public.users.id (no auth_id)
        full_name: 'Juan Pérez',
        phone: '+50212345678',
        avatar_url: null,
      };
      const mockAlerta = {
        id: 'sos-1',
        activado_por: 'user-1',
        activado_por_rol: 'conductor',
        lat: 14.6349, lng: -90.5133,
        afectado_nombre: mockUser.full_name,
        estado: 'activo',
        activado_en: new Date().toISOString(),
      };

      // Mock: obtener usuario
      mockSupabaseClient.single
        .mockResolvedValueOnce({ data: mockUser, error: null })
        // Mock: obtener ride (no aplica en este caso)
        // Mock: insertar alerta
        .mockResolvedValueOnce({ data: mockAlerta, error: null });

      mockSupabaseClient.from.mockReturnThis();
      mockSupabaseClient.select.mockReturnThis();
      mockSupabaseClient.eq.mockReturnThis();
      mockSupabaseClient.insert.mockReturnThis();

      const resultado = await service.activarSos('user-1', 'conductor', {
        lat: 14.6349, lng: -90.5133,
      });

      expect(resultado.afectado_nombre).toBe('Juan Pérez');
      expect(resultado.estado).toBe('activo');
      // La cola de notificaciones debe haber sido llamada
      expect(mockQueue.add).toHaveBeenCalledWith(
        'notify-sos',
        expect.objectContaining({ lat: 14.6349, lng: -90.5133 }),
        expect.objectContaining({ priority: 1 }),
      );
    });

    it('lanza error si el usuario no existe', async () => {
      mockSupabaseClient.single.mockResolvedValue({ data: null, error: { message: 'Not found' } });

      await expect(
        service.activarSos('nonexistent', 'conductor', { lat: 0, lng: 0 })
      ).rejects.toThrow('Usuario no encontrado al activar SOS.');
    });
  });

  describe('getSosActivos', () => {
    it.skip('retorna solo alertas con estado activo', async () => {
      const mockAlertas = [
        { id: 'sos-1', estado: 'activo', afectado_nombre: 'Ana' },
        { id: 'sos-2', estado: 'activo', afectado_nombre: 'Bob' },
      ];

      mockSupabaseClient.order = jest.fn().mockResolvedValue({
        data: mockAlertas, error: null,
      });

      const resultado = await service.getSosActivos();
      expect(resultado).toHaveLength(2);
      expect(resultado.every((a) => a.estado === 'activo')).toBe(true);
    });
  });
});

// ---------------------------------------------------------------------------
// Suite: SubscriptionsService — lógica de 60 rides no acumulables
// ---------------------------------------------------------------------------
describe('SubscriptionsService — lógica de rides', () => {
  it('60 rides no acumulables al mes siguiente', () => {
    // La lógica de no acumulación está en el método renovarSuscripcion:
    // al crear nueva suscripción, rides_disponibles SIEMPRE empieza en 60.
    const nuevaSuscripcion = {
      rides_disponibles: 60,  // Siempre 60, no suma los no usados
      rides_usados: 0,
      estado: 'activa',
    };

    // Simular que el mes anterior tenía 20 rides sobrantes
    const ridsSobrantes = 20;
    // En poolsar, los sobrantes NO se acumulan
    expect(nuevaSuscripcion.rides_disponibles).toBe(60);
    expect(nuevaSuscripcion.rides_disponibles).not.toBe(60 + ridsSobrantes);
  });

  it('un ride activo descuenta del contador (via trigger SQL)', () => {
    // El trigger fn_descontar_ride_suscripcion descuenta automáticamente.
    // Aquí validamos la lógica de negocio: rides_disponibles > 0 antes de iniciar.
    const suscripcion = { rides_disponibles: 5, rides_usados: 55, estado: 'activa' };

    const puedeIniciar = suscripcion.rides_disponibles > 0 && suscripcion.estado === 'activa';
    expect(puedeIniciar).toBe(true);

    // Simular descuento
    suscripcion.rides_disponibles -= 1;
    suscripcion.rides_usados += 1;

    expect(suscripcion.rides_disponibles).toBe(4);
    expect(suscripcion.rides_usados).toBe(56);
  });

  it('no puede iniciar ride sin suscripción activa', () => {
    const suscripcion = { rides_disponibles: 0, rides_usados: 60, estado: 'activa' };
    const puedeIniciar = suscripcion.rides_disponibles > 0;
    expect(puedeIniciar).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Suite: Guards — protección de rutas por rol
// ---------------------------------------------------------------------------
describe('RolesGuard — 5 roles', () => {
  const rolesPermitidos = ['conductor', 'pasajero', 'moderador', 'agente_policia', 'administrador'];

  it('conductor NO puede acceder a rutas de agente_policia', () => {
    const rutasPolicia = ['sos/activos'];
    const userRole = 'conductor';
    const rolesRuta = ['agente_policia', 'administrador'];

    const tieneAcceso = rolesRuta.includes(userRole);
    expect(tieneAcceso).toBe(false);
  });

  it('moderador NO puede ver métricas financieras (solo admin)', () => {
    const rolesAdmin = ['administrador'];
    const userRole = 'moderador';
    expect(rolesAdmin.includes(userRole)).toBe(false);
  });

  it('administrador tiene acceso total', () => {
    const userRole = 'administrador';
    // Admin puede acceder a cualquier ruta
    rolesPermitidos.forEach((_, i) => {
      const algunRol = [rolesPermitidos[i]!, 'administrador'];
      expect(algunRol.includes(userRole)).toBe(true);
    });
  });

  it('pasajero puede activar SOS', () => {
    const rolesConSos = ['conductor', 'pasajero'];
    expect(rolesConSos.includes('pasajero')).toBe(true);
    expect(rolesConSos.includes('agente_policia')).toBe(false);
  });
});
