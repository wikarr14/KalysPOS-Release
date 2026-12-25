// KalysPOS Cloud Sync Worker (Cloudflare Workers + D1, gratis).
// Deploy Worker ini, buat database D1 dengan binding DB, lalu isi secret SYNC_SECRET.
// Aplikasi KalysPOS memakai URL Worker ini dengan kunci yang sama.

const MAX_DEVICES = 3;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      await ensureSchema(env);
      if (path === "/ping") return await ping(request, env, url);
      if (path === "/events") {
        if (request.method === "GET") return await pullEvents(request, env, url);
        if (request.method === "POST") return await pushEvents(request, env);
      }
      if (path === "/devices" && request.method === "GET") return await listDevices(request, env, url);
      if (path === "/devices/remove" && request.method === "POST") {
        return await removeDevice(request, env);
      }
      return json({ ok: false, error: "Endpoint tidak dikenal" }, 404);
    } catch (error) {
      return json({ ok: false, error: String(error && error.message ? error.message : error) }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    await ensureSchema(env);
    const cutoff = Date.now() - 730 * 24 * 60 * 60 * 1000;
    await env.DB.prepare("DELETE FROM events WHERE created_at < ?").bind(cutoff).run();
  },
};

let schemaReady = false;

async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS events (" +
        "id TEXT NOT NULL, room TEXT NOT NULL, created_at INTEGER NOT NULL, " +
        "type TEXT NOT NULL, payload TEXT NOT NULL, device TEXT NOT NULL, " +
        "PRIMARY KEY (room, id))",
    ),
    env.DB.prepare(
      "CREATE INDEX IF NOT EXISTS idx_events_room_time ON events(room, created_at)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS devices (" +
        "room TEXT NOT NULL, device TEXT NOT NULL, last_seen INTEGER NOT NULL, " +
        "PRIMARY KEY (room, device))",
    ),
  ]);
  schemaReady = true;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(signed)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function authorized(request, env, room) {
  if (!room || !/^[a-f0-9]{16,64}$/i.test(room)) return false;
  const secret = env.SYNC_SECRET || "";
  if (!secret) return false;
  const token = request.headers.get("X-Sync-Token") || "";
  return token.toLowerCase() === (await hmacHex(secret, room));
}

async function registerDevice(env, room, device) {
  if (!device) return { ok: true };
  const existing = await env.DB.prepare(
    "SELECT device FROM devices WHERE room = ? AND device = ?",
  ).bind(room, device).first();
  if (existing) {
    await env.DB.prepare(
      "UPDATE devices SET last_seen = ? WHERE room = ? AND device = ?",
    ).bind(Date.now(), room, device).run();
    return { ok: true };
  }
  const countRow = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM devices WHERE room = ?",
  ).bind(room).first();
  const total = countRow ? Number(countRow.total) : 0;
  if (total >= MAX_DEVICES) {
    return { ok: false, error: "Maksimal 3 HP untuk serial ini. Cabut HP lama di Sinkronisasi Cloud." };
  }
  await env.DB.prepare(
    "INSERT OR IGNORE INTO devices (room, device, last_seen) VALUES (?, ?, ?)",
  ).bind(room, device, Date.now()).run();
  return { ok: true };
}

async function ping(request, env, url) {
  const room = url.searchParams.get("room") || "";
  if (!(await authorized(request, env, room))) return json({ ok: false, error: "Kunci server tidak cocok" }, 403);
  return json({ ok: true, version: "v1", maxDevices: MAX_DEVICES });
}

async function pullEvents(request, env, url) {
  const room = url.searchParams.get("room") || "";
  if (!(await authorized(request, env, room))) return json({ ok: false, error: "Kunci server tidak cocok" }, 403);
  const device = url.searchParams.get("device") || "";
  const since = Number(url.searchParams.get("since") || "0");
  const registered = await registerDevice(env, room, device);
  if (!registered.ok) return json({ ok: false, error: registered.error }, 403);
  const rows = await env.DB.prepare(
    "SELECT id, created_at, type, payload, device FROM events " +
      "WHERE room = ? AND created_at > ? AND device != ? " +
      "ORDER BY created_at ASC LIMIT 300",
  ).bind(room, since, device).all();
  const events = (rows.results || []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    type: row.type,
    payload: row.payload,
    device: row.device,
  }));
  return json({ ok: true, events });
}

async function pushEvents(request, env) {
  const body = await request.json();
  const room = String(body.room || "");
  if (!(await authorized(request, env, room))) return json({ ok: false, error: "Kunci server tidak cocok" }, 403);
  const device = String(body.device || "");
  const registered = await registerDevice(env, room, device);
  if (!registered.ok) return json({ ok: false, error: registered.error }, 403);
  const events = Array.isArray(body.events) ? body.events : [];
  if (events.length === 0) return json({ ok: true, synced: 0 });
  const statements = events.map((event) =>
    env.DB.prepare(
      "INSERT OR IGNORE INTO events (id, room, created_at, type, payload, device) " +
        "VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(
      String(event.id || ""),
      room,
      Number(event.createdAt || 0),
      String(event.type || ""),
      String(event.payload || ""),
      String(event.device || device),
    ),
  );
  await env.DB.batch(statements);
  return json({ ok: true, synced: events.length });
}

async function listDevices(request, env, url) {
  const room = url.searchParams.get("room") || "";
  if (!(await authorized(request, env, room))) return json({ ok: false, error: "Kunci server tidak cocok" }, 403);
  const rows = await env.DB.prepare(
    "SELECT device, last_seen FROM devices WHERE room = ? ORDER BY last_seen DESC",
  ).bind(room).all();
  return json({ ok: true, devices: rows.results || [] });
}

async function removeDevice(request, env) {
  const body = await request.json();
  const room = String(body.room || "");
  if (!(await authorized(request, env, room))) return json({ ok: false, error: "Kunci server tidak cocok" }, 403);
  const device = String(body.device || "");
  if (!device) return json({ ok: false, error: "Perangkat kosong" }, 400);
  await env.DB.prepare("DELETE FROM devices WHERE room = ? AND device = ?").bind(room, device).run();
  return json({ ok: true });
}
