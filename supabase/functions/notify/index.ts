// Sends Shotgun Sitter iPhone alerts through Apple (APNs).
// The app calls this right after it sends a message, applies to a job, a carrier answers an application,
// a Shakedown Run changes (invite, accept, lock in, part ways), or a carrier invites a ready team to a job.
// It checks the caller really did that and sends each alert once. Apple key: APNS_KEY (the .p8 file's text),
// APNS_KEY_ID and APNS_TEAM_ID (both fall back to this app's own IDs), optionally APNS_TOPIC (defaults to com.shotgunsitter.app).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const FRESH_MS = 3 * 60 * 1000;
const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + "…" : t);
const first = (p: { name?: string | null; company?: string | null; handle?: string | null } | null) => (p?.company?.trim() || p?.handle?.trim() || "A driver");

// ---- Apple token (ES256 JWT), reused for 50 minutes ----
// Reads the Apple key forgivingly: APNS_KEY first, then a secret saved under the key's own ID by mistake.
// Logs only which names were used and whether they worked, never a key, token or message text.
const KEY_ID_DEFAULT = "6V93H6LL68", TEAM_ID_DEFAULT = "8F3MUYPB57";
let apnsJwt = "", apnsAt = 0, apnsKey: CryptoKey | null = null, apnsKid = "", apnsIss = "";
async function parseP8(raw: string | undefined): Promise<CryptoKey | null> {
  if (!raw) return null;
  const b64 = raw.replace(/\\n/g, "\n").replace(/-----[^-]*-----/g, "").replace(/(BEGIN|END)\s*(EC\s*)?PRIVATE\s*KEY/gi, "").replace(/[^A-Za-z0-9+/=]/g, "");
  if (b64.length < 100) return null;
  try {
    const bytes = Uint8Array.from(atob(b64.replace(/=+$/, "") + "=".repeat((4 - (b64.replace(/=+$/, "").length % 4)) % 4)), (c) => c.charCodeAt(0));
    return await crypto.subtle.importKey("pkcs8", bytes, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  } catch { return null; }
}
async function loadKey(): Promise<boolean> {
  if (apnsKey) return true;
  const seen: Record<string, string> = {};
  for (const name of ["APNS_KEY", KEY_ID_DEFAULT]) {
    const raw = Deno.env.get(name);
    if (!raw) { seen[name] = "missing"; continue; }
    const k = await parseP8(raw);
    seen[name] = k ? "ok" : "not a key";
    if (k) { apnsKey = k; break; }
  }
  const kidS = (Deno.env.get("APNS_KEY_ID") || "").trim(), issS = (Deno.env.get("APNS_TEAM_ID") || "").trim();
  // A Key ID pasted into the Team ID box (or the other way round) is ignored.
  const kidOk = /^[A-Z0-9]{10}$/i.test(kidS) && kidS.toUpperCase() !== TEAM_ID_DEFAULT, issOk = /^[A-Z0-9]{10}$/i.test(issS) && issS.toUpperCase() !== KEY_ID_DEFAULT && issS.toUpperCase() !== kidS.toUpperCase();
  apnsKid = kidOk ? kidS.toUpperCase() : KEY_ID_DEFAULT;
  apnsIss = issOk ? issS.toUpperCase() : TEAM_ID_DEFAULT;
  console.log("apns setup", JSON.stringify({ key: seen, keyId: kidOk ? "APNS_KEY_ID" : "default", teamId: issOk ? "APNS_TEAM_ID" : "default" }));
  return !!apnsKey;
}
async function appleToken(): Promise<string | null> {
  if (!(await loadKey())) return null;
  if (apnsJwt && Date.now() - apnsAt < 50 * 60 * 1000) return apnsJwt;
  const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const body = enc({ alg: "ES256", kid: apnsKid }) + "." + enc({ iss: apnsIss, iat: Math.floor(Date.now() / 1000) });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, apnsKey!, new TextEncoder().encode(body)));
  apnsJwt = body + "." + btoa(String.fromCharCode(...sig)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  apnsAt = Date.now();
  return apnsJwt;
}

