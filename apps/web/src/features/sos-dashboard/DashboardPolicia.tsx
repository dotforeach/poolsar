// =============================================================================
// poolsar v0.1.0 — Dashboard Policía: Mapa SOS en Tiempo Real
// Next.js 15 App Router — Componente cliente (Supabase Realtime + Leaflet)
// Solo accesible para rol: agente_policia y administrador
// =============================================================================
'use client';

import { useEffect, useState, useCallback } from 'react';
import dynamic                              from 'next/dynamic';
import { createClient }                     from '@supabase/supabase-js';
import type { SosAlerta }                   from '@poolsar/types';

// Leaflet no funciona en SSR, se carga solo en cliente
const MapaSos = dynamic(() => import('./MapaSos'), { ssr: false });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

// ---------------------------------------------------------------------------
// Componente: TarjetaSos
// Card que el agente ve con todos los datos del afectado
// ---------------------------------------------------------------------------
function TarjetaSos({
  alerta,
  onAtender,
}: {
  alerta:    SosAlerta;
  onAtender: (id: string) => void;
}) {
  const tiempoTranscurrido = Math.floor(
    (Date.now() - new Date(alerta.activadoEn).getTime()) / 1000 / 60
  );

  return (
    <div className="border border-red-200 bg-red-50 rounded-lg p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 bg-red-100 px-2 py-1 rounded-full">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          ACTIVO · hace {tiempoTranscurrido}min
        </span>
        <span className="text-xs text-gray-400">{alerta.id.slice(0, 8)}...</span>
      </div>

      {/* Datos del afectado */}
      <div className="flex items-center gap-3">
        {alerta.afectadoFotoUrl ? (
          <img
            src={alerta.afectadoFotoUrl}
            alt={alerta.afectadoNombre}
            className="w-12 h-12 rounded-full object-cover"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 text-lg font-bold">
            {alerta.afectadoNombre.charAt(0)}
          </div>
        )}
        <div>
          <p className="font-semibold text-gray-900">{alerta.afectadoNombre}</p>
          <p className="text-sm text-gray-500">{alerta.activadoPorRol}</p>
        </div>
      </div>

      {/* Datos del vehículo */}
      {alerta.vehiculoPlaca && (
        <div className="bg-white border border-gray-100 rounded p-2 text-sm">
          <p className="font-mono font-bold text-gray-900 text-base">{alerta.vehiculoPlaca}</p>
          <p className="text-gray-600">
            {alerta.vehiculoMarca} {alerta.vehiculoModelo} · {alerta.vehiculoColor}
          </p>
        </div>
      )}

      {/* Ubicación */}
      <p className="text-sm text-gray-600">
        📍 {alerta.direccionAproximada ?? `${alerta.lat.toFixed(5)}, ${alerta.lng.toFixed(5)}`}
      </p>

      {/* Acciones */}
      <div className="flex gap-2 pt-1">
        {alerta.afectadoTelefono && (
          <a
            href={`tel:${alerta.afectadoTelefono}`}
            className="flex-1 text-center text-sm font-medium bg-green-600 text-white rounded px-3 py-2 hover:bg-green-700"
          >
            Llamar
          </a>
        )}
        <button
          onClick={() => onAtender(alerta.id)}
          className="flex-1 text-sm font-medium bg-blue-600 text-white rounded px-3 py-2 hover:bg-blue-700"
        >
          Marcar atendido
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente principal: DashboardPolicia
// ---------------------------------------------------------------------------
export default function DashboardPolicia() {
  const [alertasActivas, setAlertasActivas]       = useState<SosAlerta[]>([]);
  const [alertaSeleccionada, setAlertaSeleccionada] = useState<SosAlerta | null>(null);
  const [cargando, setCargando]                   = useState(true);

  // Carga inicial de SOSs activos
  useEffect(() => {
    async function cargarAlertas() {
      const { data } = await supabase
        .from('sos_alertas')
        .select('*')
        .eq('estado', 'activo')
        .order('activado_en', { ascending: false });

      setAlertasActivas((data ?? []) as SosAlerta[]);
      setCargando(false);
    }
    cargarAlertas();
  }, []);

  // Supabase Realtime — escuchar nuevos SOSs en tiempo real
  useEffect(() => {
    const channel = supabase
      .channel('sos-dashboard')
      .on(
        'postgres_changes',
        {
          event:  'INSERT',
          schema: 'public',
          table:  'sos_alertas',
          filter: "estado=eq.activo",
        },
        (payload) => {
          const nueva = payload.new as SosAlerta;
          setAlertasActivas((prev) => [nueva, ...prev]);
          // Sonido de alerta
          if (typeof window !== 'undefined') {
            new Audio('/sounds/sos-alert.mp3').play().catch(() => {});
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event:  'UPDATE',
          schema: 'public',
          table:  'sos_alertas',
        },
        (payload) => {
          const actualizada = payload.new as SosAlerta;
          if (actualizada.estado !== 'activo') {
            // Remover del mapa si ya no está activa
            setAlertasActivas((prev) => prev.filter((a) => a.id !== actualizada.id));
          }
        },
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const marcarAtendido = useCallback(async (sosId: string) => {
    await supabase
      .from('sos_alertas')
      .update({ estado: 'atendido', atendido_en: new Date().toISOString() })
      .eq('id', sosId);
    // Realtime actualizará la lista automáticamente
  }, []);

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Panel lateral */}
      <aside className="w-80 border-r border-gray-200 bg-white flex flex-col">
        <div className="p-4 border-b border-gray-100">
          <h1 className="text-lg font-bold text-gray-900">Dashboard Policía</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {alertasActivas.length} alerta{alertasActivas.length !== 1 ? 's' : ''} activa{alertasActivas.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {cargando && (
            <p className="text-sm text-gray-400 text-center py-8">Cargando alertas...</p>
          )}
          {!cargando && alertasActivas.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-8">
              Sin alertas activas en este momento
            </p>
          )}
          {alertasActivas.map((alerta) => (
            <div
              key={alerta.id}
              onClick={() => setAlertaSeleccionada(alerta)}
              className="cursor-pointer"
            >
              <TarjetaSos alerta={alerta} onAtender={marcarAtendido} />
            </div>
          ))}
        </div>
      </aside>

      {/* Mapa principal */}
      <main className="flex-1 relative">
        <MapaSos
          alertas={alertasActivas}
          alertaSeleccionada={alertaSeleccionada}
          onAlertaClick={setAlertaSeleccionada}
        />
      </main>
    </div>
  );
}
