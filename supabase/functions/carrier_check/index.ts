// Shotgun Sitter: automatic carrier check against FMCSA records (QCMobile API).
// Approves a carrier when the USDOT number exists, is allowed to operate, has liability insurance on file,
// and the company name matches. Needs the FMCSA_WEBKEY secret; without it, the carrier waits for the owner (old manual path).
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u } = await db.auth.getUser(token);
    const uid = u?.user?.id;
    if (!uid) return json({ error: "not signed in" }, 401);
    const { data: p } = await db.from("profiles").select("role,name,company,answers,carrier_status").eq("id", uid).maybeSingle();
    if (!p || p.role !== "carrier") return json({ error: "carriers only" }, 403);
    if (p.carrier_status === "approved") return json({ status: "approved" });
    const dot = String(p.answers?.co?.dot || "").replace(/\D/g, "");
    const company = p.company || p.name || "";
    const key = Deno.env.get("FMCSA_WEBKEY");
    if (!key) {
      await db.from("profiles").update({ carrier_status: "pending" }).eq("id", uid);
      return json({ status: "pending", reason: "manual" });
    }
    if (dot.length < 5) return json({ status: "rejected", reason: "Enter your USDOT number." });
    const r = await fetch(`https://mobile.fmcsa.dot.gov/qc/services/carriers/${dot}?webKey=${encodeURIComponent(key)}`, { headers: { Accept: "application/json" } });
    if (!r.ok) {
      // FMCSA down or busy: don't punish the carrier, let the owner look later
      await db.from("profiles").update({ carrier_status: "pending" }).eq("id", uid);
      return json({ status: "pending", reason: "fmcsa_down" });
    }
    const body = await r.json().catch(() => ({}));
    const c = body?.content?.carrier;
    const now = new Date().toISOString();
    let status = "approved", reason = "";
    if (!c) { status = "rejected"; reason = `FMCSA has no carrier with USDOT ${dot}. Check the number on your truck doors.`; }
    else if (String(c.allowedToOperate || "").toUpperCase() !== "Y") { status = "rejected"; reason = `FMCSA shows USDOT ${dot} is not allowed to operate right now.`; }
    else if (!(Number(c.bipdInsuranceOnFile || 0) > 0) && Number(c.bipdInsuranceRequired || 0) > 0) { status = "rejected"; reason = `FMCSA shows no liability insurance on file for USDOT ${dot}.`; }
    else if (!nameMatch(company, c.legalName || "") && !nameMatch(company, c.dbaName || "")) { status = "rejected"; reason = `The company name doesn't match FMCSA. They have it as "${c.legalName}"${c.dbaName ? ` (DBA "${c.dbaName}")` : ""}. Use that name and try again.`; }
    const fmcsa = c ? { checked_at: now, dot, legal: c.legalName || "", dba: c.dbaName || "", allowed: c.allowedToOperate || "", ins_on_file: c.bipdInsuranceOnFile || "", ins_required: c.bipdInsuranceRequired || "", city: c.phyCity || "", state: c.phyState || "", result: status } : { checked_at: now, dot, result: status };
    await db.from("profiles").update({ carrier_status: status, fmcsa }).eq("id", uid);
    return json({ status, reason, legal: c?.legalName || "" });
  } catch (_e) {
    return json({ error: "failed" }, 500);
  }
});
