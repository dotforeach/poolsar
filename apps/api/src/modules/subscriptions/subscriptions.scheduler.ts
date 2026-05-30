import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0 — Tareas programadas (Cron Jobs)
// Ejecutadas por @nestjs/schedule sobre Cron.
// apps/api/src/modules/subscriptions/subscriptions.scheduler.ts
// =============================================================================
import { Injectable, Logger }  from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService }        from '@nestjs/config';

@Injectable()
export class SubscriptionsScheduler {
  private readonly logger   = new Logger(SubscriptionsScheduler.name);
  private readonly supabase: SupabaseRestClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  // ---------------------------------------------------------------------------
  // Día 1 de cada mes a las 08:00 — cobrar rides extra del plan Free
  // ---------------------------------------------------------------------------
 @Cron('0 8 1 * *', { name: 'cobrar-rides-extra' })
async cobrarRidesExtra(): Promise<void> {
  this.logger.log('Iniciando cobro de rides extra del mes anterior...');

  const mesAnterior = new Date();
  mesAnterior.setMonth(mesAnterior.getMonth() - 1);
  const mesCobro = new Date(mesAnterior.getFullYear(), mesAnterior.getMonth(), 1)
    .toISOString().split('T')[0]!;

  const { data: cobros, error } = await this.supabase
    .rpc('fn_cobros_pendientes_mes', { p_mes: mesCobro });

  if (error || !cobros?.length) {
    this.logger.log(`Sin rides extra pendientes para ${mesCobro}`);
    return;
  }

  this.logger.log(`${cobros.length} conductor(es) con rides extra — cobro manual vía Yappy pendiente.`);

  // Con Yappy no hay cobro automático recurrente — se registra para
  // facturación manual o notificación al conductor para que renueve.
  for (const cobro of cobros as {
    conductor_id: string; conductor_email: string;
    rides_extra: number; total_usd: number;
  }[]) {
    this.logger.log(
      `Pendiente: ${cobro.conductor_email} — $${cobro.total_usd.toFixed(2)} (${cobro.rides_extra} rides extra)`
    );

    // Notificar al conductor para que pague manualmente
    await this.supabase.from('notificaciones').insert({
      user_id: cobro.conductor_id,
      tipo:    'calificacion_recibida',
      titulo:  'Rides extra este mes',
      cuerpo:  `Usaste ${cobro.rides_extra} ride(s) extra este mes ($${cobro.total_usd.toFixed(2)}). Actualiza tu plan para el próximo mes.`,
      datos:   { tipo: 'cobro_extra', mes: mesCobro, total_usd: cobro.total_usd },
    });
  }

  this.logger.log('Proceso completado.');
}
  // ---------------------------------------------------------------------------
  // Cada día a las 00:05 — marcar suscripciones vencidas
  // ---------------------------------------------------------------------------
  @Cron('5 0 * * *', { name: 'vencer-suscripciones' })
  async vencerSuscripciones(): Promise<void> {
    const hoy = new Date().toISOString().split('T')[0]!;

    const { data, error } = await this.supabase
      .from('suscripciones')
      .update({ estado: 'vencida' })
      .eq('estado', 'activa')
      .lt('periodo_fin', hoy)
      .select('id, conductor_id');

    if (error) {
      this.logger.error('Error venciendo suscripciones:', error.message);
      return;
    }

    if (data && data.length > 0) {
      this.logger.log(`${data.length} suscripción(es) marcadas como vencidas.`);
    }
  }

