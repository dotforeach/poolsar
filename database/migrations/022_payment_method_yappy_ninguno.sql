-- =============================================================================
-- poolsar — Migration 022: valores faltantes de payment_method
-- =============================================================================
-- El código inserta metodo_pago = 'yappy' (confirmación de pago Yappy) y
-- 'ninguno' (plan Free creado al registrarse), pero el enum solo tenía
-- stripe / mercadopago / efectivo y ambos INSERT fallaban.
-- =============================================================================
ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'yappy';
ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'ninguno';
