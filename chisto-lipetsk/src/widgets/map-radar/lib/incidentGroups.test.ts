import { describe, expect, it } from 'vitest';
import type { IIncident } from '@/entities/incident/types';
import { groupMapIncidents } from './incidentGroups';

function incident(id: string, x: number, kpId?: string) {
  return {
    id,
    location: { address: '', coordinates: [x, 0] as [number, number], upravaId: 0 },
    kp: kpId ? { kpId, code: kpId, score: 1, method: 'explicit' as const } : null,
  } satisfies Pick<IIncident, 'id' | 'location' | 'kp'>;
}

describe('map incident groups', () => {
  const rows = [incident('a', 10, 'one'), incident('b', 120, 'one'),
    incident('c', 10), incident('d', 18, 'two')];
  const project = ([x, y]: [number, number]) => ({ x, y });
  it('keeps all incidents on a single site accessible and groups nearby sites', () => {
    expect(groupMapIncidents(rows, project, 24).map(g => g.incidents.map(i => i.id)))
      .toEqual([['a', 'b', 'c', 'd']]);
    expect(groupMapIncidents(rows, ([x, y]) => ({ x: x * 10, y }), 24)
      .map(g => g.incidents.map(i => i.id))).toEqual([['a', 'b', 'c'], ['d']]);
  });
  it('groups close markers across a grid boundary', () => {
    const rows = [incident('left', 23), incident('right', 26)];
    expect(groupMapIncidents(rows, project, 24)).toHaveLength(1);
  });
});
