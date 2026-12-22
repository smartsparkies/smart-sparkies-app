// Supabase Edge Function "calendar": a private, read-only iCalendar feed of diary bookings.
// URL: https://omogwqbylnnntkfylbsv.supabase.co/functions/v1/calendar?t=<token>
// The token lives in public.calendar_feeds (readable only server-side / by the owner).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const TZ = `BEGIN:VTIMEZONE
TZID:Europe/London
BEGIN:DAYLIGHT
TZOFFSETFROM:+0000
TZOFFSETTO:+0100
TZNAME:BST
DTSTART:19700329T010000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0100
TZOFFSETTO:+0000
TZNAME:GMT
DTSTART:19701025T020000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`;

const esc = (v: unknown) =>
  String(v ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// fold lines at 75 bytes as the iCalendar standard requires
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ch; }
    else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const ymd = (d: string) => d.replace(/-/g, "");
const hm = (t: string) => t.replace(":", "") + "00";
const toMin = (t?: string) => { if (!t) return null; const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
const fromMin = (n: number) => String(Math.floor(n / 60) % 24).padStart(2, "0") + String(n % 60).padStart(2, "0") + "00";
const nextDay = (d: string) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10).replace(/-/g, ""); };
const STATUS: Record<string, string> = { enquiry: "Enquiry", quoted: "Quoted", booked: "Pending", progress: "In progress", done: "Completed", invoiced: "Invoiced", paid: "Paid" };

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const token = (url.searchParams.get("t") || "").trim();
  if (!/^[0-9a-f]{32,}$/.test(token)) return new Response("Not found", { status: 404 });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: feed } = await sb.from("calendar_feeds").select("*").eq("token", token).eq("active", true).maybeSingle();
  if (!feed) return new Response("Not found", { status: 404 });

  const since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  const { data: jobs, error } = await sb.from("jobs")
    .select("id,no,title,customer_id,site_id,site_text,status,visits,employee_ids,notes,updated_at")
    .eq("deleted", false).neq("visits", "[]");
  if (error) return new Response("Calendar unavailable", { status: 500 });

  const list = (jobs || []).filter((j) => !feed.employee_id || (j.employee_ids || []).includes(feed.employee_id));
  const custIds = [...new Set(list.map((j) => j.customer_id).filter(Boolean))];
  const siteIds = [...new Set(list.map((j) => j.site_id).filter(Boolean))];
  const empIds = [...new Set(list.flatMap((j) => j.employee_ids || []))];
  const [cs, ss, es] = await Promise.all([
    custIds.length ? sb.from("customers").select("id,name,phone,addr").in("id", custIds) : { data: [] },
    siteIds.length ? sb.from("sites").select("id,name,addr,notes").in("id", siteIds) : { data: [] },
    empIds.length ? sb.from("employees").select("id,name").in("id", empIds) : { data: [] },
  ]);
  const C = new Map((cs.data || []).map((x: any) => [x.id, x]));
  const S = new Map((ss.data || []).map((x: any) => [x.id, x]));
  const E = new Map((es.data || []).map((x: any) => [x.id, x]));

  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines: string[] = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Smart Sparkies//Jobs//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Smart Sparkies jobs", "X-WR-TIMEZONE:Europe/London",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
    ...TZ.split("\n"),
  ];

  for (const j of list) {
    const c: any = C.get(j.customer_id) || {};
    const s: any = S.get(j.site_id) || null;
    const where = (s && [s.name, s.addr].filter(Boolean).join(", ")) || j.site_text || c.addr || "";
    const workers = (j.employee_ids || []).map((id: string) => (E.get(id) as any)?.name).filter(Boolean).join(", ");
    const desc = [
      c.name ? `Customer: ${c.name}${c.phone ? " (" + c.phone + ")" : ""}` : "",
      s?.notes ? `Access: ${s.notes}` : "",
      workers ? `Workers: ${workers}` : "",
      `Status: ${STATUS[j.status] || j.status}`,
      j.notes ? `Notes: ${j.notes}` : "",
      "Open: https://app.smartsparkies.co.uk",
    ].filter(Boolean).join("\n");
    const mod = new Date(j.updated_at).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    for (const v of (j.visits || []) as any[]) {
      if (!v?.date || v.date < since) continue;
      const a = toMin(v.start), b = toMin(v.end);
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${j.id}-${ymd(v.date)}-${(v.start || "allday").replace(":", "")}@smartsparkies.co.uk`);
      lines.push(`DTSTAMP:${stamp}`, `LAST-MODIFIED:${mod}`);
      if (a == null) {
        lines.push(`DTSTART;VALUE=DATE:${ymd(v.date)}`, `DTEND;VALUE=DATE:${nextDay(v.date)}`);
      } else {
        const end = b != null && b > a ? b : a + 60;
        lines.push(`DTSTART;TZID=Europe/London:${ymd(v.date)}T${hm(v.start)}`);
        lines.push(`DTEND;TZID=Europe/London:${ymd(v.date)}T${fromMin(Math.min(end, 23 * 60 + 59))}`);
      }
      lines.push(`SUMMARY:${esc(`${j.no || ""} - ${j.title || "Job"}${c.name ? " · " + c.name : ""}`)}`);
      if (where) lines.push(`LOCATION:${esc(where)}`);
      lines.push(`DESCRIPTION:${esc(desc)}`);
      lines.push("URL:https://app.smartsparkies.co.uk");
      lines.push("END:VEVENT");
    }
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="smart-sparkies-jobs.ics"',
      "Cache-Control": "no-cache",
    },
  });
});
