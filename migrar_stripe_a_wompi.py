#!/usr/bin/env python3
"""
poolsar — Migración Stripe → Wompi Panamá
==========================================
Ejecutar desde cualquier directorio:
  python3 migrar_stripe_a_wompi.py

Qué hace:
  1. Actualiza .env — reemplaza variables STRIPE_* por WOMPI_*
  2. Actualiza planes.module.ts — reemplaza lógica de Stripe por Wompi API
  3. Actualiza subscriptions.module.ts — reemplaza webhook de Stripe por Wompi
  4. Actualiza package.json — elimina dependencia stripe
"""

import os
import re
import json

BASE = '/home/neox/Documents/freelance/atheneox/poolsar/poolsar_v0.1.0_4/poolsar_v0.1.0'
API  = f'{BASE}/apps/api'

# =============================================================================
# 1. ACTUALIZAR .ENV
# =============================================================================
def actualizar_env():
    fpath = f'{BASE}/.env'
    content = open(fpath).read()

    # Eliminar variables de Stripe
    content = re.sub(r'\n# Stripe.*?\n', '\n# Wompi (Pasarela de pagos Panamá)\n', content)
    content = re.sub(r'STRIPE_SECRET_KEY=.*\n', '', content)
    content = re.sub(r'STRIPE_WEBHOOK_SECRET=.*\n', '', content)
    content = re.sub(r'STRIPE_PRICE_BASICO=.*\n', '', content)
    content = re.sub(r'STRIPE_PRICE_PRO=.*\n', '', content)

    # Agregar variables de Wompi si no existen
    if 'WOMPI_PUBLIC_KEY' not in content:
        content += """
# Wompi (Pasarela de pagos Panamá — https://wompi.com/es/pa/)
# Obtén tus llaves en: https://dashboard.wompi.co/developers
WOMPI_PUBLIC_KEY=pub_test_REEMPLAZAR_CON_TU_LLAVE_PUBLICA
WOMPI_PRIVATE_KEY=prv_test_REEMPLAZAR_CON_TU_LLAVE_PRIVADA
WOMPI_EVENTS_SECRET=REEMPLAZAR_CON_TU_SECRET_DE_EVENTOS
WOMPI_BASE_URL=https://sandbox.wompi.co/v1
# En producción cambiar a: https://production.wompi.co/v1
"""

    open(fpath, 'w').write(content)
    print('✅ .env actualizado')


