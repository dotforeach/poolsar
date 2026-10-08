// Las colas de Bull deben usar el Redis configurado (REDIS_URL), no localhost:6379.
// Requiere Redis (docker compose up -d): usa la db 9 para no mezclarse con otros datos.
//   TEST_REDIS_URL=redis://localhost:6380/9 pnpm --filter @poolsar/api test -- bull.integration
import { BullModule, InjectQueue, Process, Processor } from '@nestjs/bull';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { bullRootOptions } from './redis.config';

const url = process.env['TEST_REDIS_URL'];
const suite = url ? describe : describe.skip;

const recibidos: string[] = [];

@Processor('prueba-redis-config')
class Procesador {
  @Process('saludo')
  async saludo(job: { data: { texto: string } }) { recibidos.push(job.data.texto); }
}

@Injectable()
class Productor {
  constructor(@InjectQueue('prueba-redis-config') readonly cola: any) {}
}

suite('Bull usa REDIS_URL', () => {
  it('encola y procesa contra el Redis configurado (con contraseña/db de la URL)', async () => {
    process.env['REDIS_URL'] = url;
    const mod = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        BullModule.forRootAsync({ inject: [ConfigService], useFactory: (c: ConfigService) => bullRootOptions(c) }),
        BullModule.registerQueue({ name: 'prueba-redis-config' }),
      ],
      providers: [Procesador, Productor],
    }).compile();
    await mod.init();
    try {
      const cola = mod.get(Productor).cola;
      // La conexión efectiva de la cola es la de REDIS_URL
      const esperado = new URL(url!);
      expect(cola.client.options.host).toBe(esperado.hostname);
      expect(cola.client.options.port).toBe(Number(esperado.port || 6379));
      expect(cola.client.options.db).toBe(Number(esperado.pathname.slice(1) || 0));

      await cola.add('saludo', { texto: 'hola-redis' });
      for (let i = 0; i < 40 && !recibidos.length; i++) await new Promise((r) => setTimeout(r, 100));
      expect(recibidos).toEqual(['hola-redis']);
      await cola.obliterate({ force: true });
    } finally {
      await mod.close();
    }
  }, 15000);
});
