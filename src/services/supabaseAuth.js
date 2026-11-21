import { createClient } from '@supabase/supabase-js';
import { authStorageKey } from './authStorageKey.js';

export const apiMode = import.meta.env.VITE_DATA_MODE === 'api';
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

function configureAuth() {
  if (!apiMode || !key?.startsWith('sb_publishable_') || key === 'sb_publishable_...') return null;
  try {
    const project = new URL(url);
    if (project.protocol !== 'https:' || project.username || project.password
      || project.pathname !== '/' || project.search || project.hash) return null;
    return createClient(project.origin, key, {
      auth: { storageKey: authStorageKey(project.hostname) },
    });
  } catch {
    return null;
  }
}

export const supabase = configureAuth();