# =============================================================================
# 2. ACTUALIZAR PLANES.MODULE.TS
# =============================================================================
def actualizar_planes():
    fpath = f'{API}/src/modules/planes/planes.module.ts'
    content = open(fpath).read()

    # Eliminar import de Stripe
    content = re.sub(r"import Stripe\s+from 'stripe';\n", '', content)

    # Eliminar declaración del cliente Stripe
    content = re.sub(r"\s*private readonly stripe:\s*Stripe;\n", '\n', content)

    # Eliminar inicialización de Stripe en constructor
    content = re.sub(
        r"\s*this\.stripe = new Stripe\([^;]+\);\n",
        '\n',
        content
    )

    # Reemplazar el método upgradePlan completo
    old_upgrade = re.search(
        r'// Upgrade de plan.*?return \{ checkoutUrl: session\.url! \};.*?\}',
        content, re.DOTALL
    )

    new_upgrade = '''// Upgrade de plan — crea transacción en Wompi
  async upgradePlan(conductorAuthId: string, nuevoPlan: PlanTipo): Promise<{ checkoutUrl: string }> {
    const { data: conductor } = await this.supabase
      .from('conductores')
      .select('id')
      .eq('user_id', (await this.supabase
        .from('users').select('id').eq('auth_id', conductorAuthId).single()
      ).data?.id)
      .single();

    const planConfig = PLAN_CONFIG[nuevoPlan];
    if (!planConfig || planConfig.precioUsd === 0) {
      throw new BadRequestException('No se puede hacer checkout para plan gratuito.');
    }

    const wompiBaseUrl  = this.config.getOrThrow('WOMPI_BASE_URL');
    const wompiPubKey   = this.config.getOrThrow('WOMPI_PUBLIC_KEY');
    const wompiPrivKey  = this.config.getOrThrow('WOMPI_PRIVATE_KEY');

    // 1. Obtener token de aceptación (requerido por Wompi)
    const merchantRes = await fetch(`${wompiBaseUrl}/merchants/${wompiPubKey}`);
    if (!merchantRes.ok) throw new BadRequestException('Error conectando con Wompi.');
    const merchant = await merchantRes.json() as any;
    const acceptanceToken = merchant.data?.presigned_acceptance?.acceptance_token;
    if (!acceptanceToken) throw new BadRequestException('No se pudo obtener token de aceptación de Wompi.');

    // 2. Crear transacción en Wompi
    const reference = `poolsar_${nuevoPlan}_${conductor?.id?.slice(0,8)}_${Date.now()}`;
    const amountCents = planConfig.precioUsd * 100; // Wompi usa centavos

    const txRes = await fetch(`${wompiBaseUrl}/payment_links`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${wompiPrivKey}`,
      },
      body: JSON.stringify({
        name:         `poolsar Plan ${nuevoPlan}`,
        description:  `Suscripción mensual Plan ${nuevoPlan} — poolsar`,
        single_use:   true,
        currency:     'USD',
        amount_in_cents: amountCents,
        redirect_url: `${this.config.get('WEB_ADMIN_URL', 'http://localhost:3010')}/planes/confirmacion?plan=${nuevoPlan}`,
        customer_data: {
          customer_references: [
            { label: 'conductor_id', is_required: true }
          ]
        },
      }),
    });

    if (!txRes.ok) {
      let errMsg = 'Error creando link de pago en Wompi.';
      try {
        const errData = await txRes.json() as any;
        errMsg = errData?.error?.messages?.join(', ') || errMsg;
      } catch {}
      throw new BadRequestException(errMsg);
    }

    const txData = await txRes.json() as any;
    const checkoutUrl = `https://checkout.wompi.co/l/${txData.data?.id}`;

    return { checkoutUrl };
  }'''

    if old_upgrade:
        content = content[:old_upgrade.start()] + new_upgrade + content[old_upgrade.end():]
    else:
        print('⚠️  No se encontró el método upgradePlan — busca manualmente')

    # Eliminar stripePriceId references
    content = re.sub(r"\s*stripePriceId[^;]*;\n", '\n', content)

    open(fpath, 'w').write(content)
    print('✅ planes.module.ts actualizado')


# =============================================================================
# 3. ACTUALIZAR SUBSCRIPTIONS.MODULE.TS
# =============================================================================
def actualizar_subscriptions():
    fpath = f'{API}/src/modules/subscriptions/subscriptions.module.ts'
    if not os.path.exists(fpath):
        print('⚠️  subscriptions.module.ts no encontrado, omitiendo')
        return

    content = open(fpath).read()

    # Reemplazar import de Stripe
    content = re.sub(r"import Stripe\s+from 'stripe';\n", '', content)
    content = re.sub(r"\s*private readonly stripe:\s*Stripe;\n", '\n', content)
    content = re.sub(r"\s*this\.stripe = new Stripe\([^;]+\);\n", '\n', content)

    # Reemplazar handler del webhook de Stripe por Wompi
    old_webhook = "async handleStripeWebhook"
    new_webhook = """async handleWompiWebhook(
    payload: any,
    signature: string,
  ) {
    // Verificar firma del evento Wompi
    const eventsSecret = this.config.getOrThrow('WOMPI_EVENTS_SECRET');
    const crypto = require('crypto');
    const expectedSig = crypto
      .createHmac('sha256', eventsSecret)
      .update(JSON.stringify(payload))
      .digest('hex');

    if (signature !== expectedSig) {
      throw new Error('Firma de webhook Wompi inválida.');
    }

    const event = payload;
    this.logger.log(`Wompi webhook: ${event.event} — ref: ${event.data?.transaction?.reference}`);

    if (event.event === 'transaction.updated') {
      const tx = event.data?.transaction;
      if (!tx) return;

      if (tx.status === 'APPROVED') {
        // Extraer conductor_id de la referencia: poolsar_{plan}_{conductorId}_{ts}
        const parts = (tx.reference as string).split('_');
        const planTipo = parts[1] as string;
        const conductorIdPartial = parts[2] as string;

        this.logger.log(`Pago aprobado — plan: ${planTipo}, conductor: ${conductorIdPartial}`);

        // Actualizar suscripción en DB
        const { data: conductor } = await this.supabase
          .from('conductores')
          .select('id')
          .ilike('id', `${conductorIdPartial}%`)
          .single();

        if (conductor) {
          const RIDES: Record<string, number> = { free: 8, basico: 60, pro: 150, equipo: 300, empresa: 999 };
          const PRECIO: Record<string, number> = { free: 0, basico: 30, pro: 60, equipo: 120, empresa: 299 };
          const now = new Date();
          const fin = new Date(now.getFullYear(), now.getMonth() + 1, 0);

          await this.supabase.from('suscripciones').upsert({
            conductor_id:      conductor.id,
            plan_tipo:         planTipo,
            rides_disponibles: RIDES[planTipo] ?? 60,
            rides_usados:      0,
            periodo_inicio:    now.toISOString().split('T')[0],
            periodo_fin:       fin.toISOString().split('T')[0],
            estado:            'activa',
            metodo_pago:       'wompi',
            monto:             PRECIO[planTipo] ?? 0,
            wompi_transaction_id: tx.id,
          });

          this.logger.log(`Suscripción actualizada a ${planTipo} para conductor ${conductor.id}`);
        }
      } else if (tx.status === 'DECLINED' || tx.status === 'ERROR') {
        this.logger.warn(`Pago rechazado/error — ref: ${tx.reference}, status: ${tx.status}`);
      }
    }

    return { received: true };
  }

  // Alias para compatibilidad
  async handleStripeWebhook"""

    content = content.replace(old_webhook, new_webhook)

    # Actualizar el endpoint del webhook en el controller
    content = content.replace(
        "webhook/stripe",
        "webhook/wompi"
    )

    open(fpath, 'w').write(content)
    print('✅ subscriptions.module.ts actualizado')


