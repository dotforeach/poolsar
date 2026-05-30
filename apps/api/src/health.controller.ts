// =============================================================================
// poolsar v0.1.0 — Health Check endpoint
// GET /api/v1/health — usado por Docker HEALTHCHECK y load balancer
// =============================================================================
import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from './common/guards/auth.guard';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @Public()
  @ApiOperation({ summary: 'Health check — sin autenticación' })
  check() {
    return {
      status:    'ok',
      version:   '0.1.0',
      timestamp: new Date().toISOString(),
      uptime:    Math.floor(process.uptime()),
    };
  }
}