  // ---------------------------------------------------------------------------
  // Cada día a las 09:00 — alertas de documentos por vencer (30 días)
  // ---------------------------------------------------------------------------
  @Cron('0 9 * * *', { name: 'alertas-documentos' })
  async alertarDocumentosProximos(): Promise<void> {
    const en30Dias = new Date();
    en30Dias.setDate(en30Dias.getDate() + 30);
    const fecha = en30Dias.toISOString().split('T')[0]!;
    const hoy   = new Date().toISOString().split('T')[0]!;

    // Documentos que vencen en los próximos 30 días
    const { data: docs } = await this.supabase
      .from('documentos_identidad')
      .select('id, tipo, fecha_vencimiento, user_id, users(full_name, email)')
      .eq('estado', 'aprobado')
      .lte('fecha_vencimiento', fecha)
      .gte('fecha_vencimiento', hoy);

    if (!docs?.length) return;

    this.logger.log(`Alertando ${docs.length} documento(s) próximos a vencer.`);

    for (const doc of docs) {
      const user = (doc as any).users as any;
      if (!user) continue;

      const vence = new Date(doc.fecha_vencimiento);
      const hoyD  = new Date();
      const dias  = Math.ceil((vence.getTime() - hoyD.getTime()) / (1000 * 60 * 60 * 24));

      // Crear notificación en la app
      await this.supabase.from('notificaciones').insert({
        user_id: doc.user_id,
        tipo:    'documento_vence',
        titulo:  `Documento por vencer: ${doc.tipo}`,
        cuerpo:  `Tu ${doc.tipo} vence en ${dias} día${dias !== 1 ? 's' : ''}. Actualízalo para seguir usando poolsar.`,
        datos:   { documento_id: doc.id, dias_restantes: dias },
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Cada día a las 09:30 — alertas de SOAT y revisión técnica por vencer
  // ---------------------------------------------------------------------------
  @Cron('30 9 * * *', { name: 'alertas-vehiculos' })
  async alertarVehiculosProximos(): Promise<void> {
    const en30Dias = new Date();
    en30Dias.setDate(en30Dias.getDate() + 30);
    const fecha = en30Dias.toISOString().split('T')[0]!;
    const hoy   = new Date().toISOString().split('T')[0]!;

    // Vehículos con SOAT próximo a vencer
    const { data: vehiculos } = await this.supabase
      .from('vehiculos')
      .select(`
        id, placa, marca, modelo,
        soat_vence, revision_tecnica_vence,
        conductores (user_id, users(full_name))
      `)
      .eq('activo', true)
      .or(`soat_vence.lte.${fecha},revision_tecnica_vence.lte.${fecha}`)
      .or(`soat_vence.gte.${hoy},revision_tecnica_vence.gte.${hoy}`);

    if (!vehiculos?.length) return;

    for (const v of vehiculos) {
      const conductor = (v as any).conductores as any;
      if (!conductor) continue;

      const userId = conductor['user_id'] as string;

      // SOAT
      if (v.soat_vence && v.soat_vence <= fecha && v.soat_vence >= hoy) {
        const dias = Math.ceil((new Date(v.soat_vence).getTime() - Date.now()) / 86_400_000);
        await this.supabase.from('notificaciones').insert({
          user_id: userId,
          tipo:    'documento_vence',
          titulo:  `SOAT vence en ${dias} día${dias !== 1 ? 's' : ''}`,
          cuerpo:  `El SOAT de tu ${v.marca} ${v.modelo} (${v.placa}) vence pronto. Renuévalo para seguir creando rides.`,
          datos:   { vehiculo_id: v.id, tipo_doc: 'soat' },
        });
      }

      // Revisión técnica
      if (v.revision_tecnica_vence && v.revision_tecnica_vence <= fecha && v.revision_tecnica_vence >= hoy) {
        const dias = Math.ceil((new Date(v.revision_tecnica_vence).getTime() - Date.now()) / 86_400_000);
        await this.supabase.from('notificaciones').insert({
          user_id: userId,
          tipo:    'documento_vence',
          titulo:  `Revisión técnica vence en ${dias} día${dias !== 1 ? 's' : ''}`,
          cuerpo:  `La revisión técnica de tu ${v.marca} ${v.modelo} (${v.placa}) vence pronto.`,
          datos:   { vehiculo_id: v.id, tipo_doc: 'revision_tecnica' },
        });
      }
    }

    this.logger.log(`Alertas de vehículos enviadas: ${vehiculos.length}`);
  }

  // ---------------------------------------------------------------------------
  // Cada hora — limpiar ubicaciones GPS de más de 24h
  // ---------------------------------------------------------------------------
  @Cron(CronExpression.EVERY_HOUR, { name: 'limpiar-ubicaciones' })
  async limpiarUbicacionesAntiguas(): Promise<void> {
    const { error } = await this.supabase.rpc('fn_limpiar_ubicaciones_antiguas');
    if (error) {
      this.logger.error('Error limpiando ubicaciones antiguas:', error.message);
    }
  }

  // ---------------------------------------------------------------------------
  // Lunes a las 08:00 — resumen semanal para administradores
  // ---------------------------------------------------------------------------
  @Cron('0 8 * * 1', { name: 'resumen-semanal-admin' })
  async resumenSemanal(): Promise<void> {
    const haceSieteDias = new Date();
    haceSieteDias.setDate(haceSieteDias.getDate() - 7);
    const desde = haceSieteDias.toISOString();

    const [rides, sos, nuevosUsuarios, ingresos] = await Promise.all([
      this.supabase
        .from('rides')
        .select('id', { count: 'exact', head: true })
        .eq('estado', 'completado')
        .gte('completado_en', desde),
      this.supabase
        .from('sos_alertas')
        .select('id', { count: 'exact', head: true })
        .gte('activado_en', desde),
      this.supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', desde),
      this.supabase
        .from('pagos')
        .select('monto')
        .eq('estado', 'completado')
        .gte('created_at', desde),
    ]);

    const totalIngresos = (ingresos.data ?? [])
      .reduce((s: number, p: { monto: number }) => s + Number(p.monto), 0);

    this.logger.log(
      `Resumen semanal — Rides: ${rides.count}, SOS: ${sos.count}, ` +
      `Nuevos usuarios: ${nuevosUsuarios.count}, Ingresos: $${totalIngresos.toFixed(2)}`
    );

    // Notificar a administradores activos
    const { data: admins } = await this.supabase
      .from('users')
      .select('id')
      .eq('role', 'administrador')
      .eq('account_status', 'activo');

    for (const admin of admins ?? []) {
      await this.supabase.from('notificaciones').insert({
        user_id: admin.id,
        tipo:    'calificacion_recibida', // Reutilizamos tipo genérico
        titulo:  'Resumen semanal poolsar',
        cuerpo:  `Esta semana: ${rides.count} rides, ${sos.count} SOSs, ${nuevosUsuarios.count} nuevos usuarios, $${totalIngresos.toFixed(2)} en ingresos.`,
      });
    }
  }
}