async function pushTo(userIds: string[], title: string, text: string, data: Record<string, string>) {
  const tok = await appleToken();
  if (!tok) { console.log("apns not sent: no usable key"); return 0; }
  if (!userIds.length) return 0;
  const { data: rows } = await db.from("push_tokens").select("token").in("user_id", userIds);
  console.log("apns phones found", (rows || []).length);
  const topic = Deno.env.get("APNS_TOPIC") || "com.shotgunsitter.app";
  const payload = JSON.stringify({ aps: { alert: { title, body: text }, sound: "default" }, ...data });
  let sent = 0;
  for (const { token } of rows || []) {
    let gone = false;
    // App Store and TestFlight builds use Apple's main server; builds run straight from Xcode use the sandbox.
    for (const host of ["api.push.apple.com", "api.sandbox.push.apple.com"]) {
      const r = await fetch(`https://${host}/3/device/${token}`, {
        method: "POST", body: payload,
        headers: { authorization: `bearer ${tok}`, "apns-topic": topic, "apns-push-type": "alert", "apns-priority": "10" },
      });
      if (r.ok) { console.log("apns", host, r.status, "accepted"); sent++; gone = false; break; }
      const why = (await r.json().catch(() => ({}))).reason || "";
      if (why === "BadDeviceToken" || r.status === 410 || why === "Unregistered") console.log("apns", host, r.status, why);
      if (r.status === 410 || why === "Unregistered") { gone = true; break; }
      if (why === "BadDeviceToken") { gone = true; continue; } // maybe a sandbox token: try the sandbox next
      console.log("apns", host, r.status, why);
      break;
    }
    if (gone) await db.from("push_tokens").delete().eq("token", token);
  }
  return sent;
}

