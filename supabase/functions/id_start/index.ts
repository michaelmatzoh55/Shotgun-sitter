// Shotgun Sitter: ID + selfie check with Stripe Identity (driver's license scan + live selfie, matched by Stripe).
// body {action:"ping"}   -> {ready}  (is Stripe set up yet?)
// body {action:"start"}  -> {url}    (opens Stripe's hosted check)
// body {action:"status"} -> {status} (asks Stripe how it went, in case the webhook is slow)
// Needs the STRIPE_SECRET_KEY secret. With a sandbox key only the owner (is_admin) can use it. Max 3 tries per person, since each finished check costs money.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const KEY = Deno.env.get("STRIPE_SECRET_KEY") || "";
// Send people back to the address they came from (new or old web address); the iPhone app goes to the new one.
const SITE = "https://shotgunsitter.com";
const SITES = [SITE, "https://www.shotgunsitter.com", "https://shotgun-sitter.vercel.app"];
const siteFor = (req: Request) => { const o = req.headers.get("origin") || ""; return SITES.includes(o) ? o : SITE; };
const MAX = 3;
const stripe = async (path: string, form?: Record<string, string>) => {
  const r = await fetch("https://api.stripe.com/v1/" + path, {
    method: form ? "POST" : "GET",
    headers: { Authorization: "Bearer " + KEY, "Content-Type": "application/x-www-form-urlencoded" },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const b = await r.json();
  if (!r.ok) throw new Error(b?.error?.message || "stripe " + r.status);
  return b;
};
const map = (s: string) => s === "verified" ? "verified" : s === "requires_input" ? "failed" : s === "canceled" ? "none" : "pending";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { action } = await req.json().catch(() => ({ action: "ping" }));
    if (!KEY) return json({ ready: false });
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u } = await db.auth.getUser(token);
    const uid = u?.user?.id;
    // A sandbox (sk_test_) key lets anyone fake a pass, so only the owner can use it until the live key is in.
    const live = KEY.startsWith("sk_live_") || KEY.startsWith("rk_live_");
    const { data: p } = uid ? await db.from("profiles").select("id_status,id_attempts,id_session,banned,is_admin").eq("id", uid).maybeSingle() : { data: null };
    const allowed = live || !!p?.is_admin;
    if (action === "ping") return json({ ready: allowed, test: !live });
    if (!uid) return json({ error: "not signed in" }, 401);
    if (!p || p.banned || !allowed) return json({ error: "not allowed" }, 403);
    if (action === "status") {
      if (!p.id_session) return json({ status: p.id_status });
      const s = await stripe("identity/verification_sessions/" + p.id_session);
      const st = s.status === "requires_input" && !s.last_error ? "pending" : map(s.status); // not finished yet
      if (st !== p.id_status) await db.from("profiles").update({ id_status: st }).eq("id", uid);
      return json({ status: st, left: Math.max(0, MAX - p.id_attempts) });
    }
    if (action === "start") {
      if (p.id_status === "verified") return json({ status: "verified" });
      if (p.id_status === "pending" && p.id_session) {
        const s = await stripe("identity/verification_sessions/" + p.id_session);
        if (s.status === "requires_input" && !s.last_error && s.url) return json({ url: s.url }); // never finished: reuse, no new charge
      }
      if (p.id_attempts >= MAX) return json({ error: "too many", left: 0 });
      const s = await stripe("identity/verification_sessions", {
        type: "document",
        "options[document][require_matching_selfie]": "true",
        "options[document][require_live_capture]": "true",
        "options[document][allowed_types][]": "driving_license",
        "metadata[uid]": uid,
        return_url: siteFor(req) + "/?idcheck=done",
      });
      await db.from("profiles").update({ id_session: s.id, id_status: "pending", id_attempts: p.id_attempts + 1 }).eq("id", uid);
      return json({ url: s.url, left: Math.max(0, MAX - p.id_attempts - 1) });
    }
    return json({ error: "bad action" }, 400);
  } catch (_e) {
    return json({ error: "failed" }, 500);
  }
});
