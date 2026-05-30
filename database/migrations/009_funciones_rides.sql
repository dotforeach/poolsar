-- =============================================================================
-- poolsar v0.1.0
-- Migration 011: Funciones auxiliares para rides
-- =============================================================================

-- Incrementar asientos ocupados al aceptar una solicitud
CREATE OR REPLACE FUNCTION public.incrementar_asientos_ocupados(
  p_ride_id   UUID,
  p_asientos  INT
) RETURNS void AS $$
BEGIN
  UPDATE public.rides
  SET asientos_ocupados = asientos_ocupados + p_asientos
  WHERE id = p_ride_id
    AND (asientos_ocupados + p_asientos) <= asientos_disponibles;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No hay suficientes asientos disponibles.'
      USING ERRCODE = 'P0001';
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Decrementar asientos al cancelar una solicitud aceptada
CREATE OR REPLACE FUNCTION public.decrementar_asientos_ocupados(
  p_ride_id  UUID,
  p_asientos INT
) RETURNS void AS $$
BEGIN
  UPDATE public.rides
  SET asientos_ocupados = GREATEST(0, asientos_ocupados - p_asientos)
  WHERE id = p_ride_id;
END;
$$ LANGUAGE plpgsql;

GRANT EXECUTE ON FUNCTION public.incrementar_asientos_ocupados TO authenticated;
GRANT EXECUTE ON FUNCTION public.decrementar_asientos_ocupados  TO authenticated;
