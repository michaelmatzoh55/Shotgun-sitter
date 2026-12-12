// Sends Shotgun Sitter iPhone alerts through Apple (APNs).
// The app calls this right after it sends a message, applies to a job, or a carrier answers an application.
// It checks the caller really did that, sends each alert once, and does nothing until the Apple key secrets are set:
//   APNS_KEY (the .p8 file's text), APNS_KEY_ID, APNS_TEAM_ID, and optionally APNS_TOPIC (defaults to com.shotgunsitter.app).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const FRESH_MS = 3 * 60 * 1000;
const cut = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + "…" : t);
const first = (p: { name?: string | null; company?: string | null } | null) => ((p?.company || p?.name || "Someone").trim().split(/\s+/)[0] || "Someone");

// ---- Apple token (ES256 JWT), reused for 50 minutes ----
let apnsJwt = "", apnsAt = 0;
async function appleToken(): Promise<string | null> {
  const pem = Deno.env.get("APNS_KEY"), kid = Deno.env.get("APNS_KEY_ID"), iss = Deno.env.get("APNS_TEAM_ID");
  if (!pem || !kid || !iss) return null;
  if (apnsJwt && Date.now() - apnsAt < 50 * 60 * 1000) return apnsJwt;
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const body = enc({ alg: "ES256", kid }) + "." + enc({ iss, iat: Math.floor(Date.now() / 1000) });
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(body)));
  apnsJwt = body + "." + btoa(String.fromCharCode(...sig)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  apnsAt = Date.now();
  return apnsJwt;
}

async function pushTo(userIds: string[], title: string, text: string, data: Record<string, string>) {
  const tok = await appleToken();
  if (!tok || !userIds.length) return 0;
  const { data: rows } = await db.from("push_tokens").select("token").in("user_id", userIds);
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
      if (r.ok) { sent++; gone = false; break; }
      const why = (await r.json().catch(() => ({}))).reason || "";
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
    const { data: meP } = await db.from("profiles").select("name,company,banned").eq("id", me).maybeSingle();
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
    return json({ error: "bad request" }, 400);
  } catch (e) {
    console.log("notify error", String(e));
    return json({ ok: false }, 200);
  }
});
