// =============================================================================
// poolsar v0.1.0 — Nota de implementación: solicitarRide
// Este método es llamado desde el endpoint POST /rides/:id/solicitar
// Está implementado en rides.module.ts en RidesService.
// Esta nota documenta la lógica para referencia.
// =============================================================================

/*
  LÓGICA COMPLETA DE solicitarRide:

  async solicitarRide(
    rideId:    string,
    pasajeroUserId: string,
    dto:       RequestRideDto,
  ) {
    // 1. Obtener perfil del pasajero
    const { data: user } = await this.supabase
      .from('users').select('id, account_status').eq('auth_id', pasajeroUserId).single();
    if (!user || user.account_status !== 'activo')
      throw new BadRequestException('Cuenta no activa.');

    const { data: pasajero } = await this.supabase
      .from('pasajeros').select('id').eq('user_id', user.id).single();
    if (!pasajero) throw new NotFoundException('Perfil de pasajero no encontrado.');

    // 2. Verificar que el ride existe y tiene espacio
    const { data: ride } = await this.supabase
      .from('rides')
      .select('id, estado, asientos_disponibles, asientos_ocupados, conductor_id, solo_mujeres')
      .eq('id', rideId).single();

    if (!ride) throw new NotFoundException('Ride no encontrado.');
    if (ride.estado !== 'publicado')
      throw new BadRequestException('Este ride no está disponible.');
    if ((ride.asientos_ocupados + (dto.asientos ?? 1)) > ride.asientos_disponibles)
      throw new BadRequestException('No hay suficientes asientos disponibles.');

    // 3. Verificar que no haya solicitud previa del mismo pasajero
    const { data: existente } = await this.supabase
      .from('ride_solicitudes')
      .select('id, estado')
      .eq('ride_id', rideId)
      .eq('pasajero_id', pasajero.id)
      .neq('estado', 'rechazada')
      .single();

    if (existente) throw new BadRequestException('Ya tienes una solicitud activa para este ride.');

    // 4. Crear la solicitud
    const { data, error } = await this.supabase
      .from('ride_solicitudes')
      .insert({
        ride_id:    rideId,
        pasajero_id: pasajero.id,
        asientos:   dto.asientos ?? 1,
        mensaje:    dto.mensaje ?? null,
        estado:     'pendiente',
      })
      .select()
      .single();

    if (error) throw new BadRequestException('Error creando la solicitud.');

    // 5. Notificar al conductor via Ntfy (async, no bloquea)
    // Esto se haría con NotificationsService inyectado

    return data;
  }
*/

export {};
