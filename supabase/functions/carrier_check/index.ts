// Shotgun Sitter: carrier check against FMCSA's public data on data.transportation.gov (no key needed).
// Company Census File (az4n-8mr2): USDOT exists, status active, legal/DBA name matches, and the email FMCSA has on file.
// Carrier authority file (6eyk-hxee): if the company has for-hire authority, it must be active with BI/PD insurance on file.
// Because USDOT numbers and names are public, passing those isn't enough: the carrier must also prove they run the company.
//   - If the account's own (confirmed) email is the email FMCSA has on file, that's the proof.
//   - Otherwise we ask Supabase Auth to change their sign-in email to the FMCSA email. Auth emails a confirm link there
//     (through the Brevo SMTP already set up in Supabase Auth). Once they tap it, their account email IS the FMCSA email,
//     so the next check approves them. No extra keys needed.
//   - No email on file, the FMCSA email already belongs to another account, or the USDOT is already used by another
//     checked account: owner reviews by hand.
// body {action:"check"} (default) | {action:"resend"}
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
const SITE = Deno.env.get("SITE_URL") || "https://shotgun-sitter.vercel.app/";
// Ask Supabase Auth (as the signed-in carrier) to move their sign-in email to the FMCSA email; Auth sends the confirm link.
async function sendLink(token: string, to: string) {
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user?redirect_to=${encodeURIComponent(SITE)}`, {
    method: "PUT",
    headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY")!, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email: to }),
  });
  if (!r.ok) { console.log("email change", r.status, await r.text().catch(() => "")); return false; }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u } = await db.auth.getUser(token);
    const uid = u?.user?.id;
    if (!uid) return json({ error: "not signed in" }, 401);
    const { action } = await req.json().catch(() => ({}));
    const { data: p } = await db.from("profiles").select("role,name,company,answers,carrier_status,fmcsa").eq("id", uid).maybeSingle();
    if (!p || p.role !== "carrier") return json({ error: "carriers only" }, 403);
    if (p.carrier_status === "approved") return json({ status: "approved" });
    const f = (p.fmcsa || {}) as Record<string, unknown>;
    const setStatus = (status: string, fm: Record<string, unknown>) => db.from("profiles").update({ carrier_status: status, fmcsa: fm }).eq("id", uid);

    // ---- send the link again ----
    if (action === "resend") {
      const to = cleanEmail(u.user?.new_email) || "";
      if (f.result !== "code" || !to) return json({ status: "pending", reason: "review" });
      if (f.sent_at && Date.now() - Date.parse(String(f.sent_at)) < 60000) return json({ status: "code", to: mask(to), error: "wait" });
      if (!(await sendLink(token, to))) return json({ status: "code", to: mask(to), error: "wait" });
      await setStatus("pending", { ...f, sent_at: new Date().toISOString() });
      return json({ status: "code", to: mask(to) });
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
    if (onFile && cleanEmail(u.user?.new_email) === onFile) {
      // link already sent and not tapped yet
      await setStatus("pending", { ...fm, result: "code", sent_to: mask(onFile), sent_at: f.sent_at || now });
      return json({ status: "code", to: mask(onFile), error: "not_yet" });
    }
    if (onFile && (await sendLink(token, onFile))) {
      await setStatus("pending", { ...fm, result: "code", sent_to: mask(onFile), sent_at: now });
      return json({ status: "code", to: mask(onFile), legal: c.legal_name || "" });
    }
    await setStatus("pending", { ...fm, result: "review", why: onFile ? "email_in_use" : "no_email" });
    return json({ status: "pending", reason: "review", legal: c.legal_name || "" });
  } catch (e) {
    console.log("carrier_check error", String(e));
    return json({ error: "failed" }, 500);
  }
});