async function once(key: string) {
  const { error } = await db.from("push_sent").insert({ key });
  return !error; // a repeat hits the primary key and is skipped
}
async function blocked(a: string, b: string) {
  const { data } = await db.from("blocks").select("blocker").or(`and(blocker.eq.${a},blocked.eq.${b}),and(blocker.eq.${b},blocked.eq.${a})`).limit(1);
  return !!(data && data.length);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer /i, "");
    const { data: u } = await db.auth.getUser(jwt);
    const me = u?.user?.id;
    if (!me) return json({ error: "not signed in" }, 401);
    const { kind, id } = await req.json().catch(() => ({}));
    if (typeof id !== "string" && typeof id !== "number") return json({ error: "bad request" }, 400);
    const { data: meP } = await db.from("profiles").select("name,handle,company,banned").eq("id", me).maybeSingle();
    if (!meP || meP.banned) return json({ ok: true, sent: 0 });

    if (kind === "msg") {
      const { data: m } = await db.from("messages").select("id,conversation_id,sender,body,created_at").eq("id", id).maybeSingle();
      if (!m || m.sender !== me || Date.now() - Date.parse(m.created_at) > FRESH_MS) return json({ ok: true, sent: 0 });
      const { data: c } = await db.from("conversations").select("user_a,user_b").eq("id", m.conversation_id).maybeSingle();
      if (!c) return json({ ok: true, sent: 0 });
      const to = c.user_a === me ? c.user_b : c.user_a;
      if (!to || (await blocked(me, to)) || !(await once(`msg:${m.id}`))) return json({ ok: true, sent: 0 });
      return json({ ok: true, sent: await pushTo([to], first(meP), cut(m.body || "", 140), { kind: "msg", from: me }) });
    }

    if (kind === "apply" || kind === "status") {
      const { data: a } = await db.from("applications").select("id,job_id,driver_a,driver_b,status,created_at").eq("id", id).maybeSingle();
      if (!a) return json({ ok: true, sent: 0 });
      const { data: j } = await db.from("jobs").select("carrier_id,title").eq("id", a.job_id).maybeSingle();
      if (!j) return json({ ok: true, sent: 0 });
      const job = cut(j.title || "your job", 60);
      if (kind === "apply") {
        if (a.driver_a !== me || Date.now() - Date.parse(a.created_at) > FRESH_MS || !(await once(`apply:${a.id}`))) return json({ ok: true, sent: 0 });
        let sent = await pushTo([j.carrier_id], "New applicant", a.driver_b ? `A team of two applied to ${job}` : `${first(meP)} applied to ${job}`, { kind: "apply", job: a.job_id });
        if (a.driver_b) sent += await pushTo([a.driver_b], "You're on an application", `${first(meP)} applied to ${job} with you as their partner`, { kind: "applied", job: a.job_id });
        return json({ ok: true, sent });
      }
      const words: Record<string, string> = {
        interview: "wants to interview you for",
        hired: "hired you for",
        declined: "passed on your application for",
      };
      if (j.carrier_id !== me || !words[a.status] || !(await once(`status:${a.id}:${a.status}`))) return json({ ok: true, sent: 0 });
      const to = [a.driver_a, a.driver_b].filter(Boolean) as string[];
      return json({ ok: true, sent: await pushTo(to, "Application update", `${first(meP)} ${words[a.status]} ${job}`, { kind: "status", job: a.job_id }) });
    }
    if (kind === "trial") {
      const { data: t } = await db.from("trials").select("id,user_a,user_b,status,lock_a,lock_b,ended_by,updated_at").eq("id", id).maybeSingle();
      if (!t || (me !== t.user_a && me !== t.user_b) || Date.now() - Date.parse(t.updated_at) > FRESH_MS) return json({ ok: true, sent: 0 });
      const other = me === t.user_a ? t.user_b : t.user_a;
      if (await blocked(me, other)) return json({ ok: true, sent: 0 });
      const n = first(meP), d = { kind: "trial" };
      let key = "", title = "Team up", text = "";
      if (t.status === "invited" && me === t.user_a) { key = `trial:${t.id}:invited`; text = `${n} wants to team up with you`; }
      else if (t.status === "active" && me === t.user_b && !t.lock_a && !t.lock_b) { key = `trial:${t.id}:active`; text = `${n} accepted. Set up your meet-up.`; }
      else if (t.status === "active" && (me === t.user_a ? t.lock_a : t.lock_b)) { key = `lock:${t.id}:${me}`; text = `${n} locked in. Lock in too to become a ready team.`; }
      else if (t.status === "team") { key = `trial:${t.id}:team`; title = "Ready team"; text = `You and ${n} are a ready team. Checked carriers can now invite you to jobs.`; }
      else if (t.status === "parted" && t.ended_by === me) { key = `trial:${t.id}:parted`; text = `${n} parted ways.`; }
      else if (t.status === "declined" && t.ended_by === me && me === t.user_b) { key = `trial:${t.id}:declined`; text = `${n} said no thanks to teaming up.`; }
      if (!key || !(await once(key))) return json({ ok: true, sent: 0 });
      return json({ ok: true, sent: await pushTo([other], title, text, d) });
    }

    if (kind === "invite") {
      const { data: v } = await db.from("job_invites").select("id,job_id,trial_id,carrier_id,created_at").eq("id", id).maybeSingle();
      if (!v || v.carrier_id !== me || Date.now() - Date.parse(v.created_at) > FRESH_MS) return json({ ok: true, sent: 0 });
      const { data: t } = await db.from("trials").select("user_a,user_b,status").eq("id", v.trial_id).maybeSingle();
      const { data: j } = await db.from("jobs").select("title").eq("id", v.job_id).maybeSingle();
      if (!t || t.status !== "team" || !j || !(await once(`invite:${v.id}`))) return json({ ok: true, sent: 0 });
      const to: string[] = [];
      for (const u of [t.user_a, t.user_b]) if (!(await blocked(me, u))) to.push(u);
      return json({ ok: true, sent: await pushTo(to, "Job invite", `${first(meP)} invited your team to apply: ${cut(j.title || "a team job", 60)}`, { kind: "invite", job: v.job_id }) });
    }
    return json({ error: "bad request" }, 400);
  } catch (e) {
    console.log("notify error", String(e));
    return json({ ok: false }, 200);
  }
});
