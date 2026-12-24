export async function api<T = { ok: true }>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `Request failed (${res.status})`);
  return json as T;
}

/** Retries network failures with back-off; waits while the computer is offline. */
export async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 1; ; i++) {
    if (!navigator.onLine) await new Promise((r) => window.addEventListener("online", r, { once: true }));
    try { return await fn(); }
    catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 800 * 2 ** (i - 1)));
    }
  }
}

export interface Gate { paused: boolean; stopped: boolean }
export const whilePaused = async (g: Gate) => { while (g.paused && !g.stopped) await new Promise((r) => setTimeout(r, 200)); };

/** Folder name is dropped from the path so re-selecting a renamed or moved folder still resumes. */
export function relPathOf(f: File) {
  const p = f.webkitRelativePath || f.name;
  return p.includes("/") ? p.slice(p.indexOf("/") + 1) : p;
}
export const isJunk = (path: string) => path.split("/").some((s) => s.startsWith(".") || /^(thumbs\.db|desktop\.ini|__macosx)$/i.test(s));
