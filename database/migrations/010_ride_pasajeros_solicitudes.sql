-- =============================================================================
-- poolsar v0.1.0
-- Migration 012: Tabla ride_pasajeros (relación ride ↔ pasajero aceptado)
-- Requerida por el endpoint de confirmar-pin y el endpoint de solicitudes.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.ride_pasajeros (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  ride_id       UUID        NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  pasajero_id   UUID        NOT NULL REFERENCES public.pasajeros(id),
  solicitud_id  UUID        REFERENCES public.ride_solicitudes(id),
  asientos      INT         NOT NULL DEFAULT 1,
  abordado      BOOLEAN     NOT NULL DEFAULT FALSE,
  abordado_en   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (ride_id, pasajero_id)
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_ride_pasajeros_ride    ON public.ride_pasajeros(ride_id);
CREATE INDEX IF NOT EXISTS idx_ride_pasajeros_pasajero ON public.ride_pasajeros(pasajero_id);

-- RLS
ALTER TABLE public.ride_pasajeros ENABLE ROW LEVEL SECURITY;

-- El conductor del ride puede ver quiénes subieron
CREATE POLICY "conductor_ver_pasajeros" ON public.ride_pasajeros
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.rides r
      JOIN public.conductores c ON c.id = r.conductor_id
      JOIN public.users u       ON u.id = c.user_id
      WHERE r.id = ride_id AND u.auth_id = auth.uid()
    )
  );

-- El pasajero puede ver sus propias filas
CREATE POLICY "pasajero_ver_propio" ON public.ride_pasajeros
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.pasajeros p
      JOIN public.users u ON u.id = p.user_id
      WHERE p.id = pasajero_id AND u.auth_id = auth.uid()
    )
  );

-- Solo el sistema (service role) puede insertar/actualizar
CREATE POLICY "service_insert" ON public.ride_pasajeros
  FOR INSERT WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "service_update" ON public.ride_pasajeros
  FOR UPDATE USING (auth.role() = 'service_role');

-- ---------------------------------------------------------------------------
-- Tabla ride_solicitudes (si no existe en migración 004)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ride_solicitudes (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  ride_id       UUID        NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  pasajero_id   UUID        NOT NULL REFERENCES public.pasajeros(id),
  asientos      INT         NOT NULL DEFAULT 1,
  mensaje       TEXT,
  estado        TEXT        NOT NULL DEFAULT 'pendiente'
                            CHECK (estado IN ('pendiente','aceptada','rechazada','cancelada')),
  respondido_en TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (ride_id, pasajero_id)
);

CREATE INDEX IF NOT EXISTS idx_solicitudes_ride    ON public.ride_solicitudes(ride_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_pasajero ON public.ride_solicitudes(pasajero_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_estado  ON public.ride_solicitudes(estado);

ALTER TABLE public.ride_solicitudes ENABLE ROW LEVEL SECURITY;

-- Conductor del ride puede ver solicitudes
CREATE POLICY "conductor_ver_solicitudes" ON public.ride_solicitudes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.rides r
      JOIN public.conductores c ON c.id = r.conductor_id
      JOIN public.users u       ON u.id = c.user_id
      WHERE r.id = ride_id AND u.auth_id = auth.uid()
    )
  );

-- Pasajero ve sus propias solicitudes
CREATE POLICY "pasajero_ver_propia" ON public.ride_solicitudes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.pasajeros p
      JOIN public.users u ON u.id = p.user_id
      WHERE p.id = pasajero_id AND u.auth_id = auth.uid()
    )
  );

-- Pasajero puede crear solicitudes
CREATE POLICY "pasajero_crear" ON public.ride_solicitudes
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.pasajeros p
      JOIN public.users u ON u.id = p.user_id
      WHERE p.id = pasajero_id AND u.auth_id = auth.uid()
    )
  );

-- Service role puede actualizar estado
CREATE POLICY "service_update_solicitud" ON public.ride_solicitudes
  FOR UPDATE USING (auth.role() = 'service_role');
