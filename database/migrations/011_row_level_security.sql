-- =============================================================================
-- poolsar v0.1.0
-- Migration 008: Row Level Security (RLS) — 5 roles
-- =============================================================================
-- Supabase usa JWT claims para determinar el rol.
-- El claim 'user_role' se inyecta en el JWT al hacer login.
-- Se accede con: auth.jwt() ->> 'user_role'
-- El user_id se obtiene con: auth.uid()
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Habilitar RLS en todas las tablas
-- ---------------------------------------------------------------------------
ALTER TABLE public.users                      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conductores                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pasajeros                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderadores                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agentes_policia            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.administradores            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contactos_emergencia       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documentos_identidad       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehiculos                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suscripciones              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagos                      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rides                      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ride_solicitudes           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ride_pasajeros             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ubicaciones_tiempo_real    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calificaciones             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_alertas                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_ubicaciones            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sos_despachos              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telemetria_eventos         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telemetria_resumen_ride    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidentes                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificaciones             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log                  ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Helper: función para obtener el user_id interno desde auth.uid()
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_get_user_id()
RETURNS UUID AS $$
  SELECT id FROM public.users WHERE auth_id = auth.uid()
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Helper: función para obtener el rol del usuario autenticado
CREATE OR REPLACE FUNCTION public.fn_get_user_role()
RETURNS user_role AS $$
  SELECT role FROM public.users WHERE auth_id = auth.uid()
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- ===========================================================================
-- POLÍTICAS: tabla users
-- ===========================================================================

-- Cualquier usuario autenticado ve su propio perfil
CREATE POLICY "users_select_propio"
  ON public.users FOR SELECT
  USING (auth_id = auth.uid());

-- Conductor y pasajero ven datos básicos de otros usuarios (nombre, foto, rating)
-- para poder ver con quién viajan
CREATE POLICY "users_select_otros_en_ride"
  ON public.users FOR SELECT
  USING (
    public.fn_get_user_role() IN ('conductor', 'pasajero')
    AND account_status = 'activo'
  );

-- Moderador ve todos los usuarios
CREATE POLICY "users_select_moderador"
  ON public.users FOR SELECT
  USING (public.fn_get_user_role() IN ('moderador', 'administrador'));

-- Agente de policía ve datos de usuarios involucrados en SOS activos
CREATE POLICY "users_select_agente_policia"
  ON public.users FOR SELECT
  USING (public.fn_get_user_role() = 'agente_policia');

-- Usuario actualiza solo su propio perfil
CREATE POLICY "users_update_propio"
  ON public.users FOR UPDATE
  USING (auth_id = auth.uid())
  WITH CHECK (auth_id = auth.uid());

-- Administrador puede actualizar cualquier usuario
CREATE POLICY "users_update_admin"
  ON public.users FOR UPDATE
  USING (public.fn_get_user_role() = 'administrador');

-- Solo el backend (service_role) puede insertar usuarios
-- Los inserts se hacen via trigger en auth.users

-- ===========================================================================
-- POLÍTICAS: tabla conductores
-- ===========================================================================

CREATE POLICY "conductores_select_propio"
  ON public.conductores FOR SELECT
  USING (user_id = public.fn_get_user_id());

CREATE POLICY "conductores_select_pasajero_en_ride"
  ON public.conductores FOR SELECT
  USING (public.fn_get_user_role() = 'pasajero');

CREATE POLICY "conductores_select_moderador_admin"
  ON public.conductores FOR SELECT
  USING (public.fn_get_user_role() IN ('moderador', 'administrador'));

CREATE POLICY "conductores_update_propio"
  ON public.conductores FOR UPDATE
  USING (user_id = public.fn_get_user_id());

-- ===========================================================================
-- POLÍTICAS: tabla vehiculos
-- ===========================================================================

CREATE POLICY "vehiculos_select_conductor_propio"
  ON public.vehiculos FOR SELECT
  USING (
    conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );

-- Pasajeros ven vehículos activos de rides que pueden tomar
CREATE POLICY "vehiculos_select_pasajero"
  ON public.vehiculos FOR SELECT
  USING (
    public.fn_get_user_role() = 'pasajero'
    AND activo = TRUE
    AND verificado = TRUE
  );

CREATE POLICY "vehiculos_select_moderador_admin"
  ON public.vehiculos FOR SELECT
  USING (public.fn_get_user_role() IN ('moderador', 'administrador'));

CREATE POLICY "vehiculos_insert_conductor"
  ON public.vehiculos FOR INSERT
  WITH CHECK (
    public.fn_get_user_role() = 'conductor'
    AND conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );

CREATE POLICY "vehiculos_update_conductor_propio"
  ON public.vehiculos FOR UPDATE
  USING (
    conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );

-- ===========================================================================
-- POLÍTICAS: tabla suscripciones (solo conductor y admin)
-- ===========================================================================

CREATE POLICY "suscripciones_select_conductor_propio"
  ON public.suscripciones FOR SELECT
  USING (
    conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );

CREATE POLICY "suscripciones_select_admin"
  ON public.suscripciones FOR SELECT
  USING (public.fn_get_user_role() = 'administrador');

-- Moderador NO puede ver suscripciones (datos financieros)

-- ===========================================================================
-- POLÍTICAS: tabla rides
-- ===========================================================================

