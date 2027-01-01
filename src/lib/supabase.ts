/**
 * Data layer.
 *
 * Production: set DATABASE_URL to any Postgres connection string — including
 * Supabase's (Dashboard → Settings → Database → Connection string).
 *
 * Local dev: leave DATABASE_URL empty and the app boots an embedded Postgres
 * (pg-mem) with the schema created automatically from
 * supabase/migrations/001_init.sql, so `npm run dev` works with zero setup.
 *
 * The query surface mirrors the small subset of the PostgREST/supabase-js API
 * this app uses, so call sites read like ordinary supabase queries.
 */
import pg from 'pg';
import { newDb, DataType } from 'pg-mem';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

type Row = Record<string, any>;

type GlobalState = typeof globalThis & {
  __smmPanelPool?: any;
  __smmPanelInitializing?: Promise<void>;
};
const globalState = globalThis as GlobalState;

async function getPool(): Promise<any> {
  // Next.js can compile each route in its own module graph during dev. Keep the
  // embedded database on globalThis so every route shares one database.
  if (globalState.__smmPanelPool) return globalState.__smmPanelPool;
  if (!globalState.__smmPanelInitializing) globalState.__smmPanelInitializing = init();
  try {
    await globalState.__smmPanelInitializing;
  } catch (error) {
    globalState.__smmPanelInitializing = undefined;
    throw error;
  }
  return globalState.__smmPanelPool;
}

async function init() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const p = new pg.Pool({ connectionString: url, max: 8 });
    // Fail fast with a clear message if the database is unreachable.
    const check = await p.query('select 1');
    if (!check) throw new Error('DATABASE_URL connection failed');
    globalState.__smmPanelPool = p;
    return;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'DATABASE_URL is not set. Add your Postgres connection string (Supabase → Settings → Database → Connection string) to the environment.'
    );
  }

  const mem = newDb({ noAstCoverageCheck: true });
  mem.public.registerFunction({
    name: 'gen_random_uuid',
    args: [],
    returns: DataType.uuid,
    implementation: () => crypto.randomUUID(),
  });
  globalState.__smmPanelPool = new (mem.adapters.createPg().Pool)();
  const pool = globalState.__smmPanelPool;

  const migration = path.join(process.cwd(), 'supabase', 'migrations', '001_init.sql');
  const sql = fs.readFileSync(migration, 'utf8');
  // pg-mem does not understand `--` comments, so strip them before splitting.
  const cleaned = sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  for (const statement of cleaned.split(';')) {
    const trimmed = statement.trim();
    if (trimmed.length) await pool.query(trimmed);
  }
}

function normalize(value: unknown): unknown {
  if (value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && value !== null) return JSON.stringify(value);
  return value;
}

const qident = (name: string) => `"${String(name).replace(/"/g, '""')}"`;

// pg-mem evaluates a default gen_random_uuid() only once per statement. Supplying
// the UUID explicitly keeps local development behaviour identical to Postgres.
const ID_TABLES = new Set(['services', 'orders', 'payments', 'sync_logs']);
function withGeneratedId(table: string, row: Row): Row {
  if (!ID_TABLES.has(table) || row.id) return row;
  return { ...row, id: crypto.randomUUID() };
}

type Filter = { col: string; op: string; val: any; negate?: boolean };
type OrderTerm = { col: string; asc: boolean };

class QueryBuilder {
  private table: string;
  private cols = '*';
  private filters: Filter[] = [];
  private orders: OrderTerm[] = [];
  private limitN: number | null = null;
  private countExact = false;
  private head = false;
  private mode: 'select' | 'insert' | 'update' | 'upsert' = 'select';
  private payload: any = null;
  private onConflict: string | null = null;
  private returning = false;
  private singleRow = false;

  constructor(table: string) {
    this.table = table;
  }

  select(cols?: string, opts?: { count?: 'exact'; head?: boolean }) {
    if (cols) this.cols = cols;
    if (opts?.count === 'exact') this.countExact = true;
    if (opts?.head) this.head = true;
    this.returning = true;
    return this;
  }

