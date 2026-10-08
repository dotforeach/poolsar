-- =============================================================================
-- poolsar — Migration 023: eventos en tiempo real vía LISTEN/NOTIFY
-- =============================================================================
-- Reemplaza Supabase Realtime (postgres_changes). Los cambios de las tres
-- tablas que los clientes escuchan se publican en el canal 'poolsar_realtime';
-- la API los recoge (PgListenerService) y los reparte por WebSocket solo a quien
-- corresponde. NOTIFY limita el payload a 8000 bytes: si la fila no cabe se
-- envía sin 'new' y el cliente recarga por id.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.fn_notify_realtime()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_row     JSONB := to_jsonb(NEW) - 'geom';   -- lat/lng ya viajan en la fila
  v_payload JSONB;
BEGIN
  v_payload := jsonb_build_object('table', TG_TABLE_NAME, 'op', TG_OP, 'new', v_row);
  IF octet_length(v_payload::text) > 7500 THEN
    v_payload := jsonb_build_object(
      'table', TG_TABLE_NAME, 'op', TG_OP,
      'new', jsonb_strip_nulls(jsonb_build_object(
        'id', v_row->'id', 'user_id', v_row->'user_id',
        'ride_id', v_row->'ride_id', 'activado_por', v_row->'activado_por')),
      'truncated', true);
  END IF;
  PERFORM pg_notify('poolsar_realtime', v_payload::text);
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_rt_sos_alertas ON public.sos_alertas;
CREATE TRIGGER trg_rt_sos_alertas
  AFTER INSERT OR UPDATE ON public.sos_alertas
  FOR EACH ROW EXECUTE FUNCTION public.fn_notify_realtime();

DROP TRIGGER IF EXISTS trg_rt_notificaciones ON public.notificaciones;
CREATE TRIGGER trg_rt_notificaciones
  AFTER INSERT ON public.notificaciones
  FOR EACH ROW EXECUTE FUNCTION public.fn_notify_realtime();

DROP TRIGGER IF EXISTS trg_rt_ubicaciones ON public.ubicaciones_tiempo_real;
CREATE TRIGGER trg_rt_ubicaciones
  AFTER INSERT ON public.ubicaciones_tiempo_real
  FOR EACH ROW EXECUTE FUNCTION public.fn_notify_realtime();
