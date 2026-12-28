// Shotgun Sitter billing (Stripe). Carriers save a card when they hire; nothing is charged unless the team sticks.
// body {action:"card"}      -> {url}  Stripe page to save a card (no charge)
// body {action:"cardcheck"} -> {ok,last4} after they come back
// body {action:"run", token} daily job (pg_cron): finish 7-day-old split confirmations, then charge teams past day 14.
// Fees are set on the hire in the database: $999 company team, $199 owner-op co-driver, Founding Carrier first team free.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const KEY = Deno.env.get("STRIPE_SECRET_KEY") || "";
// Send people back to the address they came from (new or old web address); the iPhone app goes to the new one.
const SITE = "https://shotgunsitter.com";
const SITES = [SITE, "https://www.shotgunsitter.com", "https://shotgun-sitter.vercel.app"];
const siteFor = (req: Request) => { const o = req.headers.get("origin") || ""; return SITES.includes(o) ? o : SITE; };
const stripe = async (path: string, form?: Record<string, string>, idem?: string) => {
  const h: Record<string, string> = { Authorization: "Bearer " + KEY, "Content-Type": "application/x-www-form-urlencoded" };
  if (idem) h["Idempotency-Key"] = idem;
  const r = await fetch("https://api.stripe.com/v1/" + path, { method: form ? "POST" : "GET", headers: h, body: form ? new URLSearchParams(form).toString() : undefined });
  const b = await r.json();
  if (!r.ok) { const e = new Error(b?.error?.message || "stripe " + r.status) as Error & { code?: string }; e.code = b?.error?.code; throw e; }
  return b;
};

async function run() {
  const out = { auto_agreed: 0, charged: 0, failed: 0 };
  // splits nobody answered for 7 days count as agreed
  const { data: stale } = await db.from("applications").select("id,rehire,fee_status,driver_a,driver_b,split_by")
    .eq("split_state", "pending").lt("split_at", new Date(Date.now() - 7 * 864e5).toISOString());
  for (const a of stale || []) {
    await db.from("applications").update({ split_state: "agreed", fee_status: a.rehire || a.fee_status === "free" ? a.fee_status : "waived" }).eq("id", a.id);
    if (a.driver_b) await db.from("trials").update({ status: "parted", ended_by: a.split_by, updated_at: new Date().toISOString() })
      .in("status", ["active", "team"]).or(`and(user_a.eq.${a.driver_a},user_b.eq.${a.driver_b}),and(user_a.eq.${a.driver_b},user_b.eq.${a.driver_a})`);
    out.auto_agreed++;
  }
  // charge: past day 14 and not an agreed split (still together, disputed split, or a re-hire)
  const { data: due } = await db.from("applications").select("id,job_id,fee_cents,shake,split_state,rehire,hired_at")
    .eq("fee_status", "pending").lte("hired_at", new Date(Date.now() - 14 * 864e5).toISOString());
  for (const a of due || []) {
    if (a.shake === "split" && a.split_state === "pending") continue; // wait for the answer
    if (a.shake === "split" && a.split_state === "agreed" && !a.rehire) continue;
    const { data: j } = await db.from("jobs").select("carrier_id,title").eq("id", a.job_id).maybeSingle();
    const { data: c } = j ? await db.from("profiles").select("stripe_customer,company,name").eq("id", j.carrier_id).maybeSingle() : { data: null };
    if (!c?.stripe_customer || !a.fee_cents) { await db.from("applications").update({ fee_status: "failed" }).eq("id", a.id); out.failed++; continue; }
    try {
      const cu = await stripe("customers/" + c.stripe_customer);
      const pm = cu?.invoice_settings?.default_payment_method;
      if (!pm) throw new Error("no card");
      const pi = await stripe("payment_intents", {
        amount: String(a.fee_cents), currency: "usd", customer: c.stripe_customer, payment_method: pm,
        off_session: "true", confirm: "true", description: `Shotgun Sitter placement fee: ${j?.title || "team"}`,
        "metadata[application]": a.id,
      }, "fee-" + a.id);
      await db.from("applications").update({ fee_status: pi.status === "succeeded" ? "charged" : "failed", charged_at: new Date().toISOString(), charge_id: pi.id }).eq("id", a.id);
      pi.status === "succeeded" ? out.charged++ : out.failed++;
    } catch (_e) {
      await db.from("applications").update({ fee_status: "failed" }).eq("id", a.id); out.failed++;
    }
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    if (!KEY) return json({ error: "billing not set up" }, 503);
    if (body.action === "run") {
      const { data: t } = await db.from("ss_private").select("v").eq("k", "billing_token").maybeSingle();
      if (!t?.v || body.token !== t.v) return json({ error: "no" }, 403);
      return json(await run());
    }
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u } = await db.auth.getUser(token);
    const uid = u?.user?.id;
    if (!uid) return json({ error: "not signed in" }, 401);
    const { data: p } = await db.from("profiles").select("role,company,name,stripe_customer,banned").eq("id", uid).maybeSingle();
    if (!p || p.role !== "carrier" || p.banned) return json({ error: "carriers only" }, 403);
    let cust = p.stripe_customer;
    if (!cust) {
      const c = await stripe("customers", { email: u.user.email || "", name: p.company || p.name || "", "metadata[uid]": uid });
      cust = c.id;
      await db.from("profiles").update({ stripe_customer: cust }).eq("id", uid);
    }
    if (body.action === "card") {
      const s = await stripe("checkout/sessions", {
        mode: "setup", customer: cust, currency: "usd", "payment_method_types[]": "card",
        success_url: siteFor(req) + "/?card=done", cancel_url: siteFor(req) + "/?card=cancel",
      });
      return json({ url: s.url });
    }
    if (body.action === "cardcheck") {
      const pms = await stripe(`customers/${cust}/payment_methods?type=card&limit=1`);
      const pm = pms?.data?.[0];
      if (!pm) return json({ ok: false });
      await stripe("customers/" + cust, { "invoice_settings[default_payment_method]": pm.id });
      await db.from("profiles").update({ card_ok: true, card_last4: pm.card?.last4 || "" }).eq("id", uid);
      return json({ ok: true, last4: pm.card?.last4 || "" });
    }
    return json({ error: "bad action" }, 400);
  } catch (_e) {
    return json({ error: "failed" }, 500);
  }
});