# =============================================================================
# 4. ACTUALIZAR PACKAGE.JSON — eliminar stripe
# =============================================================================
def actualizar_package():
    fpath = f'{API}/package.json'
    pkg = json.load(open(fpath))

    if 'stripe' in pkg.get('dependencies', {}):
        del pkg['dependencies']['stripe']
        json.dump(pkg, open(fpath, 'w'), indent=2)
        print('✅ package.json — dependencia stripe eliminada')
    else:
        print('ℹ️  stripe no estaba en package.json')


# =============================================================================
# 5. AGREGAR WOMPI_* AL DOCKER-COMPOSE ENV
# =============================================================================
def actualizar_docker_compose():
    # Buscar docker-compose.yml
    for candidate in [
        f'{BASE}/infra/docker/docker-compose.yml',
        f'{BASE}/docker-compose.yml',
    ]:
        if os.path.exists(candidate):
            content = open(candidate).read()
            if 'STRIPE_SECRET_KEY' in content:
                content = content.replace(
                    'STRIPE_SECRET_KEY',
                    'WOMPI_PRIVATE_KEY'
                )
                content = re.sub(r'STRIPE_WEBHOOK_SECRET:[^\n]*\n', '', content)
                content = re.sub(r'STRIPE_PRICE_[A-Z]+:[^\n]*\n', '', content)
                open(candidate, 'w').write(content)
                print(f'✅ docker-compose.yml actualizado ({candidate})')
            return
    print('ℹ️  docker-compose.yml no encontrado, omitiendo')


# =============================================================================
# MAIN
# =============================================================================
if __name__ == '__main__':
    print('=' * 60)
    print(' poolsar — Migración Stripe → Wompi Panamá')
    print('=' * 60)
    print()

    actualizar_env()
    actualizar_planes()
    actualizar_subscriptions()
    actualizar_package()
    actualizar_docker_compose()

    print()
    print('=' * 60)
    print(' ✅ Migración completada')
    print()
    print(' Próximos pasos:')
    print('   1. Crear cuenta en https://wompi.com/es/pa/')
    print('   2. Obtener llaves en Dashboard → Desarrolladores')
    print('   3. Actualizar .env con tus llaves reales:')
    print('      WOMPI_PUBLIC_KEY=pub_test_...')
    print('      WOMPI_PRIVATE_KEY=prv_test_...')
    print('      WOMPI_EVENTS_SECRET=...')
    print('   4. Configurar webhook en Dashboard Wompi:')
    print('      URL: https://tu-dominio.com/api/v1/subscriptions/webhook/wompi')
    print('   5. Compilar y probar:')
    print('      cd apps/api && rm -rf dist && tsc -p tsconfig.json')
    print('=' * 60)
