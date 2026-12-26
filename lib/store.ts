import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { emptyState, type State } from "./types.ts";

const KEY = "state.json";
const useBlob = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

/** Compressed responses carry a weak tag (W/"…"), which conditional writes reject. */
export const strongEtag = (t: string) => t.replace(/^W\//, "") || undefined;

async function load(): Promise<{ state: State; etag?: string }> {
  let raw: string | undefined, etag: string | undefined;
  if (useBlob()) {
    const r = await get(KEY, { access: "private", useCache: false, headers: { "accept-encoding": "identity" } });
    if (r?.statusCode === 200) { raw = await new Response(r.stream).text(); etag = strongEtag(r.blob.etag); }
  } else {
    if (process.env.VERCEL) throw new Error("No Blob store is connected to this project.");
    raw = await readFile(".data/" + KEY, "utf8").catch(() => undefined);
  }
  const base = emptyState();
  if (!raw) return { state: base };
  const s = JSON.parse(raw) as State;
  return { etag, state: { ...base, ...s, game: { ...base.game, ...s.game }, settings: { ...base.settings, ...s.settings } } };
}

export const readState = async () => (await load()).state;

let localLock: Promise<unknown> = Promise.resolve();

/**
 * Read, change and save the state. Writes are conditional on the version read, so two
 * requests can never overwrite each other. `change` may run more than once: keep it free of side effects.
 */
export async function update<T>(change: (s: State) => T): Promise<T> {
  if (!useBlob()) {
    const next = localLock.then(async () => {
      const { state } = await load();
      const out = change(state);
      await mkdir(".data", { recursive: true });
      await writeFile(".data/" + KEY, JSON.stringify(trim(state)));
      return out;
    });
    localLock = next.catch(() => {});
    return next;
  }
  for (let i = 0; ; i++) {
    const { state, etag } = await load();
    const out = change(state);
    try {
      await put(KEY, JSON.stringify(trim(state)), {
        access: "private", contentType: "application/json", cacheControlMaxAge: 60,
        ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
      });
      return out;
    } catch (e) {
      const raced = e instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(String(e)));
      if (!raced || i >= 6) { console.error("State save failed", { attempts: i + 1, etag, bytes: JSON.stringify(state).length }); throw e; }
      await new Promise((r) => setTimeout(r, 80 * 2 ** i * (0.5 + Math.random())));
    }
  }
}

function trim(s: State): State {
  s.runs = s.runs.slice(0, 20);
  const open = s.posts.filter((p) => ["review", "approved", "publishing"].includes(p.status));
  const closed = s.posts.filter((p) => !open.includes(p)).slice(0, 200);
  s.posts = [...open, ...closed];
  return s;
}
