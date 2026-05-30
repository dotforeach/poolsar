-- =============================================================================
-- poolsar v0.1.0 → v0.2.0
-- Migration 013: Sistema de planes (Free / Básico / Pro / B2B)
--
-- Modelo de negocio nuevo:
--   Free     → 8 rides/mes gratis, $0.75/ride adicional
--   Básico   → $8/mes, 30 rides incluidos
--   Pro      → $18/mes, 80 rides incluidos + prioridad en búsqueda
--   Equipo   → $60/mes, 5 conductores Pro (B2B)
--   Empresa  → $120/mes, 15 conductores Pro (B2B)
--
-- Para lanzamiento: todo conductor empieza en Free automáticamente.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Nuevo ENUM: tipo de plan
-- ---------------------------------------------------------------------------
CREATE TYPE plan_tipo AS ENUM (
  'free',
  'basico',
  'pro',
  'equipo',
  'empresa'
);

-- ---------------------------------------------------------------------------
-- 2. Tabla de planes (catálogo — fuente de verdad de precios y límites)
-- ---------------------------------------------------------------------------
CREATE TABLE public.planes (
  id                  UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  tipo                plan_tipo     NOT NULL UNIQUE,
  nombre              TEXT          NOT NULL,
  descripcion         TEXT,
  precio_usd          NUMERIC(8,2)  NOT NULL DEFAULT 0,
  rides_incluidos     INT           NOT NULL DEFAULT 8,
  precio_ride_extra   NUMERIC(6,4)  NOT NULL DEFAULT 0,   -- 0 = no permite extras
  conductores_max     INT           NOT NULL DEFAULT 1,    -- para planes B2B
  prioridad_busqueda  BOOLEAN       NOT NULL DEFAULT FALSE,
  verificacion_rapida BOOLEAN       NOT NULL DEFAULT FALSE, -- 24h vs 72h
  activo              BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Insertar los planes base
INSERT INTO public.planes
  (tipo, nombre, descripcion, precio_usd, rides_incluidos, precio_ride_extra, conductores_max, prioridad_busqueda, verificacion_rapida)
VALUES
  ('free',    'Free',    'Perfecto para probar poolsar',               0.00,   8,  0.75, 1,  FALSE, FALSE),
  ('basico',  'Básico',  'Para conductores que trabajan part-time',    8.00,  30,  0.00, 1,  FALSE, TRUE),
  ('pro',     'Pro',     'Para conductores activos — máximo valor',   18.00,  80,  0.00, 1,  TRUE,  TRUE),
  ('equipo',  'Equipo',  'Hasta 5 conductores — para empresas',       60.00,  80,  0.00, 5,  TRUE,  TRUE),
  ('empresa', 'Empresa', 'Hasta 15 conductores — flotas grandes',    120.00,  80,  0.00, 15, TRUE,  TRUE);

-- ---------------------------------------------------------------------------
-- 3. Agregar columnas de plan a la tabla suscripciones existente
-- ---------------------------------------------------------------------------
ALTER TABLE public.suscripciones
  ADD COLUMN IF NOT EXISTS plan_tipo      plan_tipo     NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS rides_extra    INT           NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cobro_extra_usd NUMERIC(8,2) NOT NULL DEFAULT 0.00;

-- Actualizar el CHECK de rides para que sea flexible por plan
-- (antes era hardcodeado a 60, ahora depende del plan)
ALTER TABLE public.suscripciones
  DROP CONSTRAINT IF EXISTS suscripciones_rides_valido;

-- Actualizar montos en suscripciones existentes para reflejar plan Free
UPDATE public.suscripciones
  SET plan_tipo = 'free', monto = 0.00, rides_disponibles = 8
  WHERE monto = 30.00 AND estado = 'activa';

-- ---------------------------------------------------------------------------
-- 4. Tabla: log de rides extra (cobro por uso en plan Free)
-- ---------------------------------------------------------------------------
CREATE TABLE public.pay_per_ride_log (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  conductor_id    UUID          NOT NULL REFERENCES public.conductores(id) ON DELETE CASCADE,
  ride_id         UUID          NOT NULL REFERENCES public.rides(id),
  suscripcion_id  UUID          REFERENCES public.suscripciones(id),
  mes_cobro       DATE          NOT NULL,  -- primer día del mes al que corresponde
  monto_usd       NUMERIC(6,4)  NOT NULL DEFAULT 0.75,
  cobrado         BOOLEAN       NOT NULL DEFAULT FALSE,
  cobrado_en      TIMESTAMPTZ,
  stripe_payment_intent TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ppr_conductor  ON public.pay_per_ride_log(conductor_id);
CREATE INDEX idx_ppr_mes        ON public.pay_per_ride_log(mes_cobro);
CREATE INDEX idx_ppr_cobrado    ON public.pay_per_ride_log(cobrado);

-- ---------------------------------------------------------------------------
-- 5. Tabla: organizaciones (para planes B2B Equipo / Empresa)
-- ---------------------------------------------------------------------------
CREATE TABLE public.organizaciones (
  id                UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre            TEXT          NOT NULL,
  tipo              TEXT          NOT NULL DEFAULT 'empresa',  -- empresa | cooperativa | universidad
  contacto_nombre   TEXT,
  contacto_email    TEXT,
  contacto_telefono TEXT,
  plan_tipo         plan_tipo     NOT NULL DEFAULT 'equipo',
  estado            TEXT          NOT NULL DEFAULT 'activa',
  stripe_customer_id TEXT,
  notas             TEXT,
  created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Tabla intermedia: conductores pertenecientes a una organización
CREATE TABLE public.organizacion_conductores (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  organizacion_id UUID          NOT NULL REFERENCES public.organizaciones(id) ON DELETE CASCADE,
  conductor_id    UUID          NOT NULL REFERENCES public.conductores(id) ON DELETE CASCADE,
  activo          BOOLEAN       NOT NULL DEFAULT TRUE,
  agregado_en     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (organizacion_id, conductor_id)
);

CREATE INDEX idx_org_conductores_org  ON public.organizacion_conductores(organizacion_id);
CREATE INDEX idx_org_conductores_cond ON public.organizacion_conductores(conductor_id);

-- ---------------------------------------------------------------------------
-- 6. Tabla: calificaciones (si no existe ya — la migración 004 puede tenerla)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.calificaciones (
  id            UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  ride_id       UUID          NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  evaluador_id  UUID          NOT NULL REFERENCES public.users(id),
  evaluado_id   UUID          NOT NULL REFERENCES public.users(id),
  puntuacion    INT           NOT NULL CHECK (puntuacion BETWEEN 1 AND 5),
  comentario    TEXT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT calificaciones_unique     UNIQUE (ride_id, evaluador_id, evaluado_id),
  CONSTRAINT calificaciones_no_self    CHECK  (evaluador_id <> evaluado_id)
);

CREATE INDEX IF NOT EXISTS idx_calificaciones_evaluado ON public.calificaciones(evaluado_id);
CREATE INDEX IF NOT EXISTS idx_calificaciones_ride     ON public.calificaciones(ride_id);

-- ---------------------------------------------------------------------------
-- 7. Vista: resumen mensual del conductor (para pantalla de ingresos)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.resumen_mensual_conductor AS
SELECT
  c.id                                              AS conductor_id,
  u.full_name,
  DATE_TRUNC('month', NOW())::DATE                  AS mes,
  COALESCE(s.plan_tipo, 'free')                     AS plan_tipo,
  COALESCE(s.rides_usados, 0)                       AS rides_usados,
  COALESCE(s.rides_disponibles, 0)                  AS rides_disponibles,
  COALESCE(s.rides_extra, 0)                        AS rides_extra,
  COALESCE(s.monto, 0)                              AS costo_suscripcion,
  COALESCE(s.cobro_extra_usd, 0)                    AS costo_extra,
  COALESCE(s.monto, 0) + COALESCE(s.cobro_extra_usd, 0) AS costo_total_mes,
  -- "Ahorro" vs si hubiera pagado por ride suelto
  COALESCE(s.rides_usados, 0) * 0.75               AS costo_si_fuera_free,
  GREATEST(0,
    COALESCE(s.rides_usados, 0) * 0.75
    - (COALESCE(s.monto, 0) + COALESCE(s.cobro_extra_usd, 0))
  )                                                  AS ahorro_vs_free,
  c.driving_score,
  c.rating_promedio,
  c.rides_completados_total
FROM public.conductores c
JOIN public.users u ON u.id = c.user_id
LEFT JOIN public.suscripciones s
  ON  s.conductor_id = c.id
  AND s.estado        = 'activa'
  AND s.periodo_inicio <= CURRENT_DATE
  AND s.periodo_fin   >= CURRENT_DATE;

-- ---------------------------------------------------------------------------
-- 8. Función: activar plan Free automáticamente al crear conductor
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_crear_suscripcion_free()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.suscripciones (
    conductor_id,
    plan_tipo,
    periodo_inicio,
    periodo_fin,
    estado,
    rides_disponibles,
    rides_usados,
    monto,
    metodo_pago,
    pago_estado,
    renovacion_automatica
  ) VALUES (
    NEW.id,
    'free',
    DATE_TRUNC('month', CURRENT_DATE)::DATE,
    (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month - 1 day')::DATE,
    'activa',
    8,   -- Free: 8 rides/mes
    0,
    0.00,
    'stripe',
    'completado',  -- Free no requiere pago
    TRUE
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_crear_suscripcion_free
  AFTER INSERT ON public.conductores
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_crear_suscripcion_free();

-- ---------------------------------------------------------------------------
-- 9. Función: registrar ride extra en plan Free
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_registrar_ride_extra()
RETURNS TRIGGER AS $$
DECLARE
  v_conductor_id   UUID;
  v_suscripcion_id UUID;
  v_plan           plan_tipo;
  v_disponibles    INT;
BEGIN
  -- Solo actuar cuando el ride cambia a 'en_camino_pasajero' (se inicia)
  IF NEW.estado <> 'en_camino_pasajero' OR OLD.estado = 'en_camino_pasajero' THEN
    RETURN NEW;
  END IF;

  -- Obtener conductor
  SELECT c.id INTO v_conductor_id
  FROM public.conductores c WHERE c.id = NEW.conductor_id;

  -- Obtener suscripción activa
  SELECT id, plan_tipo, rides_disponibles
  INTO v_suscripcion_id, v_plan, v_disponibles
  FROM public.suscripciones
  WHERE conductor_id = v_conductor_id
    AND estado = 'activa'
    AND periodo_inicio <= CURRENT_DATE
    AND periodo_fin    >= CURRENT_DATE
  LIMIT 1;

  IF v_suscripcion_id IS NULL THEN
    RAISE EXCEPTION 'El conductor no tiene suscripción activa.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_disponibles > 0 THEN
    -- Descontar del plan normal
    UPDATE public.suscripciones
    SET rides_disponibles = rides_disponibles - 1,
        rides_usados      = rides_usados + 1
    WHERE id = v_suscripcion_id;
  ELSIF v_plan = 'free' THEN
    -- Plan Free: ride extra a $0.75
    INSERT INTO public.pay_per_ride_log
      (conductor_id, ride_id, suscripcion_id, mes_cobro, monto_usd)
    VALUES
      (v_conductor_id, NEW.id, v_suscripcion_id,
       DATE_TRUNC('month', CURRENT_DATE)::DATE, 0.75);

    UPDATE public.suscripciones
    SET rides_extra       = rides_extra + 1,
        cobro_extra_usd   = cobro_extra_usd + 0.75,
        rides_usados      = rides_usados + 1
    WHERE id = v_suscripcion_id;
  ELSE
    RAISE EXCEPTION 'No tienes rides disponibles este mes. Considera mejorar tu plan.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Reemplazar el trigger anterior de descuento de rides
DROP TRIGGER IF EXISTS trg_descontar_ride_suscripcion ON public.rides;

CREATE TRIGGER trg_descontar_ride_suscripcion
  BEFORE UPDATE OF estado ON public.rides
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_registrar_ride_extra();

-- ---------------------------------------------------------------------------
-- 10. Función: reset mensual de rides (corre el día 1 de cada mes)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_reset_rides_mensuales()
RETURNS void AS $$
DECLARE
  v_inicio DATE := DATE_TRUNC('month', CURRENT_DATE)::DATE;
  v_fin    DATE := (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month - 1 day')::DATE;
BEGIN
  -- Cerrar suscripciones del mes anterior
  UPDATE public.suscripciones
  SET estado = 'vencida'
  WHERE estado = 'activa'
    AND periodo_fin < CURRENT_DATE;

  -- Crear nuevas suscripciones Free para conductores sin suscripción activa
  INSERT INTO public.suscripciones
    (conductor_id, plan_tipo, periodo_inicio, periodo_fin, estado,
     rides_disponibles, rides_usados, monto, metodo_pago, pago_estado)
  SELECT
    c.id, 'free', v_inicio, v_fin, 'activa',
    8, 0, 0.00, 'stripe', 'completado'
  FROM public.conductores c
  WHERE NOT EXISTS (
    SELECT 1 FROM public.suscripciones s
    WHERE s.conductor_id = c.id
      AND s.estado = 'activa'
      AND s.periodo_inicio = v_inicio
  );
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.fn_reset_rides_mensuales() TO service_role;

-- ---------------------------------------------------------------------------
-- 11. RLS básico para nuevas tablas
-- ---------------------------------------------------------------------------
ALTER TABLE public.planes               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_per_ride_log     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizaciones       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizacion_conductores ENABLE ROW LEVEL SECURITY;

-- Planes: lectura pública (todo el mundo puede ver los planes disponibles)
CREATE POLICY "planes_lectura_publica" ON public.planes
  FOR SELECT USING (activo = TRUE);

-- Pay-per-ride: conductor solo ve sus propios registros
CREATE POLICY "ppr_conductor_propio" ON public.pay_per_ride_log
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.conductores c
      JOIN public.users u ON u.id = c.user_id
      WHERE c.id = conductor_id AND u.auth_id = auth.uid()
    )
  );

-- Organizaciones: solo admin y el propio conductor de la org
CREATE POLICY "org_admin_total" ON public.organizaciones
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid()
        AND u.role IN ('administrador', 'moderador')
    )
  );

CREATE POLICY "org_conductores_ver" ON public.organizacion_conductores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.conductores c
      JOIN public.users u ON u.id = c.user_id
      WHERE c.id = conductor_id AND u.auth_id = auth.uid()
    )
  );
