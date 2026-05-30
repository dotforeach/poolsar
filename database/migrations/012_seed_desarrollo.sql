-- =============================================================================
-- poolsar v0.1.0
-- Seeds: Datos de desarrollo para pruebas locales
-- NO ejecutar en producción
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Nota: En Supabase self-hosted, los usuarios se crean primero en auth.users.
-- Este seed asume que los auth_ids ya existen.
-- Para desarrollo local, usar los UUIDs fijos a continuación.
-- ---------------------------------------------------------------------------

-- UUIDs fijos para desarrollo
-- auth_id_conductor_1   = 'aaaaaaaa-0001-0001-0001-000000000001'
-- auth_id_pasajero_1    = 'bbbbbbbb-0002-0002-0002-000000000002'
-- auth_id_moderador_1   = 'cccccccc-0003-0003-0003-000000000003'
-- auth_id_agente_1      = 'dddddddd-0004-0004-0004-000000000004'
-- auth_id_admin_1       = 'eeeeeeee-0005-0005-0005-000000000005'

-- ---------------------------------------------------------------------------
-- Usuarios base
-- ---------------------------------------------------------------------------
INSERT INTO public.users (id, auth_id, role, account_status, email, phone, phone_verified, full_name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0001-0001-0001-000000000001', 'conductor',       'activo', 'conductor1@poolsar.dev',  '+50222220001', TRUE, 'Carlos Méndez López'),
  ('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0002-0002-0002-000000000002', 'pasajero',        'activo', 'pasajero1@poolsar.dev',   '+50222220002', TRUE, 'Ana García Ruiz'),
  ('33333333-3333-3333-3333-333333333333', 'cccccccc-0003-0003-0003-000000000003', 'moderador',       'activo', 'moderador1@poolsar.dev',  '+50222220003', TRUE, 'Diego Torres Vega'),
  ('44444444-4444-4444-4444-444444444444', 'dddddddd-0004-0004-0004-000000000004', 'agente_policia',  'activo', 'agente1@poolsar.dev',     '+50222220004', TRUE, 'Inspector Roberto Flores'),
  ('55555555-5555-5555-5555-555555555555', 'eeeeeeee-0005-0005-0005-000000000005', 'administrador',   'activo', 'admin1@poolsar.dev',      '+50222220005', TRUE, 'Admin Sistema Poolsar');

-- ---------------------------------------------------------------------------
-- Perfil conductor
-- ---------------------------------------------------------------------------
INSERT INTO public.conductores (id, user_id, licencia_numero, licencia_tipo, licencia_vence, licencia_verificada, antecedentes_verificados, driving_score) VALUES
  ('c1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'L-0012345', 'B', '2027-12-31', 'aprobado', TRUE, 95.50);

-- ---------------------------------------------------------------------------
-- Perfil pasajero
-- ---------------------------------------------------------------------------
INSERT INTO public.pasajeros (id, user_id) VALUES
  ('22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222');

-- ---------------------------------------------------------------------------
-- Perfil moderador
-- ---------------------------------------------------------------------------
INSERT INTO public.moderadores (id, user_id, departamento) VALUES
  ('33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', 'Verificación y Cumplimiento');

-- ---------------------------------------------------------------------------
-- Perfil agente de policía
-- ---------------------------------------------------------------------------
INSERT INTO public.agentes_policia (id, user_id, badge_numero, unidad, turno) VALUES
  ('a4444444-4444-4444-4444-444444444444', '44444444-4444-4444-4444-444444444444', 'PNC-00123', 'Unidad de Patrullaje Norte', 'Mañana');

-- ---------------------------------------------------------------------------
-- Perfil administrador
-- ---------------------------------------------------------------------------
INSERT INTO public.administradores (id, user_id, nivel_acceso) VALUES
  ('ad555555-5555-5555-5555-555555555555', '55555555-5555-5555-5555-555555555555', 2);

-- ---------------------------------------------------------------------------
-- Vehículo del conductor
-- ---------------------------------------------------------------------------
INSERT INTO public.vehiculos (
  id, conductor_id, marca, modelo, anio, color, placa,
  capacidad_pasajeros, soat_vence, soat_estado,
  revision_tecnica_vence, revision_tecnica_estado, activo, verificado
) VALUES (
  'a1111111-1111-1111-1111-111111111111',
  'c1111111-1111-1111-1111-111111111111',
  'Toyota', 'Corolla', 2020, 'Gris Plata', 'P-123456',
  4, '2026-12-31', 'aprobado',
  '2026-06-30', 'aprobado', TRUE, TRUE
);

-- ---------------------------------------------------------------------------
-- Suscripción activa del conductor
-- ---------------------------------------------------------------------------
INSERT INTO public.suscripciones (
  id, conductor_id, periodo_inicio, periodo_fin,
  estado, rides_disponibles, rides_usados,
  metodo_pago, monto, pago_estado
) VALUES (
  'b1111111-1111-1111-1111-111111111111',
  'c1111111-1111-1111-1111-111111111111',
  DATE_TRUNC('month', CURRENT_DATE),
  (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month' - INTERVAL '1 day'),
  'activa', 60, 0,
  'stripe', 30.00, 'completado'
);

-- ---------------------------------------------------------------------------
-- Contacto de emergencia
-- ---------------------------------------------------------------------------
INSERT INTO public.contactos_emergencia (user_id, nombre, telefono, relacion, es_principal) VALUES
  ('11111111-1111-1111-1111-111111111111', 'María López', '+50222221001', 'Esposa', TRUE),
  ('22222222-2222-2222-2222-222222222222', 'Pedro García', '+50222221002', 'Padre',  TRUE);

-- ---------------------------------------------------------------------------
-- Ride de prueba (publicado, listo para solicitudes)
-- Ruta ficticia en Ciudad de Guatemala
-- ---------------------------------------------------------------------------
INSERT INTO public.rides (
  id, conductor_id, vehiculo_id, suscripcion_id,
  origen_nombre, origen_direccion, origen_geom, origen_lat, origen_lng,
  destino_nombre, destino_direccion, destino_geom, destino_lat, destino_lng,
  asientos_disponibles, hora_salida, estado, pin_verificacion
) VALUES (
  'd1111111-1111-1111-1111-111111111111',
  'c1111111-1111-1111-1111-111111111111',
  'a1111111-1111-1111-1111-111111111111',
  'b1111111-1111-1111-1111-111111111111',
  'Zona 10, Ciudad de Guatemala',
  '6a Avenida, Zona 10, Guatemala',
  ST_SetSRID(ST_MakePoint(-90.5133, 14.5995), 4326)::GEOGRAPHY,
  14.5995, -90.5133,
  'Zona 4, Ciudad de Guatemala',
  '4a Calle, Zona 4, Guatemala',
  ST_SetSRID(ST_MakePoint(-90.5178, 14.6349), 4326)::GEOGRAPHY,
  14.6349, -90.5178,
  3,
  NOW() + INTERVAL '2 hours',
  'publicado',
  '4827'
);
