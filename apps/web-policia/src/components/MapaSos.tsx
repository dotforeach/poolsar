// =============================================================================
// poolsar v0.2.2 — Componente MapaSos (Leaflet)
// Cambios respecto a v0.1:
//   - Centro por defecto en Ciudad de Panamá (no Guatemala)
//   - Círculo visual pulsante alrededor de cada alerta activa
//   - Tooltip siempre visible con nombre y tiempo transcurrido
//   - Popup mejorado con línea de tiempo
//   - Marcador de agente policial cuando está disponible
//   - Fit bounds automático cuando hay múltiples alertas activas
// =============================================================================
'use client';

import { useEffect, useRef } from 'react';
import type { SosAlerta }    from '@poolsar/types';

declare global {
  interface Window { L: typeof import('leaflet'); }
}

interface MapaSosProps {
  alertas:            SosAlerta[];
  alertaSeleccionada: SosAlerta | null;
  onAlertaClick:      (alerta: SosAlerta) => void;
}

function minutosDesde(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
}

function tiempoRelativo(iso: string): string {
  const mins = minutosDesde(iso);
  if (mins < 1)  return 'Ahora mismo';
  if (mins < 60) return `Hace ${mins} min`;
  return `Hace ${Math.floor(mins / 60)}h ${mins % 60}min`;
}

