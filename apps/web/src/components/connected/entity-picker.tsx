'use client';

// Life OS — EntityPicker: one searchable, paged selector for every link
// field, backed by GET /api/entities/options. Deterministic UI only — typing
// filters, arrows move, Enter picks, Escape closes, and "None" clears.

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { connectedApi, type EntityOption, type EntityType } from '@/lib/connected';

export interface EntityPickerProps {
  type: EntityType;
  /** Selected id, or null/'' for none. */
  value: string | null;
  /** Label for the current value when known (avoids a lookup flash). */
  valueLabel?: string | null;
  onChange: (id: string | null, option: EntityOption | null) => void;
  label: string;
  disabled?: boolean;
  /** Hide the clear/none choice (required link). */
  required?: boolean;
  excludeId?: string;
}

export function EntityPicker({
  type,
  value,
  valueLabel,
  onChange,
  label,
  disabled,
  required,
  excludeId,
}: EntityPickerProps) {
  const { t } = useTranslation();
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<EntityOption[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pickedLabel, setPickedLabel] = useState<string | null>(null);

  const shownLabel = value ? (valueLabel ?? pickedLabel) : null;

  const load = useCallback(
    async (q: string, nextPage: number, append: boolean) => {
      setLoading(true);
      setError(false);
      try {
        const res = await connectedApi.options(type, q, nextPage, 20);
        const items = (res.items ?? []).filter((item) => item.id !== excludeId);
        setOptions((prev) => (append ? [...prev, ...items] : items));
        setPage(nextPage);
        setHasMore(Boolean(res.hasMore));
        if (!append) setActiveIndex(0);
      } catch {
        setError(true);
        if (!append) setOptions([]);
      } finally {
        setLoading(false);
      }
    },
    [type, excludeId]
  );

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => void load(query.trim(), 1, false), query ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [open, query, load]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onClickAway = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onClickAway);
    return () => window.removeEventListener('mousedown', onClickAway);
  }, [open]);

  const pick = (option: EntityOption | null) => {
    setPickedLabel(option?.title ?? null);
    onChange(option?.id ?? null, option);
    setOpen(false);
    setQuery('');
  };

  // Row 0 is "None" when clearing is allowed; options follow it.
  const rowCount = options.length + (required ? 0 : 1);
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => Math.min(rowCount - 1, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!required && activeIndex === 0) pick(null);
      else {
        const option = options[activeIndex - (required ? 0 : 1)];
        if (option) pick(option);
      }
    }
  };

  return (
    <div className="cx-picker" ref={wrapRef}>
      <button
        type="button"
        className="cx-picker-button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${label}: ${shownLabel ?? t('connected.picker.none')}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span dir="auto" className={`cx-picker-value${shownLabel ? '' : ' cx-picker-value--empty'}`}>
          {shownLabel ?? t('connected.picker.none')}
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {value && !required && !disabled ? (
        <button
          type="button"
          className="ui-row-action"
          aria-label={t('connected.picker.clear')}
          onClick={() => pick(null)}
        >
          <X size={13} aria-hidden="true" /> {t('connected.picker.clear')}
        </button>
      ) : null}
      {open ? (
        <div className="cx-picker-panel">
          <input
            ref={searchRef}
            type="search"
            className="cx-picker-search"
            value={query}
            placeholder={t('connected.picker.search')}
            aria-label={`${label}: ${t('connected.picker.search')}`}
            aria-controls={listId}
            aria-activedescendant={`${listId}-${activeIndex}`}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <div className="cx-picker-list" role="listbox" id={listId} aria-label={label}>
            {!required ? (
              <button
                type="button"
                id={`${listId}-0`}
                role="option"
                aria-selected={!value}
                data-active={activeIndex === 0}
                className="cx-picker-option"
                onMouseEnter={() => setActiveIndex(0)}
                onClick={() => pick(null)}
              >
                {t('connected.picker.none')}
              </button>
            ) : null}
            {options.map((option, index) => {
              const row = index + (required ? 0 : 1);
              return (
                <button
                  key={option.id}
                  type="button"
                  id={`${listId}-${row}`}
                  role="option"
                  aria-selected={value === option.id}
                  data-active={activeIndex === row}
                  className="cx-picker-option"
                  onMouseEnter={() => setActiveIndex(row)}
                  onClick={() => pick(option)}
                >
                  <span dir="auto">{option.title}</span>
                  {option.context ? (
                    <span dir="auto" className="cx-picker-context">
                      {option.context}
                    </span>
                  ) : null}
                </button>
              );
            })}
            {loading ? <p className="cx-picker-note">{t('connected.picker.loading')}</p> : null}
            {!loading && error ? (
              <p className="cx-picker-note" role="alert">
                {t('connected.picker.error')}{' '}
                <button type="button" className="ui-row-action" onClick={() => void load(query.trim(), 1, false)}>
                  {t('connected.picker.retry')}
                </button>
              </p>
            ) : null}
            {!loading && !error && options.length === 0 ? (
              <p className="cx-picker-note">{t('connected.picker.noResults')}</p>
            ) : null}
            {hasMore && !loading ? (
              <button
                type="button"
                className="cx-picker-more"
                onClick={() => void load(query.trim(), page + 1, true)}
              >
                {t('connected.picker.loadMore')}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
