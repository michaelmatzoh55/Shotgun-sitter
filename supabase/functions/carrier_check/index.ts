// Shotgun Sitter: carrier check against FMCSA's public data on data.transportation.gov (no key needed).
// Company Census File (az4n-8mr2): USDOT exists, status active, legal/DBA name matches, and the email FMCSA has on file.
// Carrier authority file (6eyk-hxee): if the company has for-hire authority, it must be active with BI/PD insurance on file.
// Because USDOT numbers and names are public, passing those isn't enough: the carrier must also prove they run the company.
//   - If the account's own (confirmed) email is the email FMCSA has on file, that's the proof.
//   - Otherwise we email a 6-digit code to the FMCSA email (needs the BREVO_API_KEY secret) and they type it in.
//   - No email on file, no BREVO_API_KEY, or the USDOT is already used by another checked account: owner reviews by hand.
// body {action:"check"} (default) | {action:"code", code} | {action:"resend"}
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const STOP = new Set(["inc", "llc", "corp", "corporation", "co", "company", "ltd", "the", "and", "of", "trucking", "transport", "transportation", "logistics", "freight", "lines", "express", "services", "group", "enterprises"]);
const norm = (s: string) => (s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
function nameMatch(a: string, b: string) {
  const A = norm(a), B = norm(b);
  if (!A.length || !B.length) return false;
  if (A.join("") === B.join("")) return true;
  const a2 = A.filter((w) => !STOP.has(w)), b2 = B.filter((w) => !STOP.has(w));
  if (!a2.length || !b2.length) return A.join(" ") === B.join(" ");
  const sa = new Set(a2), hit = b2.filter((w) => sa.has(w)).length;
  return hit / Math.min(a2.length, b2.length) >= 0.6 || a2.join("").includes(b2.join("")) || b2.join("").includes(a2.join(""));
}
const cleanEmail = (e: unknown) => {
  const s = String(e || "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(s) ? s : "";
};
const mask = (e: string) => { const [u, d] = e.split("@"); return `${u.slice(0, 1)}***@${d}`; };
async function sha(s: string) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
}
const CODE_MIN = 30, MAX_TRIES = 5;

async function sendCode(uid: string, to: string, dot: string, legal: string) {
  const key = Deno.env.get("BREVO_API_KEY");
  if (!key) return false;
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
  const from = Deno.env.get("MAIL_FROM") || "Shotgunsitterapp@gmail.com";
  const text = `Someone is setting up ${legal || "your company"} (USDOT ${dot}) as a carrier on Shotgun Sitter, the app that matches team truck drivers with carriers.\n\nIf that's you, your code is ${code}. It works for ${CODE_MIN} minutes.\n\nIf it isn't you, ignore this email. Nobody can post jobs as your company without this code.`;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender: { name: "Shotgun Sitter", email: from }, to: [{ email: to }], subject: `Your Shotgun Sitter code: ${code}`, textContent: text }),
  });
  if (!r.ok) { console.log("brevo", r.status, await r.text().catch(() => "")); return false; }
  await db.from("carrier_codes").upsert({ user_id: uid, code_hash: await sha(uid + ":" + code), sent_to: to, dot, sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + CODE_MIN * 60000).toISOString(), attempts: 0 });
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u } = await db.auth.getUser(token);
    const uid = u?.user?.id;
    if (!uid) return json({ error: "not signed in" }, 401);
    const { action, code } = await req.json().catch(() => ({}));
    const { data: p } = await db.from("profiles").select("role,name,company,answers,carrier_status,fmcsa").eq("id", uid).maybeSingle();
    if (!p || p.role !== "carrier") return json({ error: "carriers only" }, 403);
    if (p.carrier_status === "approved") return json({ status: "approved" });
    const f = (p.fmcsa || {}) as Record<string, unknown>;
    const setStatus = (status: string, fm: Record<string, unknown>) => db.from("profiles").update({ carrier_status: status, fmcsa: fm }).eq("id", uid);

    // ---- the carrier types the code we emailed, or asks for a new one ----
    if (action === "code" || action === "resend") {
      const { data: c } = await db.from("carrier_codes").select("*").eq("user_id", uid).maybeSingle();
      if (!c || f.result !== "code") return json({ status: "pending", reason: "review" });
      const to = mask(c.sent_to);
      if (action === "resend") {
        if (Date.now() - Date.parse(c.sent_at) < 60000) return json({ status: "code", to, error: "wait" });
        const ok = await sendCode(uid, c.sent_to, c.dot, String(f.legal || ""));
        if (!ok) { await setStatus("pending", { ...f, result: "review", why: "mail_off" }); return json({ status: "pending", reason: "review" }); }
        return json({ status: "code", to });
      }
      if (c.attempts >= MAX_TRIES) return json({ status: "code", to, error: "too_many" });
      if (Date.parse(c.expires_at) < Date.now()) return json({ status: "code", to, error: "expired" });
      const typed = String(code || "").replace(/\D/g, "");
      if (typed.length !== 6 || (await sha(uid + ":" + typed)) !== c.code_hash) {
        await db.from("carrier_codes").update({ attempts: c.attempts + 1 }).eq("user_id", uid);
        return json({ status: "code", to, error: c.attempts + 1 >= MAX_TRIES ? "too_many" : "wrong" });
      }
      // still the same USDOT, and nobody else has claimed it meanwhile
      const dotNow = String(p.answers?.co?.dot || "").replace(/\D/g, "");
      if (dotNow !== c.dot) return json({ status: "rejected", reason: "Your USDOT number changed. Check your company again." });
      const { data: taken } = await db.from("profiles").select("id").eq("carrier_status", "approved").eq("fmcsa->>dot", c.dot).neq("id", uid).limit(1);
      if (taken && taken.length) { await setStatus("pending", { ...f, result: "review", why: "dot_taken" }); return json({ status: "pending", reason: "dot_taken" }); }
      await db.from("carrier_codes").delete().eq("user_id", uid);
      await setStatus("approved", { ...f, result: "approved", proof: "email_code", proved_at: new Date().toISOString() });
      return json({ status: "approved" });
    }

    // ---- check against FMCSA ----
    const dot = String(p.answers?.co?.dot || "").replace(/\D/g, "");
    const company = p.company || p.name || "";
    if (dot.length < 5) return json({ status: "rejected", reason: "Enter your USDOT number." });
    const get = async (url: string) => { const r = await fetch(url, { headers: { Accept: "application/json" } }); if (!r.ok) throw new Error("fmcsa " + r.status); return await r.json(); };
    let census: any[] = [], auth: any[] = [];
    try {
      census = await get(`https://data.transportation.gov/resource/az4n-8mr2.json?dot_number=${dot}&$limit=1`);
      auth = await get(`https://data.transportation.gov/resource/6eyk-hxee.json?dot_number=${dot.padStart(8, "0")}&$limit=20`);
    } catch (_e) {
      // FMCSA data down: don't punish the carrier, the owner screen gets it
      await setStatus("pending", { ...f, dot, result: "review", why: "fmcsa_down" });
      return json({ status: "pending", reason: "fmcsa_down" });
    }
    const c = census[0];
    const now = new Date().toISOString();
    let status = "approved", reason = "";
    const forHire = auth.filter((a) => a.common_stat === "A" || a.contract_stat === "A");
    const ins = Math.max(0, ...auth.map((a) => Number(a.bipd_file || 0)));
    if (!c) { status = "rejected"; reason = `FMCSA has no carrier with USDOT ${dot}. Check the number on your truck doors.`; }
    else if (String(c.status_code || "").toUpperCase() !== "A") { status = "rejected"; reason = `FMCSA shows USDOT ${dot} is not active.`; }
    else if (auth.length && !forHire.length) { status = "rejected"; reason = `FMCSA shows the operating authority for USDOT ${dot} is not active.`; }
    else if (forHire.length && !(ins > 0)) { status = "rejected"; reason = `FMCSA shows no liability insurance on file for USDOT ${dot}.`; }
    else if (!nameMatch(company, c.legal_name || "") && !nameMatch(company, c.dba_name || "") && !auth.some((a) => nameMatch(company, a.legal_name || "") || nameMatch(company, a.dba_name || ""))) {
      status = "rejected"; reason = `The company name doesn't match FMCSA. They have it as "${c.legal_name}"${c.dba_name ? ` (DBA "${c.dba_name}")` : ""}. Use that name and try again.`;
    }
    const fm: Record<string, unknown> = c ? { checked_at: now, dot, legal: c.legal_name || "", dba: c.dba_name || "", status: c.status_code || "", for_hire: forHire.length > 0, ins_on_file_k: ins, city: c.phy_city || "", state: c.phy_state || "", result: status } : { checked_at: now, dot, result: status };
    if (status === "rejected") { await setStatus("rejected", fm); return json({ status, reason, legal: c?.legal_name || "" }); }

    // FMCSA passed. Now: is this really the company?
    const { data: taken } = await db.from("profiles").select("id").eq("carrier_status", "approved").eq("fmcsa->>dot", dot).neq("id", uid).limit(1);
    if (taken && taken.length) { await setStatus("pending", { ...fm, result: "review", why: "dot_taken" }); return json({ status: "pending", reason: "dot_taken" }); }
    const onFile = cleanEmail(c.email_address);
    const mine = cleanEmail(u.user?.email);
    if (onFile && mine && onFile === mine && u.user?.email_confirmed_at) {
      await setStatus("approved", { ...fm, result: "approved", proof: "account_email" });
      return json({ status: "approved", legal: c.legal_name || "" });
    }
    if (onFile && (await sendCode(uid, onFile, dot, c.legal_name || ""))) {
      await setStatus("pending", { ...fm, result: "code", sent_to: mask(onFile) });
      return json({ status: "code", to: mask(onFile), legal: c.legal_name || "" });
    }
    await setStatus("pending", { ...fm, result: "review", why: onFile ? "mail_off" : "no_email" });
    return json({ status: "pending", reason: "review", legal: c.legal_name || "" });
  } catch (e) {
    console.log("carrier_check error", String(e));
    return json({ error: "failed" }, 500);
  }
});
