'use client';

// Life OS — Connected shared bits: area badge/icon, area filter chips and a
// context line for list rows. All colour comes from design tokens via the
// tile/badge classes in styles/connected.css.

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Briefcase,
  Flame,
  Heart,
  Home,
  Sparkles,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { FilterChip } from '@/components/design';
import {
  AREA_COLORS,
  connectedApi,
  type AreaSummary,
  type LifeArea,
} from '@/lib/connected';

const AREA_ICON_MAP: Record<string, LucideIcon> = {
  heart: Heart,
  briefcase: Briefcase,
  home: Home,
  book: BookOpen,
  wallet: Wallet,
  flame: Flame,
  sparkles: Sparkles,
  users: Users,
};

export function AreaIcon({ iconTag, size = 16 }: { iconTag?: string | null; size?: number }) {
  const Icon = AREA_ICON_MAP[iconTag ?? ''] ?? Sparkles;
  return <Icon size={size} strokeWidth={1.9} aria-hidden="true" />;
}

export function areaDotClass(colorTag?: string | null): string {
  const color = AREA_COLORS.includes(colorTag as (typeof AREA_COLORS)[number]) ? colorTag : 'blue';
  return `cx-badge-dot cx-badge-dot--${color}`;
}

export function AreaBadge({ area }: { area?: AreaSummary | null }) {
  if (!area) return null;
  return (
    <Link className="cx-badge" href={`/areas/${area.id}`}>
      <span className={areaDotClass(area.colorTag)} aria-hidden="true" />
      <bdi>{area.name}</bdi>
    </Link>
  );
}

/** Loads the area list once per mount; failure leaves an empty list. */
export function useAreas(includeArchived = false): { areas: LifeArea[]; loading: boolean; reload: () => void } {
  const [areas, setAreas] = useState<LifeArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let active = true;
    connectedApi.areas
      .list(includeArchived)
      .then((rows) => {
        if (active) setAreas(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (active) setAreas([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [includeArchived, nonce]);
  return { areas, loading, reload: () => setNonce((n) => n + 1) };
}

/**
 * Area filter chips for list pages. Value: '' = all, 'none' = no area,
 * otherwise an area id — matching the ?areaId= API contract.
 */
export function AreaFilterChips({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const { areas } = useAreas();
  if (areas.length === 0) return null;
  return (
    <div className="cx-area-chips" role="group" aria-label={t('connected.area.filter')}>
      <FilterChip active={value === ''} onClick={() => onChange('')}>
        {t('connected.area.all')}
      </FilterChip>
      {areas.map((area) => (
        <FilterChip key={area.id} active={value === area.id} onClick={() => onChange(area.id)}>
          <span className={areaDotClass(area.colorTag)} aria-hidden="true" /> <bdi>{area.name}</bdi>
        </FilterChip>
      ))}
      <FilterChip active={value === 'none'} onClick={() => onChange('none')}>
        {t('connected.area.noArea')}
      </FilterChip>
    </div>
  );
}

/** Context names for a list row (project / goal / area), skipping empties. */
export function ContextMeta({
  projectName,
  goalName,
  area,
  inInbox,
}: {
  projectName?: string | null;
  goalName?: string | null;
  area?: AreaSummary | null;
  inInbox?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <>
      {projectName ? (
        <span className="ui-meta-wide">
          <bdi>{projectName}</bdi>
        </span>
      ) : null}
      {goalName ? (
        <span className="ui-meta-wide">
          <bdi>{goalName}</bdi>
        </span>
      ) : null}
      {area ? (
        <span className="ui-meta-wide">
          <bdi>{area.name}</bdi>
        </span>
      ) : null}
      {inInbox ? <span>{t('connected.inbox.inInbox')}</span> : null}
    </>
  );
}
