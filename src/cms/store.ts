import { DurableObject } from 'cloudflare:workers';
import type { Compiled, Summary } from './content';

export class SiteContent extends DurableObject {
  private get sql() {
    return this.ctx.storage.sql;
  }
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS pages (
        path TEXT PRIMARY KEY, revision INTEGER NOT NULL, working TEXT NOT NULL,
        live TEXT, summary TEXT NOT NULL, listing TEXT
      );
      CREATE TABLE IF NOT EXISTS media (
        src TEXT PRIMARY KEY, bytes BLOB NOT NULL, published INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS sessions (
        digest TEXT PRIMARY KEY, expires INTEGER NOT NULL
      );
    `);
  }
  async startSession(hash: string, expires: number) {
    this.sql.exec('DELETE FROM sessions WHERE expires <= ?', Date.now());
    this.sql.exec('INSERT INTO sessions VALUES (?,?)', hash, expires);
  }
  async validSession(hash: string) {
    return (
      this.sql
        .exec(
          'SELECT 1 FROM sessions WHERE digest=? AND expires>?',
          hash,
          Date.now(),
        )
        .toArray().length === 1
    );
  }
  async logout(hash: string) {
    this.sql.exec('DELETE FROM sessions WHERE digest=?', hash);
  }
  async upload(bytes: ArrayBuffer) {
    const src = '/media/' + crypto.randomUUID() + '.webp';
    this.sql.exec('INSERT INTO media(src,bytes) VALUES (?,?)', src, bytes);
    return src;
  }
  async media(src: string, admin: boolean) {
    return this.sql
      .exec<{ bytes: ArrayBuffer; published: number }>(
        'SELECT bytes,published FROM media WHERE src=? AND (published=1 OR ?=1)',
        src,
        Number(admin),
      )
      .toArray()[0];
  }
  async list() {
    return this.sql
      .exec<{ summary: string }>('SELECT summary FROM pages')
      .toArray()
      .map((row) => JSON.parse(row.summary) as Summary);
  }
  async read(path: string, preview = false) {
    const row = this.sql
      .exec<{ value: string | null }>(
        'SELECT CASE WHEN ? THEN working ELSE live END AS value FROM pages WHERE path=?',
        Number(preview),
        path,
      )
      .toArray()[0];
    return row?.value ?? null;
  }
  async listings() {
    return this.sql
      .exec<{ listing: string }>(
        "SELECT listing FROM pages WHERE listing IS NOT NULL AND path LIKE '/guides/%' AND path <> '/guides/'",
      )
      .toArray()
      .map((row) => JSON.parse(row.listing) as Summary);
  }
  async save(json: string, publish: boolean) {
    const value = JSON.parse(json) as Compiled;
    const { data } = value;
    return this.ctx.storage.transactionSync(() => {
      const existing = this.sql
        .exec<{ revision: number; listing: string | null }>(
          'SELECT revision,listing FROM pages WHERE path=?',
          data.path,
        )
        .toArray()[0];
      if ((existing?.revision ?? 0) !== data.revision)
        return { error: 'conflict' } as const;
      for (const src of value.images) {
        if (
          !this.sql.exec('SELECT 1 FROM media WHERE src=?', src).toArray()
            .length
        )
          return { error: 'image' } as const;
      }
      if (publish)
        for (const src of value.images)
          this.sql.exec('UPDATE media SET published=1 WHERE src=?', src);
      data.revision++;
      const metadata = { ...data, sections: undefined };
      const summary: Summary = {
        ...metadata,
        draft: !publish,
        published: publish || !!existing?.listing,
        updated: new Date().toISOString(),
      };
      const body = JSON.stringify(value),
        info = JSON.stringify(summary);
      this.sql.exec(
        `INSERT INTO pages VALUES (?,?,?,?,?,?)
          ON CONFLICT(path) DO UPDATE SET revision=excluded.revision,working=excluded.working,
          live=COALESCE(excluded.live,pages.live),summary=excluded.summary,
          listing=COALESCE(excluded.listing,pages.listing)`,
        data.path,
        data.revision,
        body,
        publish ? body : null,
        info,
        publish ? info : null,
      );
      return { summary };
    });
  }
}

export const store = (env: Env) => env.CONTENT.getByName('site');
