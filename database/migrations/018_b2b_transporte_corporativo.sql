-- =============================================================================
-- poolsar v0.3.0
-- Migration 018: Transporte Corporativo B2B
--
-- Contexto del pivot:
--   poolsar evoluciona de carpooling individual a plataforma B2B de gestión
--   de transporte corporativo. El cliente principal pasa a ser la empresa
--   (call centers, hoteles, zonas francas) que contrata rutas fijas para
--   sus empleados. El diferenciador principal contra Uber for Business es
--   la facturación electrónica DGI con RUC/DV y pago por ACH/transferencia.
--
-- Esta migración agrega:
--   1. ENUM nuevos: metodo_pago_empresa, estado_factura, tipo_contrato
--   2. Tabla: empresas — cliente B2B con datos legales DGI
--   3. Tabla: contratos_empresa — términos de suscripción mensual
--   4. Tabla: empleados_empresa — relación empresa ↔ usuario pasajero
--   5. Tabla: rutas_fijas — rutas recurrentes con horario
--   6. Tabla: paradas_ruta — paradas ordenadas georreferenciadas
--   7. Tabla: programacion_ruta — instancias diarias/semanales de una ruta
--   8. Tabla: facturas — facturación electrónica DGI
--   9. Tabla: items_factura — líneas de detalle de la factura
--  10. RLS: políticas de acceso para todos los modelos nuevos
--  11. Funciones: fn_generar_numero_factura, fn_resumen_uso_empresa
--  12. Triggers: actualización automática de updated_at
--
-- Orden de ejecución: después de 017_yappy_pagos.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. Nuevos roles en el ENUM user_role
--    Agrega: empresa (admin RRHH), admin_organizacion
-- ---------------------------------------------------------------------------
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'empresa';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'admin_organizacion';

-- ---------------------------------------------------------------------------
-- 1. ENUMs nuevos
-- ---------------------------------------------------------------------------

-- Método de pago preferido por la empresa
CREATE TYPE metodo_pago_empresa AS ENUM (
  'ach',               -- Transferencia ACH bancaria (más común en empresas PA)
  'transferencia',     -- Transferencia bancaria directa
  'cheque',            -- Cheque empresarial
  'tarjeta_credito'    -- Tarjeta corporativa (menos común)
);

-- Estado de la factura electrónica DGI
CREATE TYPE estado_factura AS ENUM (
  'borrador',          -- Generada localmente, no enviada a DGI
  'emitida',           -- Enviada y aceptada por DGI
  'anulada',           -- Anulada ante DGI
  'pagada',            -- Confirmado el pago por la empresa
  'vencida'            -- Venció el plazo de pago sin cobrar
);

-- Tipo de contrato con la empresa
CREATE TYPE tipo_contrato AS ENUM (
  'mensual',           -- Suscripción mensual renovable
  'trimestral',        -- Contrato trimestral con descuento
  'anual',             -- Contrato anual con mayor descuento
  'piloto'             -- Período de prueba gratuito o reducido
);

-- Estado de la ruta fija
CREATE TYPE estado_ruta AS ENUM (
  'activa',
  'pausada',
  'finalizada'
);

