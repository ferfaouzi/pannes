// Branche api.js sur la base et le stockage privé de Supabase. core.js et seed.js sont copiés ici par tools/prepare.sh.
// deno-lint-ignore-file no-explicit-any
import postgres from 'postgres';
import './core.js';
import './seed.js';
import { makeApi } from './api.js';

const env = (k: string) => Deno.env.get(k) ?? '';
const base = env('SUPABASE_URL') + '/storage/v1/object/pannes-photos/';
const key = env('SUPABASE_SERVICE_ROLE_KEY');
const head = { Authorization: 'Bearer ' + key, apikey: key };
const photos = {
  // Une photo déjà envoyée n'est jamais remplacée.
  async put(id: string, data: string) {
    const r = await fetch(base + id, { method: 'POST', headers: { ...head, 'Content-Type': 'text/plain' }, body: data });
    if (r.ok) return void (await r.body?.cancel());
    const t = await r.text();
    if (!/Duplicate|already exists/i.test(t)) throw new Error('photo ' + r.status + ' ' + t);
  },
  async get(id: string) {
    const r = await fetch(base + id, { headers: head });
    if (r.ok) return await r.text();
    await r.body?.cancel();
    if (r.status === 400 || r.status === 404) return '';
    throw new Error('photo ' + r.status);
  },
};
const g = globalThis as any;
const sql = postgres(env('SUPABASE_DB_URL'), { prepare: false, max: 1, idle_timeout: 20 });
Deno.serve(makeApi({ sql, Core: g.Core, Seed: g.Seed, adminPass: env('ADMIN_PASS'), photos } as any));
