/// <reference types="node" />
// A stand-in for Cloudflare D1 built on Node's own SQLite, with every real
// migration applied, so the posts tests run real SQL. Only the parts of the
// D1 API that the Worker uses are here.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const MIGRATIONS = join(import.meta.dirname, "..", "..", "migrations");

type Value = string | number | null;

// D1 refuses LIKE and GLOB patterns longer than 50 bytes ("LIKE or GLOB
// pattern too complex"). Node's SQLite allows far longer ones, so this
// stand-in refuses them too, or the tests would pass where D1 fails.
function checkPatterns(sql: string, values: Value[]) {
  if (!/\b(LIKE|GLOB)\b/i.test(sql)) return;
  for (const v of values) {
    if (typeof v === "string" && new TextEncoder().encode(v).length > 50) {
      throw new Error("D1_ERROR: LIKE or GLOB pattern too complex");
    }
  }
}

class Statement {
  constructor(
    private db: DatabaseSync,
    private sql: string,
    private values: Value[] = [],
  ) {
    checkPatterns(sql, values);
  }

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

// A stand-in for an R2 bucket that keeps objects in memory.
export function makeR2() {
  const store = new Map<
    string,
    { value: Uint8Array; httpMetadata: { contentType?: string } }
  >();
  return {
    store,
    async put(
      key: string,
      value: Uint8Array,
      opts?: { httpMetadata?: { contentType?: string } },
    ) {
      store.set(key, {
        value: value.slice(),
        httpMetadata: opts?.httpMetadata ?? {},
      });
    },
    async get(key: string) {
      const hit = store.get(key);
      if (!hit) return null;
      return {
        body: new Blob([hit.value]).stream(),
        httpMetadata: hit.httpMetadata,
      };
    },
    async delete(key: string) {
      store.delete(key);
    },
  };
}
