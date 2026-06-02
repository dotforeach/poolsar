import type { Dispatch, SetStateAction } from 'react';
import type { SosAlerta } from '@poolsar/types';

interface MapaSosProps {
  alertas: SosAlerta[];
  alertaSeleccionada: SosAlerta | null;
  onAlertaClick: Dispatch<SetStateAction<SosAlerta | null>>;
}

// TODO: implementar mapa SOS con Leaflet
export default function MapaSos(_props: MapaSosProps) {
  return null;
}