-- ---------------------------------------------------------------------------
-- 2. Tabla: empresas
--    Representa al cliente B2B. Almacena datos legales requeridos por la DGI
--    para emitir facturas electrónicas válidas.
-- ---------------------------------------------------------------------------
CREATE TABLE public.empresas (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Datos legales DGI (requeridos para facturación electrónica)
  razon_social          TEXT          NOT NULL,          -- Nombre legal registrado
  nombre_comercial      TEXT,                            -- Nombre visible / marca
  ruc                   TEXT          NOT NULL UNIQUE,   -- Registro Único del Contribuyente
  dv                    TEXT          NOT NULL,          -- Dígito verificador del RUC
  tipo_contribuyente    TEXT          NOT NULL DEFAULT 'juridico'
                                      CHECK (tipo_contribuyente IN ('natural', 'juridico')),

  -- Contacto principal
  email_facturacion     TEXT          NOT NULL,          -- Recibe las facturas electrónicas
  email_operaciones     TEXT,                            -- Contacto RRHH / operaciones
  telefono              TEXT,
  direccion_fiscal      TEXT          NOT NULL,          -- Dirección registrada en DGI

  -- Datos bancarios para ACH
  banco                 TEXT,                            -- Banco receptor del pago
  cuenta_bancaria       TEXT,                            -- Número de cuenta
  tipo_cuenta           TEXT          CHECK (tipo_cuenta IN ('corriente', 'ahorro')),

  -- Configuración de facturación
  metodo_pago           metodo_pago_empresa NOT NULL DEFAULT 'ach',
  dias_credito          INT           NOT NULL DEFAULT 30, -- Días para pagar factura
  requiere_orden_compra BOOLEAN       NOT NULL DEFAULT TRUE,

  -- Estado operativo
  activa                BOOLEAN       NOT NULL DEFAULT TRUE,
  verificada            BOOLEAN       NOT NULL DEFAULT FALSE, -- Verificación KYC completada
  verificada_en         TIMESTAMPTZ,
  verificada_por        UUID          REFERENCES public.users(id),

  -- Metadata
  logo_url              TEXT,
  notas_internas        TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT empresas_ruc_format CHECK (ruc ~ '^[0-9A-Za-z\-]+$'),
  CONSTRAINT empresas_email_facturacion CHECK (email_facturacion ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

CREATE INDEX idx_empresas_ruc      ON public.empresas(ruc);
CREATE INDEX idx_empresas_activa   ON public.empresas(activa);

COMMENT ON TABLE public.empresas IS
  'Cliente B2B. Almacena RUC/DV y datos bancarios para facturación electrónica DGI.';
COMMENT ON COLUMN public.empresas.ruc IS
  'Registro Único del Contribuyente emitido por la DGI de Panamá.';
COMMENT ON COLUMN public.empresas.dv IS
  'Dígito verificador del RUC. Calculado algorítmicamente por la DGI.';
COMMENT ON COLUMN public.empresas.dias_credito IS
  'Días que tiene la empresa para pagar la factura. Estándar es 30 días en Panamá.';

-- ---------------------------------------------------------------------------
-- 3. Tabla: contratos_empresa
--    Términos del acuerdo comercial entre poolsar y la empresa.
--    Define el precio mensual, período y condiciones de renovación.
-- ---------------------------------------------------------------------------
CREATE TABLE public.contratos_empresa (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id            UUID          NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,

  tipo                  tipo_contrato NOT NULL DEFAULT 'mensual',
  fecha_inicio          DATE          NOT NULL,
  fecha_fin             DATE,                            -- NULL = renovación automática
  renovacion_automatica BOOLEAN       NOT NULL DEFAULT TRUE,

  -- Precio acordado
  precio_mensual        NUMERIC(10,2) NOT NULL,
  moneda                TEXT          NOT NULL DEFAULT 'USD',
  descuento_pct         NUMERIC(5,2)  NOT NULL DEFAULT 0.00, -- % descuento si aplica

  -- Límites incluidos en el contrato
  max_empleados         INT,                             -- NULL = ilimitado
  max_rutas             INT,                             -- NULL = ilimitado
  rides_incluidos_mes   INT,                             -- NULL = ilimitado

  -- Orden de compra
  numero_orden_compra   TEXT,                            -- PO number de la empresa
  documento_contrato_url TEXT,                           -- PDF firmado en Storage

  activo                BOOLEAN       NOT NULL DEFAULT TRUE,
  notas                 TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contratos_empresa_id ON public.contratos_empresa(empresa_id);
CREATE INDEX idx_contratos_activo     ON public.contratos_empresa(activo);

COMMENT ON TABLE public.contratos_empresa IS
  'Términos comerciales del contrato mensual/anual con cada empresa cliente.';

-- ---------------------------------------------------------------------------
-- 4. Tabla: empleados_empresa
--    Relación muchos-a-muchos entre empresas y usuarios (pasajeros).
--    Un empleado puede pertenecer a una sola empresa activa a la vez.
-- ---------------------------------------------------------------------------
CREATE TABLE public.empleados_empresa (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id            UUID          NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  user_id               UUID          NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

  -- Datos del empleado en la empresa
  codigo_empleado       TEXT,                            -- ID interno de la empresa
  departamento          TEXT,
  cargo                 TEXT,
  turno                 TEXT          CHECK (turno IN ('diurno', 'nocturno', 'mixto', 'rotativo')),

  -- Estado
  activo                BOOLEAN       NOT NULL DEFAULT TRUE,
  fecha_ingreso         DATE          NOT NULL DEFAULT CURRENT_DATE,
  fecha_salida          DATE,                            -- NULL = activo

  -- Autorización de uso
  puede_reservar        BOOLEAN       NOT NULL DEFAULT TRUE,
  limite_rides_mes      INT,                             -- NULL = sin límite individual

  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT empleados_empresa_unique UNIQUE (empresa_id, user_id)
);

CREATE INDEX idx_empleados_empresa_id ON public.empleados_empresa(empresa_id);
CREATE INDEX idx_empleados_user_id    ON public.empleados_empresa(user_id);
CREATE INDEX idx_empleados_activo     ON public.empleados_empresa(activo);

COMMENT ON TABLE public.empleados_empresa IS
  'Empleados registrados en cada empresa. Controla quién puede usar el servicio de transporte.';

-- ---------------------------------------------------------------------------
-- 5. Tabla: rutas_fijas
--    Ruta recurrente asignada por una empresa a un conductor.
--    Reemplaza el modelo on-demand para el segmento B2B.
-- ---------------------------------------------------------------------------
CREATE TABLE public.rutas_fijas (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id            UUID          NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  conductor_id          UUID          REFERENCES public.conductores(id) ON DELETE SET NULL,
  vehiculo_id           UUID          REFERENCES public.vehiculos(id) ON DELETE SET NULL,

  -- Identificación
  nombre                TEXT          NOT NULL,          -- Ej: "Ruta San Miguelito - Sede"
  descripcion           TEXT,
  codigo                TEXT,                            -- Código interno de la empresa

  -- Horario
  hora_salida           TIME          NOT NULL,
  dias_semana           INT[]         NOT NULL,          -- 0=Dom, 1=Lun ... 6=Sáb
  duracion_estimada_min INT,                             -- Duración total de la ruta

  -- Capacidad
  capacidad_maxima      INT           NOT NULL DEFAULT 8,

  -- Estado
  estado                estado_ruta   NOT NULL DEFAULT 'activa',
  fecha_inicio          DATE          NOT NULL DEFAULT CURRENT_DATE,
  fecha_fin             DATE,                            -- NULL = indefinida

  notas                 TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rutas_empresa_id  ON public.rutas_fijas(empresa_id);
CREATE INDEX idx_rutas_conductor   ON public.rutas_fijas(conductor_id);
CREATE INDEX idx_rutas_estado      ON public.rutas_fijas(estado);

COMMENT ON TABLE public.rutas_fijas IS
  'Rutas recurrentes de transporte corporativo. El conductor sigue un itinerario fijo.';
COMMENT ON COLUMN public.rutas_fijas.dias_semana IS
  'Array de días activos: 0=Domingo, 1=Lunes, ..., 6=Sábado.';

-- ---------------------------------------------------------------------------
-- 6. Tabla: paradas_ruta
--    Paradas ordenadas de una ruta fija con coordenadas GPS.
--    El orden determina la secuencia de recogida/entrega.
-- ---------------------------------------------------------------------------
CREATE TABLE public.paradas_ruta (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  ruta_id               UUID          NOT NULL REFERENCES public.rutas_fijas(id) ON DELETE CASCADE,

  orden                 INT           NOT NULL,          -- Posición en la ruta (1, 2, 3...)
  nombre                TEXT          NOT NULL,          -- Ej: "Torre Banistmo, piso B"
  direccion             TEXT          NOT NULL,
  lat                   NUMERIC(10,7) NOT NULL,
  lng                   NUMERIC(10,7) NOT NULL,
  referencia            TEXT,                            -- Referencia visual para el conductor

  -- Tipo de parada
  es_origen             BOOLEAN       NOT NULL DEFAULT FALSE,
  es_destino            BOOLEAN       NOT NULL DEFAULT FALSE,

  -- Tiempo estimado desde la parada anterior
  tiempo_desde_anterior_min INT       DEFAULT 0,

  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT paradas_orden_unique UNIQUE (ruta_id, orden)
);

CREATE INDEX idx_paradas_ruta_id ON public.paradas_ruta(ruta_id);

COMMENT ON TABLE public.paradas_ruta IS
  'Paradas ordenadas de una ruta fija. El orden define la secuencia de recogida.';

-- ---------------------------------------------------------------------------
-- 7. Tabla: programacion_ruta
--    Instancia diaria de una ruta fija (la ejecución real del día).
--    Permite tracking de asistencia y generación de reportes de uso.
-- ---------------------------------------------------------------------------
CREATE TABLE public.programacion_ruta (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  ruta_id               UUID          NOT NULL REFERENCES public.rutas_fijas(id) ON DELETE CASCADE,
  conductor_id          UUID          REFERENCES public.conductores(id) ON DELETE SET NULL,
  vehiculo_id           UUID          REFERENCES public.vehiculos(id) ON DELETE SET NULL,

  fecha                 DATE          NOT NULL,
  hora_salida_real      TIMESTAMPTZ,                     -- Cuándo salió realmente
  hora_llegada_real     TIMESTAMPTZ,                     -- Cuándo llegó al destino final

  -- Estado de ejecución
  estado                TEXT          NOT NULL DEFAULT 'programado'
                                      CHECK (estado IN ('programado','en_curso','completado','cancelado')),
  motivo_cancelacion    TEXT,

  -- Pasajeros confirmados ese día
  pasajeros_confirmados INT           NOT NULL DEFAULT 0,
  pasajeros_abordados   INT           NOT NULL DEFAULT 0,

  notas                 TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT programacion_fecha_ruta UNIQUE (ruta_id, fecha)
);

CREATE INDEX idx_programacion_ruta_id ON public.programacion_ruta(ruta_id);
CREATE INDEX idx_programacion_fecha   ON public.programacion_ruta(fecha);
CREATE INDEX idx_programacion_estado  ON public.programacion_ruta(estado);

COMMENT ON TABLE public.programacion_ruta IS
  'Ejecución diaria de cada ruta fija. Base para reportes de asistencia y facturación.';

-- ---------------------------------------------------------------------------
-- 8. Tabla: facturas
--    Factura electrónica mensual emitida a la empresa.
--    Diseñada para integrarse con un PAC (Proveedor Autorizado de Certificación)
--    registrado ante la DGI de Panamá (ej: e-Factura.com.pa, Synergy).
-- ---------------------------------------------------------------------------
CREATE TABLE public.facturas (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id            UUID          NOT NULL REFERENCES public.empresas(id),
  contrato_id           UUID          REFERENCES public.contratos_empresa(id),

  -- Numeración DGI
  numero_factura        TEXT          UNIQUE,            -- Generado por fn_generar_numero_factura
  numero_control_dgi    TEXT,                            -- Número asignado por la DGI via PAC
  cufe                  TEXT,                            -- Código Único de Factura Electrónica

  -- Período facturado
  periodo_inicio        DATE          NOT NULL,
  periodo_fin           DATE          NOT NULL,

  -- Montos
  subtotal              NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  itbms                 NUMERIC(10,2) NOT NULL DEFAULT 0.00, -- ITBMS 7% en Panamá
  total                 NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  moneda                TEXT          NOT NULL DEFAULT 'USD',

  -- Estado
  estado                estado_factura NOT NULL DEFAULT 'borrador',
  fecha_emision         TIMESTAMPTZ,
  fecha_vencimiento     DATE,                            -- periodo_fin + dias_credito
  fecha_pago            TIMESTAMPTZ,

  -- Datos de pago recibido
  referencia_pago       TEXT,                            -- Número de transferencia ACH
  banco_origen          TEXT,

  -- Orden de compra de la empresa
  numero_orden_compra   TEXT,

  -- Datos del receptor (snapshot al momento de facturar)
  receptor_razon_social TEXT          NOT NULL,
  receptor_ruc          TEXT          NOT NULL,
  receptor_dv           TEXT          NOT NULL,
  receptor_email        TEXT          NOT NULL,
  receptor_direccion    TEXT          NOT NULL,

  -- URL del PDF generado
  pdf_url               TEXT,

  notas                 TEXT,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_facturas_empresa_id  ON public.facturas(empresa_id);
CREATE INDEX idx_facturas_estado      ON public.facturas(estado);
CREATE INDEX idx_facturas_periodo     ON public.facturas(periodo_inicio, periodo_fin);
CREATE INDEX idx_facturas_numero      ON public.facturas(numero_factura);

COMMENT ON TABLE public.facturas IS
  'Facturas electrónicas mensuales emitidas a empresas. Compatible con PAC DGI de Panamá.';
COMMENT ON COLUMN public.facturas.itbms IS
  'Impuesto de Transferencia de Bienes Muebles y Servicios (7%) de Panamá.';
COMMENT ON COLUMN public.facturas.cufe IS
  'Código Único de Factura Electrónica asignado por el PAC y la DGI.';

-- ---------------------------------------------------------------------------
-- 9. Tabla: items_factura
--    Líneas de detalle de la factura (servicios prestados en el período).
-- ---------------------------------------------------------------------------
CREATE TABLE public.items_factura (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  factura_id            UUID          NOT NULL REFERENCES public.facturas(id) ON DELETE CASCADE,

  descripcion           TEXT          NOT NULL,          -- Ej: "Ruta San Miguelito - 22 días"
  cantidad              NUMERIC(8,2)  NOT NULL DEFAULT 1,
  unidad                TEXT          NOT NULL DEFAULT 'servicio', -- servicio, dia, mes, ride
  precio_unitario       NUMERIC(10,2) NOT NULL,
  descuento_pct         NUMERIC(5,2)  NOT NULL DEFAULT 0.00,
  subtotal              NUMERIC(10,2) NOT NULL,

  -- Referencia opcional a la ruta que originó este ítem
  ruta_id               UUID          REFERENCES public.rutas_fijas(id) ON DELETE SET NULL,

  orden                 INT           NOT NULL DEFAULT 1,
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_items_factura_id ON public.items_factura(factura_id);

COMMENT ON TABLE public.items_factura IS
  'Líneas de detalle de cada factura. Cada ruta o servicio genera un ítem.';

-- ---------------------------------------------------------------------------
-- 10. Row Level Security
-- ---------------------------------------------------------------------------

ALTER TABLE public.empresas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contratos_empresa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.empleados_empresa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rutas_fijas       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paradas_ruta      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programacion_ruta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facturas          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items_factura     ENABLE ROW LEVEL SECURITY;

-- service_role accede a todo (usado por el API de NestJS)
CREATE POLICY "service_empresas"          ON public.empresas          USING (auth.role() = 'service_role');
CREATE POLICY "service_contratos"         ON public.contratos_empresa USING (auth.role() = 'service_role');
CREATE POLICY "service_empleados"         ON public.empleados_empresa USING (auth.role() = 'service_role');
CREATE POLICY "service_rutas"             ON public.rutas_fijas       USING (auth.role() = 'service_role');
CREATE POLICY "service_paradas"           ON public.paradas_ruta      USING (auth.role() = 'service_role');
CREATE POLICY "service_programacion"      ON public.programacion_ruta USING (auth.role() = 'service_role');
CREATE POLICY "service_facturas"          ON public.facturas          USING (auth.role() = 'service_role');
CREATE POLICY "service_items_factura"     ON public.items_factura     USING (auth.role() = 'service_role');

-- El admin de la empresa (rol 'empresa') ve solo sus propios datos
CREATE POLICY "empresa_ve_su_empresa" ON public.empresas
  FOR SELECT USING (
    id IN (
      SELECT e.empresa_id FROM public.empleados_empresa e
      JOIN public.users u ON u.id = e.user_id
      WHERE u.auth_id = auth.uid() AND u.role = 'empresa'
    )
  );

CREATE POLICY "empresa_ve_sus_empleados" ON public.empleados_empresa
  FOR SELECT USING (
    empresa_id IN (
      SELECT e.empresa_id FROM public.empleados_empresa e
      JOIN public.users u ON u.id = e.user_id
      WHERE u.auth_id = auth.uid() AND u.role = 'empresa'
    )
  );

CREATE POLICY "empresa_ve_sus_rutas" ON public.rutas_fijas
  FOR SELECT USING (
    empresa_id IN (
      SELECT e.empresa_id FROM public.empleados_empresa e
      JOIN public.users u ON u.id = e.user_id
      WHERE u.auth_id = auth.uid() AND u.role = 'empresa'
    )
  );

CREATE POLICY "empresa_ve_sus_facturas" ON public.facturas
  FOR SELECT USING (
    empresa_id IN (
      SELECT e.empresa_id FROM public.empleados_empresa e
      JOIN public.users u ON u.id = e.user_id
      WHERE u.auth_id = auth.uid() AND u.role = 'empresa'
    )
  );

-- El empleado ve las rutas de su empresa
CREATE POLICY "empleado_ve_sus_rutas" ON public.rutas_fijas
  FOR SELECT USING (
    empresa_id IN (
      SELECT empresa_id FROM public.empleados_empresa
      WHERE user_id = (
        SELECT id FROM public.users WHERE auth_id = auth.uid()
      )
      AND activo = TRUE
    )
  );

-- El conductor ve las rutas que tiene asignadas
CREATE POLICY "conductor_ve_sus_rutas" ON public.rutas_fijas
  FOR SELECT USING (
    conductor_id = (
      SELECT c.id FROM public.conductores c
      JOIN public.users u ON u.id = c.user_id
      WHERE u.auth_id = auth.uid()
    )
  );

CREATE POLICY "conductor_ve_sus_paradas" ON public.paradas_ruta
  FOR SELECT USING (
    ruta_id IN (
      SELECT r.id FROM public.rutas_fijas r
      JOIN public.conductores c ON c.id = r.conductor_id
      JOIN public.users u ON u.id = c.user_id
      WHERE u.auth_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- 11. Función: fn_generar_numero_factura
--    Genera número secuencial de factura en formato F-YYYY-NNNNNN.
--    Ej: F-2026-000001
-- ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS seq_numero_factura START 1;

CREATE OR REPLACE FUNCTION public.fn_generar_numero_factura()
RETURNS TEXT AS $$
DECLARE
  v_year  INT;
  v_seq   BIGINT;
BEGIN
  v_year := EXTRACT(YEAR FROM CURRENT_DATE);
  v_seq  := nextval('seq_numero_factura');
  RETURN 'F-' || v_year || '-' || LPAD(v_seq::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.fn_generar_numero_factura() TO service_role;

COMMENT ON FUNCTION public.fn_generar_numero_factura IS
  'Genera número secuencial de factura en formato F-YYYY-NNNNNN para emisión ante la DGI.';

-- ---------------------------------------------------------------------------
-- 12. Función: fn_resumen_uso_empresa
--    Retorna métricas de uso mensual de una empresa para el panel RRHH
--    y para calcular el monto de la factura automáticamente.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_resumen_uso_empresa(
  p_empresa_id    UUID,
  p_periodo_inicio DATE,
  p_periodo_fin    DATE
) RETURNS TABLE (
  total_rutas_activas   BIGINT,
  total_empleados       BIGINT,
  total_ejecuciones     BIGINT,
  total_pasajeros       BIGINT,
  ejecuciones_completadas BIGINT,
  ejecuciones_canceladas  BIGINT,
  tasa_cumplimiento_pct NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    (SELECT COUNT(*) FROM public.rutas_fijas
     WHERE empresa_id = p_empresa_id AND estado = 'activa')                   AS total_rutas_activas,

    (SELECT COUNT(*) FROM public.empleados_empresa
     WHERE empresa_id = p_empresa_id AND activo = TRUE)                       AS total_empleados,

    COUNT(pr.id)                                                               AS total_ejecuciones,
    COALESCE(SUM(pr.pasajeros_abordados), 0)                                  AS total_pasajeros,
    COUNT(pr.id) FILTER (WHERE pr.estado = 'completado')                      AS ejecuciones_completadas,
    COUNT(pr.id) FILTER (WHERE pr.estado = 'cancelado')                       AS ejecuciones_canceladas,
    CASE
      WHEN COUNT(pr.id) > 0
      THEN ROUND(
        COUNT(pr.id) FILTER (WHERE pr.estado = 'completado')::NUMERIC
        / COUNT(pr.id)::NUMERIC * 100, 2
      )
      ELSE 0
    END                                                                        AS tasa_cumplimiento_pct

  FROM public.programacion_ruta pr
  JOIN public.rutas_fijas r ON r.id = pr.ruta_id
  WHERE r.empresa_id = p_empresa_id
    AND pr.fecha BETWEEN p_periodo_inicio AND p_periodo_fin;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.fn_resumen_uso_empresa(UUID, DATE, DATE) TO service_role;
GRANT EXECUTE ON FUNCTION public.fn_resumen_uso_empresa(UUID, DATE, DATE) TO authenticated;

COMMENT ON FUNCTION public.fn_resumen_uso_empresa IS
  'Métricas de uso mensual de una empresa. Usada por el panel RRHH y para calcular facturas.';

-- ---------------------------------------------------------------------------
-- 13. Triggers: updated_at automático en tablas nuevas
-- ---------------------------------------------------------------------------

-- Reutilizamos la función fn_set_updated_at si existe, si no la creamos
CREATE OR REPLACE FUNCTION public.fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_empresas_updated_at
  BEFORE UPDATE ON public.empresas
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_contratos_updated_at
  BEFORE UPDATE ON public.contratos_empresa
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_empleados_updated_at
  BEFORE UPDATE ON public.empleados_empresa
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_rutas_updated_at
  BEFORE UPDATE ON public.rutas_fijas
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_programacion_updated_at
  BEFORE UPDATE ON public.programacion_ruta
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_facturas_updated_at
  BEFORE UPDATE ON public.facturas
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

-- ---------------------------------------------------------------------------
-- 14. Comentarios generales
-- ---------------------------------------------------------------------------

COMMENT ON TABLE public.rutas_fijas IS
  'v0.3.0 — Rutas recurrentes de transporte corporativo. '
  'Core del modelo B2B. Reemplaza el flujo on-demand para clientes empresa.';

COMMENT ON TABLE public.facturas IS
  'v0.3.0 — Facturación electrónica DGI. '
  'Requiere integración con PAC (Proveedor Autorizado de Certificación). '
  'Proveedores recomendados en Panamá: e-Factura.com.pa, Synergy.';

COMMENT ON TABLE public.empresas IS
  'v0.3.0 — Pivot B2B. El diferenciador vs Uber for Business es la '
  'facturación electrónica local con RUC/DV y pago por ACH a 30 días.';
-- ---------------------------------------------------------------------------
-- 15. GRANTs para PostgREST
-- Sin estos, service_role no puede acceder a las tablas via PostgREST
-- ---------------------------------------------------------------------------
GRANT ALL ON public.empresas          TO service_role, authenticated;
GRANT ALL ON public.contratos_empresa TO service_role, authenticated;
GRANT ALL ON public.empleados_empresa TO service_role, authenticated;
GRANT ALL ON public.rutas_fijas       TO service_role, authenticated;
GRANT ALL ON public.paradas_ruta      TO service_role, authenticated;
GRANT ALL ON public.programacion_ruta TO service_role, authenticated;
GRANT ALL ON public.facturas          TO service_role, authenticated;
GRANT ALL ON public.items_factura     TO service_role, authenticated;
GRANT USAGE ON SEQUENCE public.seq_numero_factura TO service_role, authenticated;
