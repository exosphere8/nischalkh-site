/// <reference types="node" />
// A stand-in for Cloudflare D1 built on Node's own SQLite, with every real
// migration applied, so the posts tests run real SQL. Only the parts of the
// D1 API that the Worker uses are here.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const MIGRATIONS = join(import.meta.dirname, "..", "..", "migrations");

type Value = string | number | null;

class Statement {
  constructor(
    private db: DatabaseSync,
    private sql: string,
    private values: Value[] = [],
  ) {}

  bind(...values: unknown[]): Statement {
    const clean = values.map((v) => (v === undefined ? null : v)) as Value[];
    return new Statement(this.db, this.sql, clean);
  }

  async first<T>(): Promise<T | null> {
    const row = this.db.prepare(this.sql).get(...this.values);
    return (row as T) ?? null;
  }

  async all<T>(): Promise<{ results: T[] }> {
    return { results: this.db.prepare(this.sql).all(...this.values) as T[] };
  }

  async run(): Promise<{ meta: { changes: number } }> {
    const info = this.db.prepare(this.sql).run(...this.values);
    return { meta: { changes: Number(info.changes) } };
  }

  runSync(): void {
    this.db.prepare(this.sql).run(...this.values);
  }
}

export function makeD1() {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).sort()) {
    db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  return {
    raw: db,
    prepare: (sql: string) => new Statement(db, sql),
    async batch(statements: Statement[]) {
      db.exec("BEGIN");
      try {
        for (const s of statements) s.runSync();
        db.exec("COMMIT");
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
      return [];
    },
  };
}

// A stand-in for Workers KV that keeps values in memory.
export function makeKv() {
  const store = new Map<string, { value: ArrayBuffer; metadata: unknown }>();
  return {
    store,
    async put(key: string, value: Uint8Array, opts?: { metadata?: unknown }) {
      store.set(key, {
        value: value.slice().buffer as ArrayBuffer,
        metadata: opts?.metadata ?? null,
      });
    },
    async getWithMetadata(key: string) {
      const hit = store.get(key);
      return hit
        ? { value: hit.value, metadata: hit.metadata }
        : { value: null, metadata: null };
    },
    async delete(key: string) {
      store.delete(key);
    },
  };
}
