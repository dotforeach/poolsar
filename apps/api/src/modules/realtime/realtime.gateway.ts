// =============================================================================
// poolsar (monolito) — Gateway de tiempo real (Socket.IO)
// Sustituye a Supabase Realtime. Autoriza igual que las políticas RLS de antes:
//   · sos_alertas            → agente_policia, administrador y quien activó el SOS
//   · notificaciones         → solo su dueño
//   · ubicaciones_tiempo_real→ conductor del ride, sus pasajeros y agentes (ride:join)
// Cliente:
//   io(API_URL, { path: '/api/v1/realtime', auth: { token: accessToken } })
//   eventos: 'sos' | 'notificacion' | 'ubicacion' ({ op, new }) y 'resync'
//   'ride:join' { rideId } → ack { ok }, para seguir un ride
// =============================================================================
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket, MessageBody, OnGatewayInit, SubscribeMessage,
  WebSocketGateway, WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Subscription } from 'rxjs';
import { SupabaseRestClient } from '../../common/supabase-rest.client';
import { PgListenerService, RealtimeMessage } from './pg-listener.service';

export const REALTIME_PATH = '/api/v1/realtime';
const STAFF_SOS_ROLES = new Set(['agente_policia', 'administrador']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SocketData {
  authId: string;
  role: string;
  publicUserId: string | null;
  timer?: NodeJS.Timeout;
}

@Injectable()
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayInit, OnModuleDestroy {
  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly db: SupabaseRestClient;
  private sub?: Subscription;

  @WebSocketServer() server!: Server;

  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly listener: PgListenerService,
  ) {
    this.db = new SupabaseRestClient(config);
  }

  afterInit(server: Server): void {
    // Autenticación en el handshake: un token inválido ni siquiera conecta.
    server.use(async (socket, next) => {
      try {
        await this.authenticate(socket);
        next();
      } catch (e: any) {
        next(new Error(e?.message === 'jwt expired' ? 'token_expired' : 'unauthorized'));
      }
    });
    server.on('connection', (socket) => this.onConnection(socket));
    this.sub = this.listener.events$.subscribe((m) => this.dispatch(m));
  }

  onModuleDestroy(): void {
    this.sub?.unsubscribe();
  }

  private async authenticate(socket: Socket): Promise<void> {
    const token = (socket.handshake.auth?.['token'] as string | undefined)
      ?? (socket.handshake.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
    if (!token) throw new Error('missing token');

    const claims = await this.jwt.verifyAsync<Record<string, any>>(token, { algorithms: ['HS256'] });
    const role = claims['app_metadata']?.['user_role'] ?? claims['user_role'] ?? '';
    const { data: user } = await this.db.from('users').select('id').eq('auth_id', claims['sub']).single();

    const data: SocketData = { authId: claims['sub'], role, publicUserId: user?.id ?? null };
    // El socket vive más que el access token: se corta al expirar y el cliente
    // reconecta con uno renovado.
    const ms = claims['exp'] * 1000 - Date.now();
    data.timer = setTimeout(() => { socket.emit('token:expired'); socket.disconnect(true); }, Math.max(ms, 0));
    data.timer.unref();
    socket.data = data;
  }

  private onConnection(socket: Socket): void {
    const d = socket.data as SocketData;
    if (d.publicUserId) socket.join(`user:${d.publicUserId}`);
    if (STAFF_SOS_ROLES.has(d.role)) socket.join('staff:sos');
    socket.on('disconnect', () => d.timer && clearTimeout(d.timer));
  }

  @SubscribeMessage('ride:join')
  async joinRide(@ConnectedSocket() socket: Socket, @MessageBody() body: { rideId?: string }) {
    const rideId = body?.rideId;
    if (!rideId || !UUID.test(rideId)) return { ok: false, error: 'rideId inválido' };
    if (!(await this.canFollowRide(socket.data as SocketData, rideId))) return { ok: false, error: 'forbidden' };
    await socket.join(`ride:${rideId}`);
    return { ok: true };
  }

  @SubscribeMessage('ride:leave')
  async leaveRide(@ConnectedSocket() socket: Socket, @MessageBody() body: { rideId?: string }) {
    if (body?.rideId) await socket.leave(`ride:${body.rideId}`);
    return { ok: true };
  }

  /** Conductor del ride, pasajeros del ride y agentes de policía. */
  private async canFollowRide(d: SocketData, rideId: string): Promise<boolean> {
    if (d.role === 'agente_policia') return true;
    if (!d.publicUserId) return false;

    const { data: ride } = await this.db
      .from('rides').select('id, conductores(user_id)').eq('id', rideId).single();
    if (!ride) return false;
    if (ride.conductores?.user_id === d.publicUserId) return true;

    const { data: pasajero } = await this.db
      .from('pasajeros').select('id').eq('user_id', d.publicUserId).single();
    if (!pasajero) return false;
    const { data: rp } = await this.db
      .from('ride_pasajeros').select('id').eq('ride_id', rideId).eq('pasajero_id', pasajero.id).single();
    return !!rp;
  }

  private dispatch(m: RealtimeMessage): void {
    if (!this.server) return;
    if (m.type === 'resync') {
      this.server.emit('resync');
      return;
    }
    const payload = { op: m.op, new: m.new, truncated: m.truncated ?? false };
    switch (m.table) {
      case 'sos_alertas': {
        const rooms = ['staff:sos'];
        if (m.new['activado_por']) rooms.push(`user:${m.new['activado_por']}`);
        this.server.to(rooms).emit('sos', payload);
        break;
      }
      case 'notificaciones':
        if (m.new['user_id']) this.server.to(`user:${m.new['user_id']}`).emit('notificacion', payload);
        break;
      case 'ubicaciones_tiempo_real':
        if (m.new['ride_id']) this.server.to(`ride:${m.new['ride_id']}`).emit('ubicacion', payload);
        break;
    }
  }
}
