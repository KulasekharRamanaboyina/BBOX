'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export interface DepartmentOption {
  slug: string;
  name: string;
  description?: string | null;
}

/** Shown until the database answers, and in demo mode. */
export const DEFAULT_DEPARTMENTS: DepartmentOption[] = [
  { slug: 'executive-ops', name: 'Executive & Operations' },
  { slug: 'finance-accounts', name: 'Finance & Accounts' },
  { slug: 'production-vfx', name: 'Production & VFX' },
  { slug: 'tech-core', name: 'Technology & Engineering' },
  { slug: 'hr-internal', name: 'Human Resources' },
];

const DEMO = process.env.NEXT_PUBLIC_BYPASS_AUTH === 'true';

export const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

const byName = (a: DepartmentOption, b: DepartmentOption) => a.name.localeCompare(b.name);

// Shared across every picker on the page so a new department shows up everywhere.
let cache: DepartmentOption[] | null = null;
const listeners = new Set<(d: DepartmentOption[]) => void>();
const publish = (list: DepartmentOption[]) => {
  cache = [...list].sort(byName);
  listeners.forEach((l) => l(cache!));
};

async function fetchDepartments(): Promise<DepartmentOption[]> {
  if (DEMO) return cache ?? [...DEFAULT_DEPARTMENTS].sort(byName);
  const { data, error } = await createClient().rpc('list_departments');
  if (error || !Array.isArray(data) || data.length === 0) return cache ?? [...DEFAULT_DEPARTMENTS].sort(byName);
  return (data as DepartmentOption[]).map((d) => ({ slug: d.slug, name: d.name, description: d.description }));
}

/** Any member can add a department. Returns the new department. */
export async function createDepartment(name: string, description?: string): Promise<DepartmentOption> {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean.length < 2) throw new Error('Give the department a name.');
  const current = cache ?? DEFAULT_DEPARTMENTS;

  if (DEMO) {
    const slug = slugify(clean);
    if (!slug) throw new Error('Use letters or numbers in the department name.');
    if (current.some((d) => d.slug === slug || d.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error(`A department called ${clean} already exists.`);
    }
    const dept = { slug, name: clean, description: description?.trim() || null };
    publish([...current, dept]);
    return dept;
  }

  const { data, error } = await createClient().rpc('create_department', {
    p_name: clean,
    p_description: description?.trim() || null,
  });
  if (error) throw new Error(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as DepartmentOption | undefined;
  if (!row) throw new Error('Could not create the department.');
  const dept = { slug: row.slug, name: row.name, description: row.description };
  publish([...current.filter((d) => d.slug !== dept.slug), dept]);
  return dept;
}

/** The organisation's departments, kept in step across the page. */
export function useDepartments() {
  const [departments, setDepartments] = useState<DepartmentOption[]>(cache ?? [...DEFAULT_DEPARTMENTS].sort(byName));
  const [loading, setLoading] = useState(!cache);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      publish(await fetchDepartments());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    listeners.add(setDepartments);
    if (!cache) reload();
    return () => {
      listeners.delete(setDepartments);
    };
  }, [reload]);

  return { departments, loading, reload };
}

export const departmentName = (list: DepartmentOption[], slug: string) => list.find((d) => d.slug === slug)?.name || slug;
