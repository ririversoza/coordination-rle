'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Names } from '@/lib/replay/names';
import { withoutCodes } from '@/lib/replay/plain';
import type { Json } from '@/lib/replay/scenes';
import styles from './replay.module.css';

// A tool result as a page: objects as labelled rows, lists or maps of like objects as tables, text
// as text. `compact` (a chat bubble) puts each row of a table on one line instead. An ID the task
// names reads as its name, a code such as 'partial_refund' as words, money with two decimals. Text
// nodes only, never markup.

const MAX_ROWS = 50;

export const NamesContext = createContext<Names>({});

// 'order_number' and 'orderNumber' both read 'Order number'; 'vendor_id' and 'vendorId' read 'Vendor'.
function label(key: string): string {
  if (key === 'id') return 'ID';
  const words = key
    .replace(/(_id|Id)$/, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type Row = { [key: string]: Json };

const isObject = (value: Json): value is Row =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const MONEY = /(amount|price|total|subtotal|cost|tax|discount|monthly|refunded|balance)$/i;
const CODE = /^[a-z]+(_[a-z]+)+$/;
// Fields a one-line row shows bare; any other is shown with its label.
const BARE = new Set([
  'kind',
  'status',
  'item',
  'name',
  'label',
  'store',
  'plan',
  'variant',
  'subject',
]);

function scalar(value: Json, names: Names, key = ''): string {
  if (value === null) return '—';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') return MONEY.test(key) ? value.toFixed(2) : String(value);
  if (Array.isArray(value)) return value.map((v) => scalar(v, names)).join(', ');
  if (isObject(value)) return line(value, names);
  if (key !== 'id' && Object.hasOwn(names, value)) return names[value];
  if (CODE.test(value)) return value.replaceAll('_', ' ');
  return /\s/.test(value) ? withoutCodes(value, names) : value;
}

// A row on one line: its fields but the ID, unlabelled where the value says what it is.
function line(row: Row, names: Names): string {
  const fields = Object.entries(row).filter(
    ([key]) => key !== 'id' || Object.keys(row).length === 1,
  );
  return fields
    .map(([key, v]) =>
      BARE.has(key)
        ? scalar(v, names, key)
        : `${label(key).toLowerCase()} ${scalar(v, names, key)}`,
    )
    .join(' · ');
}

function rows(rows: Row[], compact: boolean, names: Names): ReactNode {
  if (compact)
    return (
      <ul className={styles.valueLines}>
        {rows.slice(0, MAX_ROWS).map((row, index) => (
          <li key={index}>{line(row, names)}</li>
        ))}
      </ul>
    );
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return (
    <table className={styles.valueTable}>
      <thead>
        <tr>
          {keys.map((key) => (
            <th key={key}>{label(key)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, MAX_ROWS).map((row, index) => (
          <tr key={index}>
            {keys.map((key) => (
              <td key={key}>{key in row ? <Value value={row[key]} field={key} /> : ''}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Value({
  value,
  compact = false,
  field = '',
}: {
  value: Json;
  compact?: boolean;
  // The key this value sits under, which says whether a number is money and a string an ID.
  field?: string;
}): ReactNode {
  const names = useContext(NamesContext);
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className={styles.dim}>none</span>;
    if (value.every(isObject)) return rows(value, compact, names);
    return <span>{value.map((v) => scalar(v, names)).join(', ')}</span>;
  }
  if (isObject(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return <span className={styles.dim}>none</span>;
    // A map of IDs to like objects (purchases, offers, variants) reads best as rows with the ID.
    if (entries.every(([, v]) => isObject(v)))
      return rows(
        entries.map(([id, v]) => ({ id, ...(v as Row) })),
        compact,
        names,
      );
    return (
      <dl className={compact ? styles.valueRowsCompact : styles.valueRows}>
        {entries.map(([key, v]) => (
          <div key={key}>
            <dt>{label(key)}</dt>
            <dd>
              <Value value={v} compact={compact} field={key} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return <span className={styles.prose}>{scalar(value, names, field)}</span>;
}
