// Місто в Telegram: віддає ту саму сторінку й з'єднує телефон із ноутбуком. Ключ кімнати знають лише вони двоє.
// Прохання з телефона лежить у черзі, доки ноутбук не підтвердить, що взяв його: приспаний ноутбук нічого не загубить.
import {DurableObject} from 'cloudflare:workers';
const RAW = 'https://raw.githubusercontent.com/oleksiyevych/livecity/main/', TYPE = {html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', ttf: 'font/ttf'}, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', KEY = /^[a-f0-9]{48}$/;
const json = (v, status = 200) => new Response(JSON.stringify(v), {status, headers: {'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store'}});
async function page(path) {
  const f = path === '/' ? 'index.html' : path.slice(1); if (!/^(index\.html|(src|lib)\/[\w.]+\.js)$/.test(f)) return new Response('Немає такої сторінки', {status: 404});
  const r = await fetch(RAW + f, {cf: {cacheTtl: 120, cacheEverything: true}}); if (!r.ok) return new Response('Місто зараз недоступне', {status: 502}); const h = {'content-type': TYPE[f.split('.').pop()], 'cache-control': f === 'index.html' ? 'no-cache' : 'public, max-age=120', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer'};
  if (f !== 'index.html') return new Response(r.body, {headers: h}); const t = (await r.text()).replace('<script type="module" src="./src/main.js"></script>', '<script src="https://telegram.org/js/telegram-web-app.js"></script>\n<script type="module" src="./src/phone.js"></script>').replace('content="width=device-width,initial-scale=1"', 'content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover"'); return new Response(t, {headers: h});
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url), p = u.pathname;
    if (p === '/ws') { const k = u.searchParams.get('k') || ''; if (req.headers.get('upgrade') !== 'websocket' || !KEY.test(k)) return json({err: 'bad'}, 400); return env.ROOM.get(env.ROOM.idFromName('room:' + k)).fetch(req); }
    if (req.method === 'POST' && (p === '/code' || p === '/pair')) {
      const b = await req.text(); if (b.length > 300) return json({err: 'bad'}, 400); let q; try { q = JSON.parse(b); } catch { return json({err: 'bad'}, 400); }
      if (p === '/code') { if (!KEY.test(q.key || '')) return json({err: 'bad'}, 400); const c = [...crypto.getRandomValues(new Uint8Array(8))].map(v => ABC[v % 32]).join(''); await env.ROOM.get(env.ROOM.idFromName('code:' + c)).put(q.key); return json({code: c}); }
      const c = String(q.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 8) return json({err: 'code'}, 404); const key = await env.ROOM.get(env.ROOM.idFromName('code:' + c)).take(); return key ? json({key}) : json({err: 'code'}, 404);
    }
    return req.method === 'GET' ? page(p) : json({err: 'bad'}, 405);
  }
};
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  /* Код для під'єднання: одноразовий, діє чверть години */
  async put(key) { await this.ctx.storage.put('pair', {key, till: Date.now() + 9e5}); await this.ctx.storage.setAlarm(Date.now() + 9e5); }
  async take() { const q = await this.ctx.storage.get('pair'); if (!q) return null; await this.ctx.storage.deleteAll(); await this.ctx.storage.deleteAlarm(); return q.till > Date.now() ? q.key : null; }
  async alarm() { await this.ctx.storage.deleteAll(); }
  all(tag) { return this.ctx.getWebSockets(tag); }
  tell(tag, v) { const s = typeof v === 'string' ? v : JSON.stringify(v); for (const w of this.all(tag)) try { w.send(s); } catch {} }
  async fetch(req) {
    const role = new URL(req.url).searchParams.get('role') === 'host' ? 'host' : 'view', [a, b] = Object.values(new WebSocketPair()); if (role === 'host') for (const w of this.all('host')) try { w.close(4000, 'інше місто'); } catch {} else if (this.all('view').length > 5) return new Response('Забагато телефонів', {status: 429});
    this.ctx.acceptWebSocket(b, [role]); if (role === 'view') { const s = await this.ctx.storage.get('save'); if (s) b.send(s); const q = await this.ctx.storage.get('queue'); if (q?.length) b.send(JSON.stringify({t: 'queue', l: q})); b.send(JSON.stringify({t: 'host', on: this.all('host').length > 0})); this.tell('host', {t: 'viewers', n: this.all('view').length, hello: 1}); }
    else { const q = await this.ctx.storage.get('queue'); for (const c of q || []) b.send(c); b.send(JSON.stringify({t: 'viewers', n: this.all('view').length, hello: 1})); this.tell('view', {t: 'host', on: true}); }
    return new Response(null, {status: 101, webSocket: a});
  }
  async webSocketMessage(w, m) {
    if (typeof m !== 'string' || m.length > 1.5e6) return; const host = this.ctx.getTags(w).includes('host');
    if (host && m.startsWith('{"t":"wipe"')) { for (const q of this.all('view')) try { q.close(4001, 'від’єднано'); } catch {} await this.ctx.storage.deleteAll(); return; }
    if (host && m.startsWith('{"t":"ack"')) { let i; try { i = JSON.parse(m).i; } catch { return; } const q = (await this.ctx.storage.get('queue')) || [], r = q.filter(c => { try { return JSON.parse(c).i !== i; } catch { return false; } }); if (r.length !== q.length) await this.ctx.storage.put('queue', r); return; }
    if (host) { if (m.startsWith('{"t":"save"')) await this.ctx.storage.put('save', m); this.tell('view', m); return; }
    if (m.length < 200 && m.startsWith('{"t":"me"')) return this.tell('host', m); // прогулянка: де зараз іде господар, без черги
    if (m.length > 4000 || !m.startsWith('{"t":"cmd"')) return; const q = (await this.ctx.storage.get('queue')) || []; if (q.length >= 20) q.shift(); q.push(m); await this.ctx.storage.put('queue', q); if (this.all('host').length) this.tell('host', m); else w.send('{"t":"queued"}');
  }
  async webSocketClose(w) { const host = this.ctx.getTags(w).includes('host'); try { w.close(); } catch {} if (host) { if (!this.all('host').filter(q => q !== w).length) this.tell('view', {t: 'host', on: false}); } else this.tell('host', {t: 'viewers', n: this.all('view').filter(q => q !== w).length}); }
  async webSocketError(w) { return this.webSocketClose(w); }
}
