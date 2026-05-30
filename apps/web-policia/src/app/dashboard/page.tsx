'use client';
// =============================================================================
// poolsar v0.2.2 — Dashboard Policía: Centro de Comando SOS
// Cambios respecto a v0.1:
//   - actualizarEstado usa PATCH /api/v1/sos/:id (pasa por audit log)
//     en lugar de UPDATE directo a Supabase
//   - Reconexión automática del canal Realtime si se desconecta
//   - Feedback visible al agente cuando el audio es bloqueado por el browser
//   - Botón para desbloquear audio manualmente (requiere gesto del usuario)
// =============================================================================
import { useEffect, useState, useCallback, useRef } from 'react';
import dynamic   from 'next/dynamic';
import { createClient } from '@supabase/supabase-js';
import type { SosAlerta } from '@poolsar/types';

const MapaSos = dynamic(() => import('../../components/MapaSos'), { ssr: false });

function getSupabaseClient() {
  const token = typeof document !== 'undefined'
    ? document.cookie.split('; ').find(r => r.startsWith('sb-access-token='))?.split('=')[1]
    : undefined;

  return createClient(
    process.env['NEXT_PUBLIC_SUPABASE_URL']!,
    process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
    {
      global: {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
    }
  );
}

const supabase = getSupabaseClient();

type FiltroEstado = 'activo' | 'atendido' | 'todos';

function getToken(): string {
  return document.cookie
    .split('; ')
    .find(r => r.startsWith('sb-access-token='))
    ?.split('=')[1] ?? '';
}

async function patchSos(id: string, estado: string, notasAtencion?: string) {
  const res = await fetch(`/api/v1/sos/${id}`, {
    method:  'PATCH',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${getToken()}`,
    },
    body: JSON.stringify({ estado, notasAtencion }),
  });
  if (!res.ok) throw new Error(`Error actualizando SOS: ${res.status}`);
  return res.json();
}

function mapSosAlerta(row: Record<string, unknown>): SosAlerta {
  return {
    id:                  row['id']                  as string,
    activadoPor:         row['activado_por']         as string,
    activadoPorRol:      row['activado_por_rol']     as SosAlerta['activadoPorRol'],
    rideId:              row['ride_id']              as string | null,
    lat:                 Number(row['lat']),
    lng:                 Number(row['lng']),
    direccionAproximada: row['direccion_aproximada'] as string | null,
    prioridad:           (row['prioridad'] ?? 'media') as SosAlerta['prioridad'],
    estado:              row['estado']               as SosAlerta['estado'],
    afectadoNombre:      (row['afectado_nombre'] ?? '') as string,
    afectadoTelefono:    row['afectado_telefono']    as string | null,
    afectadoFotoUrl:     row['afectado_foto_url']    as string | null,
    vehiculoPlaca:       row['vehiculo_placa']       as string | null,
    vehiculoMarca:       row['vehiculo_marca']       as string | null,
    vehiculoModelo:      row['vehiculo_modelo']      as string | null,
    vehiculoColor:       row['vehiculo_color']       as string | null,
    atendidoPor:         row['atendido_por']         as string | null,
    atendidoEn:          row['atendido_en']          as string | null,
    notasAtencion:       row['notas_atencion']       as string | null,
    cerradoEn:           row['cerrado_en']           as string | null,
    activadoEn:          row['activado_en']          as string,
    contactoNotificado:  Boolean(row['contacto_notificado']),
    smsEnviado:          Boolean(row['sms_enviado']),
  };
}

function useAlertasSos() {
  const [alertas,  setAlertas]  = useState<SosAlerta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [realtimeOk, setRealtimeOk] = useState(true);
  const audioRef   = useRef<HTMLAudioElement | null>(null);
  const [audioBloqueado, setAudioBloqueado] = useState(false);

  const cargarAlertas = useCallback(async () => {
    const { data } = await supabase
      .from('sos_alertas')
      .select('*')
      .in('estado', ['activo', 'atendido'])
      .order('activado_en', { ascending: false })
      .limit(50);
    setAlertas((data ?? []).map(mapSosAlerta));
    setCargando(false);
  }, []);

  const reproducirAlerta = useCallback(() => {
    if (!audioRef.current) return;
    audioRef.current.play().catch(() => {
      setAudioBloqueado(true);
    });
  }, []);

  useEffect(() => {
    cargarAlertas();

    let channel = supabase
      .channel('sos-policia')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'sos_alertas' },
        (payload) => {
          setAlertas(prev => [mapSosAlerta(payload.new as Record<string, unknown>), ...prev]);
          reproducirAlerta();
        },
      )
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'sos_alertas' },
        (payload) => {
          const actualizada = mapSosAlerta(payload.new as Record<string, unknown>);
          setAlertas(prev => prev.map(a => a.id === actualizada.id ? actualizada : a));
        },
      )
      .on('system', {}, (status) => {
        setRealtimeOk(status.event === 'connected' || status.event === 'subscribed');
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeOk(true);
      });

    // Reconexión automática cada 30s si el canal se desconecta
    const reconexion = setInterval(() => {
      if (channel.state === 'closed' || channel.state === 'errored') {
        supabase.removeChannel(channel);
        channel = supabase
          .channel('sos-policia-reconexion-' + Date.now())
          .on('postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'sos_alertas' },
            (payload) => {
              setAlertas(prev => [mapSosAlerta(payload.new as Record<string, unknown>), ...prev]);
              reproducirAlerta();
            },
          )
          .on('postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'sos_alertas' },
            (payload) => {
              const actualizada = mapSosAlerta(payload.new as Record<string, unknown>);
              setAlertas(prev => prev.map(a => a.id === actualizada.id ? actualizada : a));
            },
          )
          .subscribe();
        cargarAlertas();
        setRealtimeOk(true);
      }
    }, 30_000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(reconexion);
    };
  }, [cargarAlertas, reproducirAlerta]);

  return { alertas, cargando, audioRef, realtimeOk, audioBloqueado, setAudioBloqueado };
}

function TarjetaAlerta({
  alerta, seleccionada, onSeleccionar, onAtender, onFalsa,
}: {
  alerta: SosAlerta; seleccionada: boolean;
  onSeleccionar: () => void;
  onAtender: (id: string) => void;
  onFalsa:   (id: string) => void;
}) {
  const mins   = Math.floor((Date.now() - new Date(alerta.activadoEn).getTime()) / 60000);
  const activa = alerta.estado === 'activo';

  return (
    <div
      onClick={onSeleccionar}
      className={`rounded-xl border p-4 cursor-pointer transition-all space-y-3 ${
        seleccionada
          ? 'border-red-400 bg-red-50 shadow-md'
          : activa
          ? 'border-red-200 bg-white hover:border-red-300'
          : 'border-gray-200 bg-gray-50 hover:border-gray-300'
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {activa && <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />}
          <span className={`text-xs font-semibold uppercase tracking-wide ${activa ? 'text-red-600' : 'text-gray-500'}`}>
            {alerta.estado.replace('_', ' ')}
          </span>
        </div>
        <span className="text-xs text-gray-400">hace {mins}min</span>
      </div>

      <div className="flex items-center gap-3">
        {alerta.afectadoFotoUrl ? (
          <img src={alerta.afectadoFotoUrl} alt="" className="w-12 h-12 rounded-full object-cover flex-shrink-0" />
        ) : (
          <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-bold text-lg flex-shrink-0">
            {alerta.afectadoNombre.charAt(0)}
          </div>
        )}
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 truncate">{alerta.afectadoNombre}</p>
          <p className="text-xs text-gray-500 capitalize">{alerta.activadoPorRol.replace('_', ' ')}</p>
        </div>
      </div>

      {alerta.vehiculoPlaca && (
        <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          <p className="font-mono font-bold text-amber-900 text-xl leading-none">{alerta.vehiculoPlaca}</p>
          <p className="text-xs text-amber-700 mt-0.5">
            {alerta.vehiculoColor} {alerta.vehiculoMarca} {alerta.vehiculoModelo}
          </p>
        </div>
      )}

      <p className="text-xs text-gray-600 leading-relaxed">
        📍 {alerta.direccionAproximada ?? `${Number(alerta.lat).toFixed(5)}, ${Number(alerta.lng).toFixed(5)}`}
      </p>

      {activa && (
        <div className="flex gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
          {alerta.afectadoTelefono && (
            <a href={`tel:${alerta.afectadoTelefono}`}
              className="flex-1 text-center text-sm font-semibold bg-green-600 text-white rounded-lg py-2 hover:bg-green-700">
              📞 Llamar
            </a>
          )}
          <button onClick={() => onAtender(alerta.id)}
            className="flex-1 text-sm font-semibold bg-blue-600 text-white rounded-lg py-2 hover:bg-blue-700">
            ✓ Atendido
          </button>
          <button onClick={() => onFalsa(alerta.id)}
            className="text-sm font-semibold text-gray-500 border border-gray-200 rounded-lg px-3 py-2 hover:bg-gray-50">
            Falsa
          </button>
        </div>
      )}

      {alerta.notasAtencion && (
        <p className="text-xs text-gray-500 italic">Nota: {alerta.notasAtencion}</p>
      )}
    </div>
  );
}

function HistorialIncidentes({ alertas }: { alertas: SosAlerta[] }) {
  const cerradas = alertas.filter(a => a.estado !== 'activo');
  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="p-4 border-b border-gray-100">
        <h3 className="font-semibold text-gray-900">Historial de incidentes</h3>
        <p className="text-xs text-gray-500 mt-0.5">{cerradas.length} alertas cerradas</p>
      </div>
      <div className="divide-y divide-gray-50">
        {cerradas.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-6">Sin historial todavía.</p>
        )}
        {cerradas.map((a) => (
          <div key={a.id} className="p-4 flex items-center justify-between">
            <div>
              <p className="font-medium text-sm text-gray-900">{a.afectadoNombre}</p>
              <p className="text-xs text-gray-500 mt-0.5">
                {new Date(a.activadoEn).toLocaleString('es')}
                {a.vehiculoPlaca ? ` · ${a.vehiculoPlaca}` : ''}
              </p>
            </div>
            <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
              a.estado === 'atendido'     ? 'bg-green-100 text-green-700' :
              a.estado === 'falsa_alarma' ? 'bg-gray-100 text-gray-500' :
              'bg-blue-100 text-blue-700'
            }`}>
              {a.estado.replace('_', ' ')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardPolicia() {
  const { alertas, cargando, audioRef, realtimeOk, audioBloqueado, setAudioBloqueado } = useAlertasSos();
  const [seleccionada, setSeleccionada] = useState<SosAlerta | null>(null);
  const [filtro,  setFiltro]  = useState<FiltroEstado>('activo');
  const [tab,     setTab]     = useState<'mapa' | 'historial'>('mapa');
  const [error,   setError]   = useState('');

  const alertasFiltradas = alertas.filter(a =>
    filtro === 'todos' ? true : a.estado === filtro
  );
  const activas = alertas.filter(a => a.estado === 'activo').length;

  const actualizarEstado = useCallback(async (id: string, estado: string) => {
    setError('');
    try {
      await patchSos(id, estado);
      if (seleccionada?.id === id) setSeleccionada(null);
    } catch (err) {
      setError(`Error actualizando alerta: ${(err as Error).message}`);
    }
  }, [seleccionada]);

  const desbloquearAudio = () => {
    if (!audioRef.current) return;
    audioRef.current.play().then(() => {
      audioRef.current!.pause();
      audioRef.current!.currentTime = 0;
      setAudioBloqueado(false);
    }).catch(() => {});
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 overflow-hidden">
      <audio ref={audioRef} src="/sounds/sos-alert.mp3" preload="auto" />

      <header className="bg-gray-900 px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full ${realtimeOk ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
          <span className="text-white font-bold">poolsar</span>
          <span className="text-gray-500">|</span>
          <span className="text-gray-300 text-sm">Centro de Comando — Policía</span>
          {!realtimeOk && (
            <span className="text-xs text-red-400 font-medium">Sin conexión en vivo</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {audioBloqueado && (
            <button
              onClick={desbloquearAudio}
              className="text-xs bg-amber-600 text-white px-3 py-1.5 rounded-full font-medium hover:bg-amber-700"
            >
              🔔 Activar sonido
            </button>
          )}
          {activas > 0 && (
            <div className="flex items-center gap-2 bg-red-600 px-3 py-1.5 rounded-full">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              <span className="text-white text-sm font-bold">
                {activas} alerta{activas > 1 ? 's' : ''} activa{activas > 1 ? 's' : ''}
              </span>
            </div>
          )}
          <span className="text-gray-500 text-xs font-mono">v0.2.2</span>
        </div>
      </header>

      {error && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-sm text-red-600 flex-shrink-0">
          {error}
          <button onClick={() => setError('')} className="ml-3 text-red-400 hover:text-red-600">✕</button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-80 flex-shrink-0 border-r border-gray-200 bg-white flex flex-col overflow-hidden">
          <div className="p-3 border-b border-gray-100 flex gap-1">
            {(['activo', 'atendido', 'todos'] as FiltroEstado[]).map((f) => (
              <button key={f} onClick={() => setFiltro(f)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors capitalize ${
                  filtro === f ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'
                }`}>
                {f}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {cargando && <p className="text-xs text-gray-400 text-center py-6">Cargando alertas...</p>}
            {!cargando && alertasFiltradas.length === 0 && (
              <div className="text-center py-8">
                <p className="text-sm font-medium text-gray-600">Sin alertas</p>
                <p className="text-xs text-gray-400 mt-1">
                  {filtro === 'activo' ? 'No hay alertas activas en este momento.' : 'No hay registros.'}
                </p>
              </div>
            )}
            {alertasFiltradas.map((a) => (
              <TarjetaAlerta
                key={a.id}
                alerta={a}
                seleccionada={seleccionada?.id === a.id}
                onSeleccionar={() => setSeleccionada(a)}
                onAtender={(id) => actualizarEstado(id, 'atendido')}
                onFalsa={(id)   => actualizarEstado(id, 'falsa_alarma')}
              />
            ))}
          </div>
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
          <div className="flex bg-white border-b border-gray-200 px-4">
            {(['mapa', 'historial'] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  tab === t ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}>
                {t === 'mapa' ? '🗺️ Mapa en tiempo real' : '📋 Historial de incidentes'}
              </button>
            ))}
          </div>

          {tab === 'mapa' && (
            <div className="flex-1 relative">
              <MapaSos
                alertas={alertas.filter(a => a.estado === 'activo')}
                alertaSeleccionada={seleccionada}
                onAlertaClick={setSeleccionada}
              />
              <div className="absolute bottom-4 right-4 bg-white rounded-xl border border-gray-200 p-3 shadow-sm text-xs space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse flex-shrink-0" />
                  <span className="text-gray-600">Alerta activa</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-green-500 flex-shrink-0" />
                  <span className="text-gray-600">Alerta atendida</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'historial' && (
            <div className="flex-1 overflow-y-auto p-4">
              <HistorialIncidentes alertas={alertas} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}