'use client';

import React, { useEffect, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { createDepartment, useDepartments } from '@/lib/data/departments';

const NEW = '__new__';

/**
 * Department picker. With allowCreate, its last option, "New department…",
 * turns it into a name field so any member can add one on the spot.
 */
export function DepartmentSelect({
  id,
  value,
  onChange,
  className,
  allowCreate = false,
}: {
  id?: string;
  value: string;
  onChange: (slug: string) => void;
  className?: string;
  allowCreate?: boolean;
}) {
  const { departments } = useDepartments();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pick the first department once the list arrives, if nothing valid is chosen.
  useEffect(() => {
    if (departments.length && !departments.some((d) => d.slug === value)) onChange(departments[0].slug);
  }, [departments, value, onChange]);

  const cancel = () => {
    setAdding(false);
    setName('');
    setError(null);
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const dept = await createDepartment(name);
      onChange(dept.slug);
      cancel();
    } catch (err: any) {
      setError(err?.message || 'Could not create the department.');
    } finally {
      setBusy(false);
    }
  };

  if (adding) {
    return (
      <div>
        <div className="flex gap-1.5">
          <input
            id={id}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                save();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                cancel();
              }
            }}
            placeholder="New department name"
            aria-label="New department name"
            maxLength={150}
            className={`${className ?? ''} flex-1 min-w-0`}
          />
          <button
            type="button"
            onClick={save}
            disabled={busy || name.trim().length < 2}
            aria-label="Create department"
            title="Create department"
            className="shrink-0 w-10 rounded-xl btn-primary inline-flex items-center justify-center disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={cancel}
            aria-label="Cancel"
            title="Cancel"
            className="shrink-0 w-10 rounded-xl btn-secondary inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {error && <p className="mt-1 text-[12px] text-danger">{error}</p>}
      </div>
    );
  }

  return (
    <select
      id={id}
      value={value}
      onChange={(e) => (e.target.value === NEW ? setAdding(true) : onChange(e.target.value))}
      className={className}
    >
      {departments.map((d) => (
        <option key={d.slug} value={d.slug}>
          {d.name}
        </option>
      ))}
      {allowCreate && <option value={NEW}>+ New department…</option>}
    </select>
  );
}
