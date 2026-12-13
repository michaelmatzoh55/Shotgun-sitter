// Shotgun Sitter: Stripe webhook for ID checks. Stripe calls this when a check finishes.
// Checks Stripe's signature with the STRIPE_WEBHOOK_SECRET secret, then marks the driver verified or failed.
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SECRET = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

async function valid(body: string, header: string) {
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.split("=")).filter((x) => x.length === 2).map(([k, v]) => [k.trim(), v]));
  const sigs = header.split(",").filter((kv) => kv.trim().startsWith("v1=")).map((kv) => kv.trim().slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mine = hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${body}`)));
  return sigs.some((s) => same(s, mine));
}

Deno.serve(async (req) => {
  if (req.method !== "POST" || !SECRET) return new Response("no", { status: 400 });
  const body = await req.text();
  if (!(await valid(body, req.headers.get("stripe-signature") || ""))) return new Response("bad signature", { status: 400 });
  const ev = JSON.parse(body);
  const s = ev?.data?.object;
  if (s?.object === "identity.verification_session") {
    const st = ev.type === "identity.verification_session.verified" ? "verified"
      : ev.type === "identity.verification_session.requires_input" ? "failed"
      : ev.type === "identity.verification_session.canceled" ? "none" : null;
    if (st) await db.from("profiles").update({ id_status: st }).eq("id_session", s.id);
  }
  return new Response("ok");
});
