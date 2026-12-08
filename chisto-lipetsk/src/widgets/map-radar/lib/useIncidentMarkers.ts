import { useEffect } from 'react';
import L from 'leaflet';
import { useIncidentStore } from '@/entities/incident/model/incidentStore';
import { useFilteredIncidents } from '@/entities/incident/model/filterStore';
import { useStandStore } from '@/shared/theme/standStore';
import type { IIncident } from '@/entities/incident/types';
import { markerShape, SOURCE_TITLE, STATUS_META } from '@/entities/incident/lib/presentation';
import { createMarkerElement, toLatLng } from './mapUtils';
import { groupMapIncidents } from './incidentGroups';

function groupPopup(incidents: readonly IIncident[], select: (id: string) => void) {
  const panel = document.createElement('section');
  panel.className = 'min-w-0';
  const title = document.createElement('h3');
  title.className = 'mb-2 font-semibold';
  title.textContent = `Заявки · ${incidents.length}`;
  const list = document.createElement('ul');
  list.className = 'm-0 max-h-[40vh] list-none space-y-1 overflow-y-auto p-0';
  L.DomEvent.disableScrollPropagation(list);
  for (const incident of incidents) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'min-h-11 w-full rounded border border-border bg-card px-2 py-1 text-left text-foreground hover:bg-muted focus-visible:outline-2';
    button.textContent = `№${incident.id} · ${STATUS_META[incident.status]?.label ?? incident.status} · ${incident.location.address || incident.kp?.code || 'Адрес не указан'}`;
    button.onclick = () => select(incident.id);
    row.append(button);
    list.append(row);
  }
  panel.append(title, list);
  return panel;
}

export function useIncidentMarkers(mapReady: boolean, mapRef: React.RefObject<L.Map | null>) {
  const incidents = useFilteredIncidents();
  const { selectedIncident, selectIncident } = useIncidentStore();
  const mode = useStandStore((s) => s.mode);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const layer = L.layerGroup().addTo(map);

    const drawMarkers = () => {
      layer.clearLayers();
      const zoom = map.getZoom();
      const groups = groupMapIncidents(incidents, (coords) => map.project(toLatLng(coords), zoom), zoom < 15 ? 60 : 40);
      for (const group of groups) {
        const [first] = group.incidents;
        const isSelected = group.incidents.some((item) => item.id === selectedIncident?.id);
        if (group.incidents.length === 1) {
          const el = createMarkerElement(
            first.status, isSelected, () => selectIncident(first.id),
            markerShape(first.source), SOURCE_TITLE[first.source] ?? first.source,
          );
          layer.addLayer(L.marker(toLatLng(group.coordinates), {
            icon: L.divIcon({ html: el, className: 'incident-marker', iconSize: [0, 0] }),
            keyboard: false,
            zIndexOffset: isSelected ? 1000 : 0,
          }));
          continue;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `flex size-9 items-center justify-center rounded-full border-2 bg-card text-[12px] font-bold text-foreground shadow-md focus-visible:outline-2 ${isSelected ? 'border-primary' : 'border-muted-foreground'}`;
        button.textContent = String(group.incidents.length);
        button.setAttribute('aria-label', `Показать заявки: ${group.incidents.length}`);
        const marker = L.marker(toLatLng(group.coordinates), {
          icon: L.divIcon({ html: button, className: 'incident-marker', iconSize: [36, 36], iconAnchor: [18, 18], popupAnchor: [0, -17] }),
          keyboard: false,
          zIndexOffset: isSelected ? 1000 : 0,
        });
        button.onclick = (event) => {
          L.DomEvent.stopPropagation(event);
          marker.openPopup();
        };
        marker.bindPopup(() => groupPopup(group.incidents, (id) => {
          marker.closePopup();
          selectIncident(id);
        }), { minWidth: 190, maxWidth: 280 });
        layer.addLayer(marker);
      }
    };

    drawMarkers();
    map.on('zoomend', drawMarkers);
    return () => {
      map.off('zoomend', drawMarkers);
      layer.remove();
    };
  }, [mapReady, incidents, selectedIncident, selectIncident, mapRef, mode]);

  const selectedId = selectedIncident?.id;
  const selectedCoords = selectedIncident?.location.coordinates;
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !selectedCoords) return;
    try {
      map.flyTo(toLatLng(selectedCoords), Math.max(map.getZoom(), 14.5), { duration: 0.7 });
    } catch { /* карта могла быть уничтожена при смене темы */ }
    // координаты меняются вместе с id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, selectedId, mapRef]);
}
