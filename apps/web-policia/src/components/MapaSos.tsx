// =============================================================================
// poolsar v0.1.0 — Componente MapaSos (Leaflet)
// apps/web-policia/src/components/MapaSos.tsx
// Solo se renderiza en cliente (importado con dynamic + ssr:false).
// Muestra pines de alertas SOS activas. Pines animados para alertas nuevas.
// =============================================================================
'use client';

import { useEffect, useRef } from 'react';
import type { SosAlerta }    from '@poolsar/types';

// Leaflet se importa así para evitar errores de SSR
declare global {
  interface Window { L: typeof import('leaflet'); }
}

interface MapaSosProps {
  alertas:            SosAlerta[];
  alertaSeleccionada: SosAlerta | null;
  onAlertaClick:      (alerta: SosAlerta) => void;
}

export default function MapaSos({ alertas, alertaSeleccionada, onAlertaClick }: MapaSosProps) {
  const mapRef       = useRef<HTMLDivElement>(null);
  const mapInstance  = useRef<import('leaflet').Map | null>(null);
  const markersRef   = useRef<Map<string, import('leaflet').Marker>>(new Map());

  // ---------------------------------------------------------------------------
  // Inicializar el mapa una sola vez
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    // Cargar Leaflet dinámicamente (solo cliente)
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => {
      const L = window.L;
      const map = L.map(mapRef.current!, {
        center:    [14.6349, -90.5133], // Guatemala City por defecto
        zoom:      13,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap',
        maxZoom:     19,
      }).addTo(map);

      mapInstance.current = map;
    };
    document.head.appendChild(script);

    const link = document.createElement('link');
    link.rel  = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    return () => {
      mapInstance.current?.remove();
      mapInstance.current = null;
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Sincronizar marcadores cuando cambian las alertas
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !window.L) return;

    const L = window.L;
    const idsActuales = new Set(alertas.map((a) => a.id));

    // Eliminar marcadores de alertas que ya no están
    for (const [id, marker] of markersRef.current.entries()) {
      if (!idsActuales.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }

    // Agregar o actualizar marcadores
    alertas.forEach((alerta) => {
      const lat = Number(alerta.lat);
      const lng = Number(alerta.lng);
      if (!lat || !lng) return;

      const esActiva = alerta.estado === 'activo';

      // Icono personalizado
      const iconHtml = esActiva
        ? `<div style="
            width:36px;height:36px;
            background:#EF4444;border-radius:50%;
            display:flex;align-items:center;justify-content:center;
            border:3px solid white;
            box-shadow:0 0 0 4px rgba(239,68,68,0.3);
            animation:pulse 1.5s ease-in-out infinite;
            font-size:16px;
          ">🚨</div>
          <style>@keyframes pulse{0%,100%{box-shadow:0 0 0 4px rgba(239,68,68,0.3)}50%{box-shadow:0 0 0 8px rgba(239,68,68,0.1)}}</style>`
        : `<div style="
            width:32px;height:32px;
            background:#22C55E;border-radius:50%;
            display:flex;align-items:center;justify-content:center;
            border:3px solid white;
            box-shadow:0 2px 8px rgba(0,0,0,0.2);
            font-size:14px;
          ">✓</div>`;

      const icon = L.divIcon({
        html:       iconHtml,
        className:  '',
        iconSize:   [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20],
      });

      const popupContent = `
        <div style="min-width:200px;font-family:system-ui,sans-serif">
          <p style="font-weight:700;font-size:15px;margin:0 0 4px">${alerta.afectadoNombre}</p>
          <p style="font-size:12px;color:#6B7280;margin:0 0 8px;text-transform:capitalize">${alerta.activadoPorRol.replace('_', ' ')}</p>
          ${alerta.vehiculoPlaca ? `
            <div style="background:#FEF3C7;border-radius:6px;padding:6px 10px;margin-bottom:8px">
              <p style="font-family:monospace;font-weight:700;font-size:16px;margin:0">${alerta.vehiculoPlaca}</p>
              <p style="font-size:11px;color:#78350F;margin:0">${alerta.vehiculoColor ?? ''} ${alerta.vehiculoMarca ?? ''} ${alerta.vehiculoModelo ?? ''}</p>
            </div>
          ` : ''}
          <p style="font-size:12px;color:#374151;margin:0">${alerta.direccionAproximada ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`}</p>
          ${alerta.afectadoTelefono ? `
            <a href="tel:${alerta.afectadoTelefono}"
              style="display:block;margin-top:10px;background:#16A34A;color:white;text-align:center;padding:6px;border-radius:6px;text-decoration:none;font-size:13px;font-weight:600">
              📞 Llamar
            </a>
          ` : ''}
        </div>`;

      if (markersRef.current.has(alerta.id)) {
        // Actualizar posición si cambió
        const marker = markersRef.current.get(alerta.id)!;
        marker.setLatLng([lat, lng]);
        marker.setIcon(icon);
      } else {
        // Crear nuevo marcador
        const marker = L.marker([lat, lng], { icon })
          .addTo(map)
          .bindPopup(popupContent, { maxWidth: 260 });

        marker.on('click', () => onAlertaClick(alerta));
        markersRef.current.set(alerta.id, marker);
      }
    });

    // Si hay alertas activas, centrar en la más reciente
    const activas = alertas.filter((a) => a.estado === 'activo');
    if (activas.length > 0 && !alertaSeleccionada) {
      const ultima = activas[0]!;
      map.setView([Number(ultima.lat), Number(ultima.lng)], 15);
    }
  }, [alertas, onAlertaClick]);

  // ---------------------------------------------------------------------------
  // Centrar mapa en la alerta seleccionada
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!alertaSeleccionada || !mapInstance.current) return;
    const map = mapInstance.current;
    map.setView([Number(alertaSeleccionada.lat), Number(alertaSeleccionada.lng)], 16, { animate: true });

    const marker = markersRef.current.get(alertaSeleccionada.id);
    marker?.openPopup();
  }, [alertaSeleccionada]);

  return (
    <div
      ref={mapRef}
      style={{ width: '100%', height: '100%', minHeight: '400px' }}
    />
  );
}
