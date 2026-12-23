// Sends website notifications. GET gives the public key. POST looks for new showtimes and notifies.
// Anyone may call POST: it only ever sends what is new, at most once, and not more than every 4 minutes.
import {createClient} from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import {cairoNow, message, plan, roundup, roundupMessage} from "./logic.js";

const DATA = "https://raw.githubusercontent.com/OMAR6972/vox_cinema/main/showtimes.json";
const SITE = "https://omar6972.github.io";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {auth: {persistSession: false}});
const HEADERS = {"Content-Type": "application/json", "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS"};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers: HEADERS});
const must = <T>({data, error}: {data: T, error: unknown}) => { if (error) throw error; return data; };

// The signing keys are made here once and never leave the database, apart from the public half.
async function keys() {
  const read = async () => must(await db.from("cinema_secret").select("value").eq("name", "vapid").maybeSingle());
  let row = await read();
  if (!row) {
    must(await db.from("cinema_secret").upsert({name: "vapid", value: JSON.stringify(webpush.generateVAPIDKeys())}, {onConflict: "name", ignoreDuplicates: true}));
    row = await read();
  }
  return JSON.parse(row!.value);
}

type Sub = {endpoint: string, user_id: string, sub: any, lang: string};
async function send(k: {publicKey: string, privateKey: string}, s: Sub, payload: unknown) {
  const req = webpush.generateRequestDetails({endpoint: s.endpoint, keys: s.sub.keys}, JSON.stringify(payload),
    {vapidDetails: {subject: SITE, publicKey: k.publicKey, privateKey: k.privateKey}, TTL: 43200});
  const r = await fetch(req.endpoint, {method: "POST", headers: req.headers as any, body: req.body as any, redirect: "manual"});
  if (r.status === 404 || r.status === 410) must(await db.from("cinema_push").delete().eq("endpoint", s.endpoint));   // the device unsubscribed
  else if (!r.ok) console.warn("push", r.status, new URL(s.endpoint).host);
  return r.ok || r.status === 404 || r.status === 410;
}

async function run() {
  const old = new Date(Date.now() - 4 * 60000).toISOString();
  must(await db.from("cinema_secret").upsert({name: "last_run", value: ""}, {onConflict: "name", ignoreDuplicates: true}));
  const claimed = must(await db.from("cinema_secret").update({value: new Date().toISOString()}).eq("name", "last_run").lt("value", old).select());
  if (!claimed!.length) return {skipped: "ran a moment ago"};
  const subs = must(await db.from("cinema_push").select("endpoint,user_id,sub,lang").order("created_at", {ascending: false}).limit(1000)) as Sub[];
  if (!subs.length) return {devices: 0};
  const ids = [...new Set(subs.map(s => s.user_id))];
  const states = must(await db.from("cinema_state").select("user_id,data").in("user_id", ids))!;
  const before = must(await db.from("cinema_notified").select("user_id,seen").in("user_id", ids))!;
  const res = await fetch(`${DATA}?t=${Date.now()}`);
  if (!res.ok) throw new Error("showtimes " + res.status);
  const data = await res.json(), now = cairoNow(), k = await keys();
  let sent = 0;
  for (const {user_id, data: state} of states) {
    const old = before.find(b => b.user_id === user_id)?.seen || {};
    const {seen, news} = plan(data, state, old, now), daily = roundup(data, state, old, now);
    Object.assign(seen, daily.seen);
    const mine = subs.filter(s => s.user_id === user_id).slice(0, 10);
    const messages = [...news.slice(0, 12).map(item => (lang: string) => message(item, lang)),
      ...(daily.films.length ? [(lang: string) => roundupMessage(daily.films, lang)] : [])];
    let delivered = !messages.length;
    for (const s of mine) {
      for (const make of messages) {
        try { if (await send(k, s, make(s.lang))) { delivered = true; sent++; } }
        catch (e) { console.warn("push", (e as Error).message); }
      }
    }
    if (delivered) must(await db.from("cinema_notified").upsert({user_id, seen}));   // otherwise try again next run
  }
  return {devices: subs.length, sent};
}

// One hello to the signed-in person's own devices, so they can see that it works.
async function hello(token: string) {
  const {data: {user}} = await db.auth.getUser(token);
  if (!user) return reply({error: "sign in first"}, 401);
  const subs = must(await db.from("cinema_push").select("endpoint,user_id,sub,lang").eq("user_id", user.id).limit(10)) as Sub[];
  const k = await keys();
  let sent = 0;
  for (const s of subs) {
    const ar = s.lang === "ar";
    if (await send(k, s, {title: ar ? "الإشعارات تعمل" : "Notifications are on", body: ar ? "سنخبرك عند ظهور مواعيد جديدة لأفلامك" : "You will hear when your films get new times", url: "app.html#you", tag: "hello"})) sent++;
  }
  return reply({sent});
}

Deno.serve(async (req) => {
  try {
    if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: HEADERS});
    if (req.method === "GET") return reply({key: (await keys()).publicKey});
    if (req.method !== "POST") return reply({error: "method"}, 405);
    const body = await req.json().catch(() => ({}));
    if (body.hello) return await hello((req.headers.get("authorization") || "").replace(/^Bearer /i, ""));
    return reply(await run());
  } catch (e) {
    console.error(e);
    return reply({error: "failed"}, 500);
  }
});
