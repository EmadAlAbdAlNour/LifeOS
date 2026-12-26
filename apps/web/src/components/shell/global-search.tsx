'use client';

// Life OS — The header's search
// One field over everything: GET /api/search answers grouped results across
// tasks, notes, projects, goals, habits, savings targets and categories, and
// /api/search/recent fills the panel before anything is typed. Arrow keys
// move through the flat list, Enter opens the highlighted record's detail.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckSquare,
  FileText,
  Folder,
  Flame,
  PiggyBank,
  Tag,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { SearchField } from '@/components/design';
import { connectedApi, entityHref, type SearchItem } from '@/lib/connected';

const ICONS: Record<string, LucideIcon> = {
  task: CheckSquare,
  note: FileText,
  project: Folder,
  goal: Target,
  habit: Flame,
  savingsTarget: PiggyBank,
  category: Tag,
};

export function GlobalSearch() {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [groups, setGroups] = useState<{ type: string; items: SearchItem[] }[]>([]);
  const [recent, setRecent] = useState<SearchItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const trimmed = query.trim();
  const flat = useMemo(
    () => (trimmed.length >= 2 ? groups.flatMap((group) => group.items) : recent),
    [groups, recent, trimmed]
  );

  useEffect(() => {
    if (trimmed.length < 2) {
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setError(false);
      connectedApi
        .search(trimmed, 6)
        .then((res) => {
          if (!active) return;
          const grouped = (res.groups ?? []).filter((group) => group.items.length > 0);
          setGroups(
            grouped.length > 0
              ? grouped
              : res.results?.length
                ? [{ type: res.results[0].type, items: res.results }]
                : []
          );
          setActiveIndex(0);
        })
        .catch(() => {
          if (active) setError(true);
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [trimmed]);

  useEffect(() => {
    if (!isOpen || trimmed.length >= 2 || recent.length > 0) return;
    let active = true;
    connectedApi
      .searchRecent()
      .then((res) => {
        if (active) setRecent(res.items ?? []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isOpen, trimmed, recent.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        wrapRef.current?.querySelector('input')?.focus();
        setIsOpen(true);
      }
      if (event.key === 'Escape') setIsOpen(false);
    };
    const onClickAway = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickAway);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickAway);
    };
  }, []);

  const go = useCallback(
    (item: SearchItem) => {
      setQuery('');
      setIsOpen(false);
      router.push(entityHref(item.type, item.id));
    },
    [router]
  );

  const onInputKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((i) => Math.min(flat.length - 1, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter' && isOpen && flat[activeIndex]) {
      event.preventDefault();
      go(flat[activeIndex]);
    }
  };

  const renderRow = (item: SearchItem, index: number) => {
    const Icon = ICONS[item.type] ?? FileText;
    return (
      <button
        key={`${item.type}-${item.id}`}
        type="button"
        className="app-search-row"
        role="option"
        aria-selected={index === activeIndex}
        data-active={index === activeIndex}
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => go(item)}
      >
        <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
        <span className="app-search-title">
          <bdi>{item.title}</bdi>
        </span>
        <span className="app-search-meta">
          {item.context ? <bdi>{item.context}</bdi> : item.meta ? <bdi>{item.meta}</bdi> : null}
        </span>
      </button>
    );
  };

  const showPanel = isOpen && (trimmed.length >= 2 || recent.length > 0);
  let rowIndex = -1;

  return (
    <div className="app-search" ref={wrapRef} onKeyDown={onInputKeyDown}>
      <SearchField
        placeholder={t('connected.search.placeholder')}
        shortcut="Ctrl + K"
        value={query}
        onChange={(value) => {
          setQuery(value);
          setIsOpen(true);
        }}
      />

      {showPanel ? (
        <div className="app-search-panel" role="listbox" aria-label={t('connected.search.results')}>
          {trimmed.length < 2 ? (
            <>
              <p className="cx-search-group-title">{t('connected.search.recent')}</p>
              {recent.map((item) => renderRow(item, ++rowIndex))}
            </>
          ) : error ? (
            <p className="app-search-empty" role="alert">
              {t('connected.search.error')}
            </p>
          ) : flat.length === 0 ? (
            <p className="app-search-empty">
              {isLoading ? t('connected.search.loading') : t('connected.search.noResults')}
            </p>
          ) : (
            groups.map((group) => (
              <React.Fragment key={group.type}>
                <p className="cx-search-group-title">
                  {t(`connected.entity.${group.type}`) === `connected.entity.${group.type}`
                    ? group.type
                    : t(`connected.entity.${group.type}`)}
                </p>
                {group.items.map((item) => renderRow(item, ++rowIndex))}
              </React.Fragment>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
