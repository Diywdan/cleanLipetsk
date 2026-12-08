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

  type Anchor = IncidentGroup<T> & { point: { x: number; y: number } };
  const cells = new Map<string, Anchor[]>();
  const groups: Anchor[] = [];
  for (const site of sites.values()) {
    const point = project(site.coordinates);
    const x = Math.floor(point.x / pixels);
    const y = Math.floor(point.y / pixels);
    let nearest: Anchor | undefined;
    let distance = pixels * pixels;
    // A marker can overlap a neighbour on the other side of a grid boundary.
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const candidate of cells.get(`${x + dx}:${y + dy}`) ?? []) {
          const gap = (candidate.point.x - point.x) ** 2 + (candidate.point.y - point.y) ** 2;
          if (gap < distance) {
            nearest = candidate;
            distance = gap;
          }
        }
      }
    }
    if (nearest) {
      for (const incident of site.incidents) nearest.incidents.push(incident);
    } else {
      const group = { ...site, point };
      const key = `${x}:${y}`;
      const anchors = cells.get(key) ?? [];
      anchors.push(group);
      cells.set(key, anchors);
      groups.push(group);
    }
  }
  return groups;
}
