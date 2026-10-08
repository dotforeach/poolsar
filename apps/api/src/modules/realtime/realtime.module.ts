import { INestApplicationContext, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { PgListenerService } from './pg-listener.service';
import { REALTIME_PATH, RealtimeGateway } from './realtime.gateway';

/** Adaptador Socket.IO con la ruta y el CORS de la API (se registra en main.ts). */
export class RealtimeAdapter extends IoAdapter {
  constructor(app: INestApplicationContext, private readonly origins: string[]) {
    super(app);
  }
  override createIOServer(port: number, options?: any) {
    return super.createIOServer(port, {
      ...options,
      path: REALTIME_PATH,
      cors: { origin: this.origins, credentials: true },
    });
  }
}

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({ secret: c.getOrThrow<string>('JWT_SECRET') }),
    }),
  ],
  providers: [PgListenerService, RealtimeGateway],
  exports: [PgListenerService],
})
export class RealtimeModule {}
