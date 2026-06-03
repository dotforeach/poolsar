-- =============================================================================
-- poolsar v0.3.0
-- Migration 019: Seed B2B — Datos de desarrollo para transporte corporativo
-- Requiere: migrations 001-018 ejecutadas y seed 012 ejecutado
-- NO ejecutar en producción.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Usuarios
-- ---------------------------------------------------------------------------
INSERT INTO public.users (id, auth_id, role, account_status, email, phone, phone_verified, full_name)
VALUES
  ('f6f6f6f6-f6f6-f6f6-f6f6-f6f6f6f6f6f6', 'ffffffff-0006-0006-0006-000000000006',
   'empresa', 'activo', 'rrhh@callcenter.com.pa', '+50766660001', TRUE, 'Mariana Rodríguez Peña'),
  ('a7a7a7a7-a7a7-a7a7-a7a7-a7a7a7a7a7a7', 'aaaaaaaa-0007-0007-0007-000000000007',
   'pasajero', 'activo', 'empleado2@callcenter.com.pa', '+50766660002', TRUE, 'Javier Morales Cruz'),
  ('a8a8a8a8-a8a8-a8a8-a8a8-a8a8a8a8a8a8', 'aaaaaaaa-0008-0008-0008-000000000008',
   'pasajero', 'activo', 'empleado3@callcenter.com.pa', '+50766660003', TRUE, 'Sofía Núñez Ríos'),
  ('a9a9a9a9-a9a9-a9a9-a9a9-a9a9a9a9a9a9', 'aaaaaaaa-0009-0009-0009-000000000009',
   'pasajero', 'activo', 'empleado4@callcenter.com.pa', '+50766660004', TRUE, 'Andrés Castillo Vega'),
  ('a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0', 'aaaaaaaa-0010-0010-0010-000000000010',
   'pasajero', 'activo', 'empleado5@callcenter.com.pa', '+50766660005', TRUE, 'Valeria Herrera López')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.pasajeros (id, user_id) VALUES
  ('a7a7a7a7-a7a7-a7a7-a7a7-a7a7a7a7a7a8', 'a7a7a7a7-a7a7-a7a7-a7a7-a7a7a7a7a7a7'),
  ('a8a8a8a8-a8a8-a8a8-a8a8-a8a8a8a8a8a9', 'a8a8a8a8-a8a8-a8a8-a8a8-a8a8a8a8a8a8'),
  ('a9a9a9a9-a9a9-a9a9-a9a9-a9a9a9a9a9a0', 'a9a9a9a9-a9a9-a9a9-a9a9-a9a9a9a9a9a9'),
  ('a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a1', 'a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Empresa
-- ---------------------------------------------------------------------------
INSERT INTO public.empresas (
  id, razon_social, nombre_comercial, ruc, dv,
  tipo_contribuyente, email_facturacion, email_operaciones,
  telefono, direccion_fiscal,
  banco, cuenta_bancaria, tipo_cuenta,
  metodo_pago, dias_credito, requiere_orden_compra,
  activa, verificada, verificada_en
) VALUES (
  'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4',
  'Call Center Panamá S.A.', 'CC Panamá',
  '155-123456-2-2026', '45', 'juridico',
  'facturacion@callcenter.com.pa', 'rrhh@callcenter.com.pa',
  '+50766660000',
  'Piso 8, Torre Bancomer, Calle 50, Marbella, Ciudad de Panamá',
  'Banco General', '04-123-456789-0', 'corriente',
  'ach', 30, TRUE, TRUE, TRUE, NOW()
) ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Contrato mensual
-- ---------------------------------------------------------------------------
INSERT INTO public.contratos_empresa (
  id, empresa_id, tipo, fecha_inicio, renovacion_automatica,
  precio_mensual, descuento_pct, max_empleados, max_rutas, activo
) VALUES (
  'c1b2c3d4-c1b2-c3d4-c1b2-c3d4c1b2c3d4',
  'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4',
  'mensual', DATE_TRUNC('month', CURRENT_DATE)::DATE,
  TRUE, 350.00, 0.00, 50, 10, TRUE
) ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. Empleados
-- ---------------------------------------------------------------------------
INSERT INTO public.empleados_empresa (
  id, empresa_id, user_id, codigo_empleado, departamento, cargo, turno, activo, puede_reservar
) VALUES
  ('b1000001-b100-b100-b100-b10000000001',
   'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4', 'f6f6f6f6-f6f6-f6f6-f6f6-f6f6f6f6f6f6',
   'EMP-001', 'Recursos Humanos', 'Coordinadora RRHH', 'diurno', TRUE, TRUE),
  ('b1000002-b100-b100-b100-b10000000002',
   'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4', 'a7a7a7a7-a7a7-a7a7-a7a7-a7a7a7a7a7a7',
   'EMP-002', 'Operaciones', 'Agente Call Center', 'nocturno', TRUE, TRUE),
  ('b1000003-b100-b100-b100-b10000000003',
   'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4', 'a8a8a8a8-a8a8-a8a8-a8a8-a8a8a8a8a8a8',
   'EMP-003', 'Operaciones', 'Supervisora turno noche', 'nocturno', TRUE, TRUE),
  ('b1000004-b100-b100-b100-b10000000004',
   'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4', 'a9a9a9a9-a9a9-a9a9-a9a9-a9a9a9a9a9a9',
   'EMP-004', 'Tecnología', 'Analista IT', 'diurno', TRUE, TRUE),
  ('b1000005-b100-b100-b100-b10000000005',
   'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4', 'a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0',
   'EMP-005', 'Ventas', 'Ejecutiva de ventas', 'mixto', TRUE, TRUE)
ON CONFLICT (empresa_id, user_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 5. Rutas fijas
-- ---------------------------------------------------------------------------
INSERT INTO public.rutas_fijas (
  id, empresa_id, conductor_id, vehiculo_id,
  nombre, codigo, hora_salida, dias_semana,
  duracion_estimada_min, capacidad_maxima, estado, fecha_inicio
) VALUES
  ('d1000001-d100-d100-d100-d10000000001',
   'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4',
   'c1111111-1111-1111-1111-111111111111',
   'a1111111-1111-1111-1111-111111111111',
   'San Miguelito → Sede Central', 'RT-001',
   '21:30', ARRAY[1,2,3,4,5], 45, 8, 'activa',
   CURRENT_DATE - INTERVAL '30 days'),
  ('d1000002-d100-d100-d100-d10000000002',
   'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4',
   NULL, NULL,
   'La Chorrera → Sede Central', 'RT-002',
   '21:00', ARRAY[1,2,3,4,5], 75, 12, 'activa',
   CURRENT_DATE - INTERVAL '15 days'),
  ('d1000003-d100-d100-d100-d10000000003',
   'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4',
   NULL, NULL,
   'Sede Central → San Miguelito (retorno)', 'RT-003',
   '06:00', ARRAY[2,3,4,5,6], 50, 8, 'activa',
   CURRENT_DATE - INTERVAL '30 days')
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 6. Paradas
-- ---------------------------------------------------------------------------
INSERT INTO public.paradas_ruta (id, ruta_id, orden, nombre, direccion, lat, lng, es_origen, es_destino, tiempo_desde_anterior_min) VALUES
  ('f1000001-f100-f100-f100-f10000000001', 'd1000001-d100-d100-d100-d10000000001', 1, 'Metro San Miguelito',        'Estación Metro San Miguelito, Panamá',          9.0530, -79.4742, TRUE,  FALSE, 0),
  ('f1000002-f100-f100-f100-f10000000002', 'd1000001-d100-d100-d100-d10000000001', 2, 'Villa Lucre',                 'Av. José Agustín Arango, Villa Lucre',          9.0601, -79.4667, FALSE, FALSE, 12),
  ('f1000003-f100-f100-f100-f10000000003', 'd1000001-d100-d100-d100-d10000000001', 3, 'Vía España',                  'Vía España, frente al Rey, Panamá',             8.9936, -79.5197, FALSE, FALSE, 18),
  ('f1000004-f100-f100-f100-f10000000004', 'd1000001-d100-d100-d100-d10000000001', 4, 'Torre CC Panamá — Calle 50', 'Calle 50, Marbella, Ciudad de Panamá',          8.9847, -79.5131, FALSE, TRUE,  15),
  ('f2000001-f200-f200-f200-f20000000001', 'd1000002-d100-d100-d100-d10000000002', 1, 'Plaza La Chorrera',           'Plaza La Chorrera, Panamá Oeste',               8.8795, -79.7826, TRUE,  FALSE, 0),
  ('f2000002-f200-f200-f200-f20000000002', 'd1000002-d100-d100-d100-d10000000002', 2, 'La Cabima',                   'Arraijan, La Cabima, Panamá',                   8.9231, -79.6981, FALSE, FALSE, 25),
  ('f2000003-f200-f200-f200-f20000000003', 'd1000002-d100-d100-d100-d10000000002', 3, 'Albrook Mall',                'Av. Omar Torrijos, Albrook, Panamá',            8.9836, -79.5503, FALSE, FALSE, 30),
  ('f2000004-f200-f200-f200-f20000000004', 'd1000002-d100-d100-d100-d10000000002', 4, 'Torre CC Panamá — Calle 50', 'Calle 50, Marbella, Ciudad de Panamá',          8.9847, -79.5131, FALSE, TRUE,  20),
  ('f3000001-f300-f300-f300-f30000000001', 'd1000003-d100-d100-d100-d10000000003', 1, 'Torre CC Panamá — Calle 50', 'Calle 50, Marbella, Ciudad de Panamá',          8.9847, -79.5131, TRUE,  FALSE, 0),
  ('f3000002-f300-f300-f300-f30000000002', 'd1000003-d100-d100-d100-d10000000003', 2, 'Vía España',                  'Vía España, frente al Rey, Panamá',             8.9936, -79.5197, FALSE, FALSE, 15),
  ('f3000003-f300-f300-f300-f30000000003', 'd1000003-d100-d100-d100-d10000000003', 3, 'Villa Lucre',                 'Av. José Agustín Arango, Villa Lucre',          9.0601, -79.4667, FALSE, FALSE, 18),
  ('f3000004-f300-f300-f300-f30000000004', 'd1000003-d100-d100-d100-d10000000003', 4, 'Metro San Miguelito',         'Estación Metro San Miguelito, Panamá',          9.0530, -79.4742, FALSE, TRUE,  12)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 7. Programación del mes actual
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_fecha DATE;
  v_dow   INT;
BEGIN
  v_fecha := DATE_TRUNC('month', CURRENT_DATE)::DATE;
  WHILE v_fecha <= CURRENT_DATE LOOP
    v_dow := EXTRACT(DOW FROM v_fecha);
    IF v_dow BETWEEN 1 AND 5 THEN
      INSERT INTO public.programacion_ruta (ruta_id, conductor_id, vehiculo_id, fecha, estado, pasajeros_confirmados, pasajeros_abordados)
      VALUES (
        'd1000001-d100-d100-d100-d10000000001',
        'c1111111-1111-1111-1111-111111111111',
        'a1111111-1111-1111-1111-111111111111',
        v_fecha,
        CASE WHEN v_fecha < CURRENT_DATE THEN (CASE WHEN RANDOM() > 0.1 THEN 'completado' ELSE 'cancelado' END) ELSE 'programado' END,
        CASE WHEN v_fecha < CURRENT_DATE THEN 6 ELSE 0 END,
        CASE WHEN v_fecha < CURRENT_DATE THEN (5 + FLOOR(RANDOM() * 2)::INT) ELSE 0 END
      ) ON CONFLICT (ruta_id, fecha) DO NOTHING;
    END IF;
    IF v_dow BETWEEN 2 AND 6 THEN
      INSERT INTO public.programacion_ruta (ruta_id, fecha, estado, pasajeros_confirmados, pasajeros_abordados)
      VALUES (
        'd1000003-d100-d100-d100-d10000000003',
        v_fecha,
        CASE WHEN v_fecha < CURRENT_DATE THEN (CASE WHEN RANDOM() > 0.08 THEN 'completado' ELSE 'cancelado' END) ELSE 'programado' END,
        CASE WHEN v_fecha < CURRENT_DATE THEN 5 ELSE 0 END,
        CASE WHEN v_fecha < CURRENT_DATE THEN (4 + FLOOR(RANDOM() * 2)::INT) ELSE 0 END
      ) ON CONFLICT (ruta_id, fecha) DO NOTHING;
    END IF;
    v_fecha := v_fecha + INTERVAL '1 day';
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. Facturas
-- ---------------------------------------------------------------------------
INSERT INTO public.facturas (
  id, empresa_id, contrato_id, numero_factura,
  periodo_inicio, periodo_fin, subtotal, itbms, total,
  estado, fecha_emision, fecha_vencimiento, fecha_pago,
  referencia_pago, banco_origen,
  receptor_razon_social, receptor_ruc, receptor_dv, receptor_email, receptor_direccion
) VALUES (
  'fa000001-fa00-fa00-fa00-fa0000000001',
  'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4',
  'c1b2c3d4-c1b2-c3d4-c1b2-c3d4c1b2c3d4',
  'F-' || EXTRACT(YEAR FROM CURRENT_DATE) || '-000001',
  DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')::DATE,
  (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '1 day')::DATE,
  327.10, 22.90, 350.00,
  'pagada', CURRENT_DATE - INTERVAL '35 days', CURRENT_DATE - INTERVAL '5 days', CURRENT_DATE - INTERVAL '8 days',
  'ACH-2026-001234', 'Banco General',
  'Call Center Panamá S.A.', '155-123456-2-2026', '45',
  'facturacion@callcenter.com.pa',
  'Piso 8, Torre Bancomer, Calle 50, Marbella, Ciudad de Panamá'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.items_factura (factura_id, descripcion, cantidad, unidad, precio_unitario, subtotal, orden) VALUES
  ('fa000001-fa00-fa00-fa00-fa0000000001', 'Transporte corporativo — Ruta San Miguelito (22 días hábiles)', 22, 'dia', 10.50, 231.00, 1),
  ('fa000001-fa00-fa00-fa00-fa0000000001', 'Transporte corporativo — Ruta Retorno madrugada (22 días)',     22, 'dia',  4.37,  96.10, 2)
ON CONFLICT DO NOTHING;

INSERT INTO public.facturas (
  id, empresa_id, contrato_id, numero_factura,
  periodo_inicio, periodo_fin, subtotal, itbms, total,
  estado, fecha_emision, fecha_vencimiento, numero_orden_compra,
  receptor_razon_social, receptor_ruc, receptor_dv, receptor_email, receptor_direccion
) VALUES (
  'fa000002-fa00-fa00-fa00-fa0000000002',
  'e1b2c3d4-e1b2-c3d4-e1b2-c3d4e1b2c3d4',
  'c1b2c3d4-c1b2-c3d4-c1b2-c3d4c1b2c3d4',
  'F-' || EXTRACT(YEAR FROM CURRENT_DATE) || '-000002',
  DATE_TRUNC('month', CURRENT_DATE)::DATE,
  (DATE_TRUNC('month', CURRENT_DATE + INTERVAL '1 month') - INTERVAL '1 day')::DATE,
  327.10, 22.90, 350.00,
  'emitida', CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', 'OC-2026-0089',
  'Call Center Panamá S.A.', '155-123456-2-2026', '45',
  'facturacion@callcenter.com.pa',
  'Piso 8, Torre Bancomer, Calle 50, Marbella, Ciudad de Panamá'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.items_factura (factura_id, descripcion, cantidad, unidad, precio_unitario, subtotal, orden) VALUES
  ('fa000002-fa00-fa00-fa00-fa0000000002', 'Transporte corporativo — Ruta San Miguelito', 1, 'mes', 231.00, 231.00, 1),
  ('fa000002-fa00-fa00-fa00-fa0000000002', 'Transporte corporativo — Ruta Retorno madrugada', 1, 'mes', 96.10, 96.10, 2)
ON CONFLICT DO NOTHING;