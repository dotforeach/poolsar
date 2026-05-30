// =============================================================================
// poolsar v0.1.0 — Endpoints faltantes del módulo Rides
// Agregar estos métodos a RidesService y RidesController en rides.module.ts
// =============================================================================

// ── En RidesService, agregar estos 3 métodos ──────────────────────────────

/*
  async getSolicitudes(rideId: string, conductorUserId: string) {
    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', conductorUserId).single();
    if (!conductor) throw new NotFoundException('Conductor no encontrado.');

    const { data } = await this.supabase
      .from('ride_solicitudes')
      .select(`
        id, asientos, estado, mensaje, created_at,
        pasajero:pasajeros (
          id,
          users (id, full_name, avatar_url, phone)
        )
      `)
      .eq('ride_id', rideId)
      .order('created_at', { ascending: true });

    return data ?? [];
  },

  async responderSolicitud(
    solicitudId: string,
    conductorUserId: string,
    estado: 'aceptada' | 'rechazada',
  ) {
    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', conductorUserId).single();

    // Verificar que la solicitud pertenece a un ride del conductor
    const { data: solicitud } = await this.supabase
      .from('ride_solicitudes')
      .select('id, ride_id, pasajero_id, asientos, rides(conductor_id)')
      .eq('id', solicitudId)
      .single();

    if (!solicitud || (solicitud.rides as Record<string,string>)?.conductor_id !== conductor?.id) {
      throw new NotFoundException('Solicitud no encontrada.');
    }

    const { data, error } = await this.supabase
      .from('ride_solicitudes')
      .update({ estado, respondido_en: new Date().toISOString() })
      .eq('id', solicitudId)
      .select()
      .single();

    if (error) throw new NotFoundException('Error actualizando solicitud.');

    // Si se acepta: crear registro en ride_pasajeros e incrementar ocupados
    if (estado === 'aceptada') {
      await this.supabase.from('ride_pasajeros').insert({
        ride_id:     solicitud.ride_id,
        pasajero_id: solicitud.pasajero_id,
        solicitud_id: solicitudId,
        asientos:    solicitud.asientos,
      });
      await this.supabase.rpc('incrementar_asientos_ocupados', {
        p_ride_id: solicitud.ride_id,
        p_asientos: solicitud.asientos,
      });
    }

    return data;
  },

  async confirmarPin(rideId: string, pasajeroUserId: string, pin: string) {
    const { data: ride } = await this.supabase
      .from('rides')
      .select('pin_verificacion, estado')
      .eq('id', rideId)
      .single();

    if (!ride) throw new NotFoundException('Ride no encontrado.');
    if (ride.pin_verificacion !== pin) throw new BadRequestException('PIN incorrecto.');

    const { data: pasajero } = await this.supabase
      .from('pasajeros').select('id').eq('user_id', pasajeroUserId).single();

    await this.supabase
      .from('ride_pasajeros')
      .update({ abordado: true, abordado_en: new Date().toISOString() })
      .eq('ride_id', rideId)
      .eq('pasajero_id', pasajero?.id);

    return { message: 'Abordaje confirmado exitosamente.' };
  },
*/

// ── En RidesController, agregar estos 3 endpoints ─────────────────────────

/*
  @Get(':id/solicitudes')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Ver solicitudes de un ride (conductor)' })
  getSolicitudes(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.ridesService.getSolicitudes(id, user.sub);
  }

  @Patch('solicitudes/:id')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Aceptar o rechazar solicitud de pasajero' })
  responderSolicitud(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { estado: 'aceptada' | 'rechazada' },
  ) {
    return this.ridesService.responderSolicitud(id, user.sub, body.estado);
  }

  @Post(':id/confirmar-pin')
  @RequireRoles('pasajero')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmar PIN de abordaje (pasajero)' })
  confirmarPin(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { pin: string },
  ) {
    return this.ridesService.confirmarPin(id, user.sub, body.pin);
  }
*/

// ── Migration SQL adicional: función para incrementar asientos ─────────────

/*
  CREATE OR REPLACE FUNCTION public.incrementar_asientos_ocupados(
    p_ride_id  UUID,
    p_asientos INT
  ) RETURNS void AS $$
  BEGIN
    UPDATE public.rides
    SET asientos_ocupados = asientos_ocupados + p_asientos
    WHERE id = p_ride_id
      AND asientos_ocupados + p_asientos <= asientos_disponibles;
  END;
  $$ LANGUAGE plpgsql;
*/

export {};