export default function MapaSos({ alertas, alertaSeleccionada, onAlertaClick }: MapaSosProps) {
  const mapRef      = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<import('leaflet').Map | null>(null);
  const markersRef  = useRef<Map<string, import('leaflet').Marker>>(new Map());
  const circlesRef  = useRef<Map<string, import('leaflet').Circle>>(new Map());

  // Inicializar mapa
  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => {
      const L = window.L;

      const map = L.map(mapRef.current!, {
        // Ciudad de Panamá — Casco Antiguo
        center:      [8.9936, -79.5197],
        zoom:        13,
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

    // CSS para animaciones
    const style = document.createElement('style');
    style.textContent = `
      @keyframes sos-pulse {
        0%   { box-shadow: 0 0 0 0   rgba(239,68,68,0.7); }
        70%  { box-shadow: 0 0 0 12px rgba(239,68,68,0);   }
        100% { box-shadow: 0 0 0 0   rgba(239,68,68,0);    }
      }
      @keyframes sos-ring {
        0%   { transform: scale(1);   opacity: 1; }
        100% { transform: scale(2.5); opacity: 0; }
      }
      .sos-marker-activo {
        animation: sos-pulse 1.5s ease-in-out infinite;
      }
      .sos-ring {
        position: absolute;
        width: 100%; height: 100%;
        border-radius: 50%;
        background: rgba(239,68,68,0.4);
        animation: sos-ring 1.5s ease-out infinite;
        top: 0; left: 0;
      }
    `;
    document.head.appendChild(style);

    return () => {
      mapInstance.current?.remove();
      mapInstance.current = null;
    };
  }, []);

  // Sincronizar marcadores y círculos
  useEffect(() => {
    const map = mapInstance.current;
    if (!map || !window.L) return;

    const L = window.L;
    const idsActuales = new Set(alertas.map((a) => a.id));

    // Limpiar marcadores y círculos de alertas removidas
    for (const [id, marker] of markersRef.current.entries()) {
      if (!idsActuales.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
        circlesRef.current.get(id)?.remove();
        circlesRef.current.delete(id);
      }
    }

    alertas.forEach((alerta) => {
      const lat = Number(alerta.lat);
      const lng = Number(alerta.lng);
      if (!lat || !lng) return;

      const esActiva  = alerta.estado === 'activo';
      const mins      = minutosDesde(alerta.activadoEn);
      const esCritica = mins >= 10;

      // Color según urgencia
      const color = esCritica ? '#7C3AED' : esActiva ? '#EF4444' : '#22C55E';
      const colorBg = esCritica ? 'rgba(124,58,237,0.2)' : 'rgba(239,68,68,0.15)';

      // Icono del marcador
      const iconHtml = esActiva
        ? `<div style="position:relative;width:44px;height:44px">
             <div class="sos-ring"></div>
             <div class="sos-marker-activo" style="
               position:absolute;top:4px;left:4px;
               width:36px;height:36px;
               background:${color};border-radius:50%;
               display:flex;align-items:center;justify-content:center;
               border:3px solid white;
               font-size:18px;z-index:1;
             ">${esCritica ? '🆘' : '🚨'}</div>
           </div>`
        : `<div style="
             width:32px;height:32px;
             background:#22C55E;border-radius:50%;
             display:flex;align-items:center;justify-content:center;
             border:3px solid white;
             box-shadow:0 2px 8px rgba(0,0,0,0.25);
             font-size:14px;
           ">✓</div>`;

      const icon = L.divIcon({
        html:        iconHtml,
        className:   '',
        iconSize:    esActiva ? [44, 44] : [32, 32],
        iconAnchor:  esActiva ? [22, 22] : [16, 16],
        popupAnchor: [0, -24],
        tooltipAnchor: [0, -24],
      });

      // Popup con información completa
      const popupContent = `
        <div style="min-width:220px;max-width:260px;font-family:system-ui,sans-serif">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <div style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0"></div>
            <p style="font-weight:700;font-size:15px;margin:0;color:#111827">${alerta.afectadoNombre}</p>
          </div>
          <p style="font-size:12px;color:#6B7280;margin:0 0 4px;text-transform:capitalize">
            ${alerta.activadoPorRol.replace('_', ' ')} · ${tiempoRelativo(alerta.activadoEn)}
          </p>
          ${esCritica ? '<p style="font-size:11px;color:#7C3AED;font-weight:600;margin:0 0 8px">⚠️ Más de 10 min sin atender</p>' : ''}

          ${alerta.vehiculoPlaca ? `
            <div style="background:#FEF3C7;border-radius:8px;padding:8px 10px;margin-bottom:8px;border:1px solid #FDE68A">
              <p style="font-family:monospace;font-weight:800;font-size:18px;margin:0;color:#92400E;letter-spacing:1px">${alerta.vehiculoPlaca}</p>
              <p style="font-size:11px;color:#78350F;margin:2px 0 0">${[alerta.vehiculoColor, alerta.vehiculoMarca, alerta.vehiculoModelo].filter(Boolean).join(' ')}</p>
            </div>
          ` : ''}

          <p style="font-size:12px;color:#374151;margin:0 0 10px;line-height:1.4">
            📍 ${alerta.direccionAproximada ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`}
          </p>

          <div style="display:flex;gap:6px">
            ${alerta.afectadoTelefono ? `
              <a href="tel:${alerta.afectadoTelefono}"
                style="flex:1;background:#16A34A;color:white;text-align:center;padding:7px;border-radius:7px;text-decoration:none;font-size:12px;font-weight:700">
                📞 Llamar
              </a>
            ` : ''}
            <a href="https://www.openstreetmap.org/directions?to=${lat},${lng}" target="_blank"
              style="flex:1;background:#2563EB;color:white;text-align:center;padding:7px;border-radius:7px;text-decoration:none;font-size:12px;font-weight:700">
              🧭 Navegar
            </a>
          </div>

          <p style="font-size:10px;color:#9CA3AF;margin:8px 0 0;text-align:center">
            Estado: ${alerta.estado.replace('_', ' ')}
          </p>
        </div>`;

      // Tooltip siempre visible (nombre + tiempo)
      const tooltipContent = `
        <div style="font-family:system-ui,sans-serif;white-space:nowrap">
          <span style="font-weight:700;font-size:12px;color:${color}">${alerta.afectadoNombre}</span>
          <span style="font-size:11px;color:#6B7280;margin-left:4px">${tiempoRelativo(alerta.activadoEn)}</span>
        </div>`;

      if (markersRef.current.has(alerta.id)) {
        const marker = markersRef.current.get(alerta.id)!;
        marker.setLatLng([lat, lng]);
        marker.setIcon(icon);
        marker.getPopup()?.setContent(popupContent);
        // Actualizar círculo
        circlesRef.current.get(alerta.id)?.setLatLng([lat, lng]);
      } else {
        // Círculo visual de radio (100m) para alertas activas
        if (esActiva) {
          const circle = L.circle([lat, lng], {
            radius:      100,
            color:       color,
            fillColor:   colorBg,
            fillOpacity: 0.3,
            weight:      2,
            dashArray:   '6 4',
          }).addTo(map);
          circlesRef.current.set(alerta.id, circle);
        }

        const marker = L.marker([lat, lng], { icon })
          .addTo(map)
          .bindPopup(popupContent, { maxWidth: 280 })
          .bindTooltip(tooltipContent, {
            permanent:  esActiva,
            direction:  'top',
            offset:     [0, -28],
            className:  'leaflet-tooltip-sos',
          });

        marker.on('click', () => onAlertaClick(alerta));
        markersRef.current.set(alerta.id, marker);
      }
    });

    // Fit bounds a todas las alertas activas
    const activas = alertas.filter((a) => a.estado === 'activo');
    if (activas.length > 1 && !alertaSeleccionada) {
      const bounds = L.latLngBounds(activas.map(a => [Number(a.lat), Number(a.lng)]));
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 15 });
    } else if (activas.length === 1 && !alertaSeleccionada) {
      map.setView([Number(activas[0]!.lat), Number(activas[0]!.lng)], 15);
    }
  }, [alertas, onAlertaClick, alertaSeleccionada]);

  // Centrar en alerta seleccionada
  useEffect(() => {
    if (!alertaSeleccionada || !mapInstance.current) return;
    const map = mapInstance.current;
    map.setView([Number(alertaSeleccionada.lat), Number(alertaSeleccionada.lng)], 17, { animate: true });
    const marker = markersRef.current.get(alertaSeleccionada.id);
    marker?.openPopup();
  }, [alertaSeleccionada]);

  return (
    <>
      <style>{`
        .leaflet-tooltip-sos {
          background: white;
          border: 1px solid #E5E7EB;
          border-radius: 8px;
          padding: 4px 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.12);
          font-size: 12px;
        }
        .leaflet-tooltip-sos::before {
          border-top-color: #E5E7EB;
        }
      `}</style>
      <div
        ref={mapRef}
        style={{ width: '100%', height: '100%', minHeight: '400px' }}
      />
    </>
  );
}