  private filter(col: string, op: string, val: any) {
    this.filters.push({ col, op, val });
    return this;
  }
  eq(col: string, val: any) { return this.filter(col, '=', val); }
  neq(col: string, val: any) { return this.filter(col, '<>', val); }
  gt(col: string, val: any) { return this.filter(col, '>', val); }
  gte(col: string, val: any) { return this.filter(col, '>=', val); }
  lt(col: string, val: any) { return this.filter(col, '<', val); }
  lte(col: string, val: any) { return this.filter(col, '<=', val); }
  is(col: string, val: any) { return this.filter(col, 'is', val); }
  not(col: string, op: string, val: any) {
    this.filters.push({ col, op, val, negate: true });
    return this;
  }
  in(col: string, vals: any[]) { return this.filter(col, 'in', vals); }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending !== false });
    return this;
  }
  limit(n: number) { this.limitN = n; return this; }
  maybeSingle() { this.singleRow = true; this.limitN = 1; return this; }
  single() { this.singleRow = true; this.limitN = 1; return this; }

  insert(row: Row | Row[]) { this.mode = 'insert'; this.payload = row; return this; }
  update(patch: Row) { this.mode = 'update'; this.payload = patch; return this; }
  upsert(row: Row, opts?: { onConflict?: string }) {
    this.mode = 'upsert';
    this.payload = row;
    this.onConflict = opts?.onConflict ?? null;
    return this;
  }

  then(onFulfilled: (value: any) => any, onRejected?: (reason: any) => any) {
    return this.execute().then(onFulfilled, onRejected);
  }

  private buildWhere(offset = 0): { sql: string; params: any[] } {
    const parts: string[] = [];
    const params: any[] = [];
    for (const f of this.filters) {
      const col = qident(f.col);
      let clause: string;
      if (f.op === 'in') {
        const vals = Array.isArray(f.val) ? f.val : [f.val];
        const ph = vals.map((v) => {
          params.push(normalize(v));
          return `$${offset + params.length}`;
        });
        clause = `${col} IN (${ph.join(', ')})`;
      } else if (f.op === 'is') {
        clause = `${col} IS ${f.val === null ? 'NULL' : 'NOT NULL'}`;
      } else {
        params.push(normalize(f.val));
        clause = `${col} ${f.op} $${offset + params.length}`;
      }
      parts.push(f.negate ? `NOT (${clause})` : clause);
    }
    return { sql: parts.join(' AND '), params };
  }

  private columnList(): string {
    if (this.cols.trim() === '*') return '*';
    return this.cols
      .split(',')
      .map((c) => qident(c.trim()))
      .join(', ');
  }

  private async execute(): Promise<{ data: any; error: any; count: number | null }> {
    const p = await getPool();
    try {
      if (this.mode === 'insert') return await this.doInsert(p);
      if (this.mode === 'update') return await this.doUpdate(p);
      if (this.mode === 'upsert') return await this.doUpsert(p);
      return await this.doSelect(p);
    } catch (e: any) {
      return { data: null, error: { message: e?.message ?? String(e) }, count: null };
    }
  }

  private async doSelect(p: any) {
    const where = this.buildWhere();
    let sql = `SELECT ${this.countExact && this.head ? 'count(*)' : this.columnList()} FROM ${qident('smm')}.${qident(this.table)}`;
    if (where.sql) sql += ` WHERE ${where.sql}`;
    if (this.orders.length) {
      sql += ` ORDER BY ${this.orders.map((o) => `${qident(o.col)} ${o.asc ? 'ASC' : 'DESC'}`).join(', ')}`;
    }
    if (this.limitN != null) sql += ` LIMIT ${Number(this.limitN)}`;

    const res = await p.query(sql, where.params);
    if (this.head && this.countExact) {
      return { data: null, error: null, count: Number(res.rows[0]?.count ?? 0) };
    }
    if (this.singleRow) return { data: res.rows[0] ?? null, error: null, count: null };
    return { data: res.rows, error: null, count: this.countExact ? res.rows.length : null };
  }

  private async doInsert(p: any) {
    const rows: Row[] = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((row: Row) =>
      withGeneratedId(this.table, row)
    );
    const cols = Object.keys(rows[0]);
    const params: any[] = [];
    const valueRows = rows.map((row) => {
      const ph = cols.map((c) => {
        params.push(normalize(row[c]));
        return `$${params.length}`;
      });
      return `(${ph.join(', ')})`;
    });

    let sql = `INSERT INTO ${qident('smm')}.${qident(this.table)} (${cols.map(qident).join(', ')}) VALUES ${valueRows.join(', ')}`;
    if (this.returning) sql += ' RETURNING *';
    const res = await p.query(sql, params);
    if (!this.returning) return { data: null, error: null, count: null };
    if (this.singleRow) return { data: res.rows[0] ?? null, error: null, count: null };
    return { data: res.rows, error: null, count: null };
  }

  private async doUpdate(p: any) {
    const patch = this.payload ?? {};
    const cols = Object.keys(patch);
    if (!cols.length) return { data: null, error: null, count: null };
    const params: any[] = cols.map((c) => normalize(patch[c]));
    let sql = `UPDATE ${qident('smm')}.${qident(this.table)} SET ${cols.map((c, i) => `${qident(c)} = $${i + 1}`).join(', ')}`;
    const where = this.buildWhere(params.length);
    if (where.sql) sql += ` WHERE ${where.sql}`;
    params.push(...where.params);
    if (this.returning) sql += ' RETURNING *';
    const res = await p.query(sql, params);
    if (!this.returning) return { data: null, error: null, count: null };
    if (this.singleRow) return { data: res.rows[0] ?? null, error: null, count: null };
    return { data: res.rows, error: null, count: null };
  }

  private async doUpsert(p: any) {
    const row = withGeneratedId(this.table, this.payload ?? {});
    const cols = Object.keys(row);
    const params: any[] = cols.map((c) => normalize(row[c]));
    let sql = `INSERT INTO ${qident('smm')}.${qident(this.table)} (${cols.map(qident).join(', ')}) VALUES (${cols
      .map((_, i) => `$${i + 1}`)
      .join(', ')})`;

    if (this.onConflict) {
      const conflict = qident(this.onConflict);
      const setCols = cols.filter((c) => c !== this.onConflict);
      sql += setCols.length
        ? ` ON CONFLICT (${conflict}) DO UPDATE SET ${setCols.map((c) => `${qident(c)} = EXCLUDED.${qident(c)}`).join(', ')}`
        : ` ON CONFLICT (${conflict}) DO NOTHING`;
    }
    if (this.returning) sql += ' RETURNING *';
    const res = await p.query(sql, params);
    if (!this.returning) return { data: null, error: null, count: null };
    if (this.singleRow) return { data: res.rows[0] ?? null, error: null, count: null };
    return { data: res.rows, error: null, count: null };
  }
}

export const db = {
  from(table: string) {
    return new QueryBuilder(table);
  },
};

export type Db = typeof db;
