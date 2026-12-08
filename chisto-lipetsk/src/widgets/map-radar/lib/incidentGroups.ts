import type { IIncident } from '@/entities/incident/types';

type MapIncident = Pick<IIncident, 'location' | 'kp'>;
type Coordinates = IIncident['location']['coordinates'];

interface IncidentGroup<T> {
  coordinates: Coordinates;
  incidents: T[];
}

export function groupMapIncidents<T extends MapIncident>(
  incidents: readonly T[],
  project: (coordinates: Coordinates) => { x: number; y: number },
  pixels: number,
): IncidentGroup<T>[] {
  const sites = new Map<string, IncidentGroup<T>>();
  for (const incident of incidents) {
    const coordinates = incident.location.coordinates;
    if (!coordinates.every(Number.isFinite)) continue;
    const key = incident.kp?.kpId ? `kp:${incident.kp.kpId}` : `point:${coordinates.join(',')}`;
    const site = sites.get(key);
    if (site) site.incidents.push(incident);
    else sites.set(key, { coordinates, incidents: [incident] });
  }

  const cells = new Map<string, IncidentGroup<T>>();
  for (const site of sites.values()) {
    const point = project(site.coordinates);
    const cell = `${Math.floor(point.x / pixels)}:${Math.floor(point.y / pixels)}`;
    const group = cells.get(cell);
    if (group) {
      for (const incident of site.incidents) group.incidents.push(incident);
    } else cells.set(cell, site);
  }
  return [...cells.values()];
}
