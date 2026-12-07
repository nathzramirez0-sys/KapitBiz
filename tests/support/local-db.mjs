// Builds a throw-away local Postgres (PGlite, runs inside Node — no install needed)
// loaded with the real KapitBiz migration, locations and sample data.
// Used by the automated tests and by `npm run demo`.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');

export async function createLocalDb({ withSamples = true, adminEmail = null } = {}) {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = await PGlite.create();
  await db.exec(read('tests/support/supabase-stubs.sql'));
  await db.exec(read('supabase/migrations/001_schema.sql'));
  await db.exec(read('supabase/seed/002_locations.sql'));
  if (withSamples) await db.exec(read('supabase/seed/003_sample_data.sql'));
  if (adminEmail) {
    await db.query(`with u as (insert into auth.users (email) values ($1) returning id, email)
                    insert into public.admins (user_id, email) select id, email from u`, [adminEmail]);
  }
  return db;
}

/** Runs a callback as a Supabase role (anon / authenticated) inside a transaction that is rolled back. */
export async function asRole(db, role, sub, fn) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role === 'authenticated' ? 'authenticated' : 'anon'}`);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`,
      [JSON.stringify(sub ? { role, sub } : { role })]);
    const result = await fn(tx);
    await tx.rollback();
    return result;
  });
}

export { ROOT, read };
