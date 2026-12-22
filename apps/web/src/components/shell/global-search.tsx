'use client';

// Life OS — The header's search
// One field over the three things a person looks for from the shell: tasks,
// notes and projects. GET /api/search answers all three in one request, so the
// dropdown is one fetch per pause in typing and nothing else.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckSquare, Folder, FileText } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { searchMetaLabel } from '@/lib/i18n/enums';
import { SearchField } from '@/components/design';

interface SearchResult {
  type: 'task' | 'note' | 'project';
  id: string;
  title: string;
  meta: string;
}

const HREF: Record<SearchResult['type'], string> = {
  task: '/tasks',
  note: '/notes',
  project: '/projects',
};

export function GlobalSearch() {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      // Clearing the list when the query is too short is this effect's own
      // bookkeeping, not a render-time cascade: one reset per keystroke that
      // empties the field, then the effect stops.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- see above
      setResults([]);
      setIsLoading(false);
      return;
    }

    let active = true;
    setIsLoading(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { credentials: 'include', cache: 'no-store' })
        .then((response) => response.json())
        .then((body) => {
          if (!active || !body?.success) return;
          setResults((body.data.results ?? []) as SearchResult[]);
        })
        .catch(() => {
          // A failed search leaves the field empty rather than claiming no match.
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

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
    (result: SearchResult) => {
      setQuery('');
      setIsOpen(false);
      router.push(HREF[result.type]);
    },
    [router]
  );

  const showPanel = isOpen && query.trim().length >= 2;

  return (
    <div className="app-search" ref={wrapRef}>
      <SearchField
        placeholder={t('homeDash.search')}
        shortcut="Ctrl + K"
        value={query}
        onChange={(value) => {
          setQuery(value);
          setIsOpen(true);
        }}
      />

      {showPanel ? (
        <div className="app-search-panel" role="listbox" aria-label={t('homeDash.search')}>
          {results.length === 0 ? (
            <p className="app-search-empty">{isLoading ? t('common.loading') : t('homeDash.noResults')}</p>
          ) : (
            results.map((result) => {
              const Icon = result.type === 'task' ? CheckSquare : result.type === 'note' ? FileText : Folder;
              return (
                <button
                  key={`${result.type}-${result.id}`}
                  type="button"
                  className="app-search-row"
                  role="option"
                  aria-selected={false}
                  onClick={() => go(result)}
                >
                  <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                  <span className="app-search-title">{result.title}</span>
                  <span className="app-search-meta">{searchMetaLabel(t, result.type, result.meta)}</span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
