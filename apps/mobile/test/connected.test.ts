// Life OS Mobile — Connected helpers: routes, money strings, calendar grid.

import { describe, it, expect } from 'vitest';
import {
  areaTone,
  contextMeta,
  formatMoney,
  isoDay,
  monthGrid,
  routeForEntity,
  startOfWeek,
} from '../src/lib/connected';
import { isReadCall } from '../src/services/offline';

describe('connected routes', () => {
  it('opens every record type on its own page', () => {
    expect(routeForEntity('task', '1')).toBe('/task/1');
    expect(routeForEntity('project', '2')).toBe('/project/2');
    expect(routeForEntity('goal', '3')).toBe('/goal/3');
    expect(routeForEntity('habit', '4')).toBe('/habit/4');
    expect(routeForEntity('note', '5')).toBe('/note/5');
    expect(routeForEntity('area', '6')).toBe('/more/area/6');
    expect(routeForEntity('savingsTarget', '7')).toBe('/more/finances');
    expect(routeForEntity('milestone', '8')).toBeNull();
  });
});

describe('connected money', () => {
  it('prints decimal strings per currency without mixing them', () => {
    expect(formatMoney('120.50', 'EGP', 'en')).toContain('120.50');
    expect(formatMoney('120.50', 'EGP', 'en')).toContain('EGP');
    expect(formatMoney(null, 'USD', 'en')).toBe('—');
    expect(formatMoney('not-a-number', 'USD', 'en')).toBe('not-a-number USD');
  });
});

describe('connected context', () => {
  it('joins project, goal and area names that exist', () => {
    expect(
      contextMeta({
        project: { id: 'p', name: 'LifeOS' },
        goal: { id: 'g', title: 'Ship' },
        area: { id: 'a', name: 'Work' },
      })
    ).toBe('LifeOS · Ship · Work');
    expect(contextMeta({})).toBeNull();
    expect(areaTone('green')).toBe('success');
    expect(areaTone('unknown')).toBe('accent');
  });
});

describe('connected calendar', () => {
  it('starts weeks on the preferred day', () => {
    // 2026-12-26 is a Saturday.
    const saturday = new Date(2026, 11, 26);
    expect(isoDay(startOfWeek(saturday, 6))).toBe('2026-12-26');
    expect(isoDay(startOfWeek(saturday, 1))).toBe('2026-12-21');
    expect(isoDay(startOfWeek(saturday, 0))).toBe('2026-12-20');
  });

  it('covers a month in six week rows', () => {
    const grid = monthGrid(2026, 11, 6);
    expect(grid).toHaveLength(42);
    expect(grid.some((day) => isoDay(day) === '2026-12-01')).toBe(true);
    expect(grid.some((day) => isoDay(day) === '2026-12-31')).toBe(true);
  });
});

describe('connected offline classification', () => {
  it('treats connected reads as reads and writes as writes', () => {
    expect(isReadCall('connected.listAreas')).toBe(true);
    expect(isReadCall('connected.getRelated')).toBe(true);
    expect(isReadCall('connected.listInbox')).toBe(true);
    expect(isReadCall('connected.organizeSuggestions')).toBe(true);
    expect(isReadCall('connected.getCalendar')).toBe(true);
    expect(isReadCall('connected.entityOptions')).toBe(true);
    expect(isReadCall('connected.createArea')).toBe(false);
    expect(isReadCall('connected.processInbox')).toBe(false);
    expect(isReadCall('connected.dismissSuggestion')).toBe(false);
    expect(isReadCall('connected.updateGoalMilestone')).toBe(false);
    expect(isReadCall('finances.transactions.create')).toBe(false);
    expect(isReadCall('finances.transactions.list')).toBe(true);
  });
});