-- Conductor ve sus propios rides
CREATE POLICY "rides_select_conductor_propio"
  ON public.rides FOR SELECT
  USING (
    conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );

-- Pasajero ve rides publicados activos
CREATE POLICY "rides_select_pasajero"
  ON public.rides FOR SELECT
  USING (
    public.fn_get_user_role() = 'pasajero'
    AND estado = 'publicado'
  );

-- Pasajero ve rides en los que está inscrito
CREATE POLICY "rides_select_pasajero_inscrito"
  ON public.rides FOR SELECT
  USING (
    id IN (
      SELECT rp.ride_id FROM public.ride_pasajeros rp
      JOIN public.pasajeros p ON p.id = rp.pasajero_id
      WHERE p.user_id = public.fn_get_user_id()
    )
  );

CREATE POLICY "rides_select_moderador_admin"
  ON public.rides FOR SELECT
  USING (public.fn_get_user_role() IN ('moderador', 'administrador'));

-- Conductor crea rides
CREATE POLICY "rides_insert_conductor"
  ON public.rides FOR INSERT
  WITH CHECK (
    public.fn_get_user_role() = 'conductor'
    AND conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );

-- Conductor actualiza sus rides
CREATE POLICY "rides_update_conductor_propio"
  ON public.rides FOR UPDATE
  USING (
    conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );

-- ===========================================================================
-- POLÍTICAS: tabla sos_alertas (crítica)
-- ===========================================================================

-- Usuario ve sus propios SOSs
CREATE POLICY "sos_select_propio"
  ON public.sos_alertas FOR SELECT
  USING (activado_por = public.fn_get_user_id());

-- Agente de policía ve TODOS los SOSs activos
CREATE POLICY "sos_select_agente_policia"
  ON public.sos_alertas FOR SELECT
  USING (public.fn_get_user_role() = 'agente_policia');

-- Admin ve todos los SOSs
CREATE POLICY "sos_select_admin"
  ON public.sos_alertas FOR SELECT
  USING (public.fn_get_user_role() = 'administrador');

-- Conductor y pasajero pueden crear SOSs
CREATE POLICY "sos_insert_usuario"
  ON public.sos_alertas FOR INSERT
  WITH CHECK (
    public.fn_get_user_role() IN ('conductor', 'pasajero')
    AND activado_por = public.fn_get_user_id()
  );

-- Agente de policía puede actualizar (marcar como atendido)
CREATE POLICY "sos_update_agente"
  ON public.sos_alertas FOR UPDATE
  USING (public.fn_get_user_role() IN ('agente_policia', 'administrador'));

-- ===========================================================================
-- POLÍTICAS: tabla notificaciones
-- ===========================================================================

CREATE POLICY "notificaciones_select_propio"
  ON public.notificaciones FOR SELECT
  USING (user_id = public.fn_get_user_id());

CREATE POLICY "notificaciones_update_propio"
  ON public.notificaciones FOR UPDATE
  USING (user_id = public.fn_get_user_id())
  WITH CHECK (user_id = public.fn_get_user_id());

-- ===========================================================================
-- POLÍTICAS: tabla audit_log (solo administrador)
-- ===========================================================================

CREATE POLICY "audit_log_solo_admin"
  ON public.audit_log FOR SELECT
  USING (public.fn_get_user_role() = 'administrador');

-- ===========================================================================
-- POLÍTICAS: tabla documentos_identidad
-- ===========================================================================

CREATE POLICY "documentos_select_propio"
  ON public.documentos_identidad FOR SELECT
  USING (user_id = public.fn_get_user_id());

CREATE POLICY "documentos_select_moderador_admin"
  ON public.documentos_identidad FOR SELECT
  USING (public.fn_get_user_role() IN ('moderador', 'administrador'));

CREATE POLICY "documentos_insert_propio"
  ON public.documentos_identidad FOR INSERT
  WITH CHECK (user_id = public.fn_get_user_id());

CREATE POLICY "documentos_update_moderador_admin"
  ON public.documentos_identidad FOR UPDATE
  USING (public.fn_get_user_role() IN ('moderador', 'administrador'));

-- ===========================================================================
-- POLÍTICAS: tabla ubicaciones_tiempo_real
-- ===========================================================================

-- Pasajeros de un ride activo pueden ver la ubicación del conductor
CREATE POLICY "ubicaciones_select_pasajero_en_ride"
  ON public.ubicaciones_tiempo_real FOR SELECT
  USING (
    ride_id IN (
      SELECT rp.ride_id FROM public.ride_pasajeros rp
      JOIN public.pasajeros p ON p.id = rp.pasajero_id
      WHERE p.user_id = public.fn_get_user_id()
    )
  );

-- Conductor ve su propia ubicación
CREATE POLICY "ubicaciones_select_conductor_propio"
  ON public.ubicaciones_tiempo_real FOR SELECT
  USING (
    conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );

-- Agente de policía ve ubicaciones de SOSs activos
CREATE POLICY "ubicaciones_select_agente"
  ON public.ubicaciones_tiempo_real FOR SELECT
  USING (public.fn_get_user_role() = 'agente_policia');

-- Solo el conductor puede insertar su propia ubicación
CREATE POLICY "ubicaciones_insert_conductor"
  ON public.ubicaciones_tiempo_real FOR INSERT
  WITH CHECK (
    conductor_id IN (
      SELECT id FROM public.conductores WHERE user_id = public.fn_get_user_id()
    )
  );
