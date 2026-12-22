/* Browser-Version: ersetzt die Claude-Funktionen (Speicher, Stimme, Wetter). Alle Daten kommen verschluesselt und werden nur auf diesem Geraet geoeffnet. */
{
  const LS = { get: k => { try { return JSON.parse(localStorage.getItem('jarvis.web.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('jarvis.web.' + k, JSON.stringify(v)); } catch {} } };
  const bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), C = crypto.subtle;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- Schluessel: bleibt nicht auslesbar in der Datenbank des Browsers ---------- */
  const idb = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('jarvis', 1); o.onupgradeneeded = () => o.result.createObjectStore('k'); o.onerror = () => no(o.error); o.onsuccess = () => { const r = fn(o.result.transaction('k', mode).objectStore('k')); r.onsuccess = () => { ok(r.result); o.result.close(); }; r.onerror = () => no(r.error); }; });
  const unlock = async code => {
    const p = (await (await fetch('schluessel.json')).json()).privat;
    const base = await C.importKey('raw', new TextEncoder().encode(code.toLowerCase().replace(/[^a-z0-9]/g, '')), 'PBKDF2', false, ['deriveKey']);
    const kek = await C.deriveKey({ name: 'PBKDF2', salt: bin(p.salt), iterations: p.runden, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let raw; try { raw = await C.decrypt({ name: 'AES-GCM', iv: bin(p.iv) }, kek, bin(p.d)); } catch { throw new Error('falsch'); }
    return C.importKey('pkcs8', raw, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  };
  const open = async (key, x) => {
    const aes = await C.importKey('raw', await C.decrypt({ name: 'RSA-OAEP' }, key, bin(x.k)), 'AES-GCM', false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await C.decrypt({ name: 'AES-GCM', iv: bin(x.iv) }, aes, bin(x.d))));
  };

  /* ---------- Daten: Stand aus der Cloud, darueber die eigenen Aenderungen von diesem Geraet ---------- */
  let key, base = {}, mine = LS.get('eigene') || {}, stand = '', fresh = false; const subs = new Set();
  const all = () => {
    const m = { ...base };
    for (const [p, o] of Object.entries(mine)) { const b = base[p]; if (b?.updatedAt && Date.parse(b.updatedAt) > o.t) continue; if (o.v === null) delete m[p]; else m[p] = o.v; }
    return m;
  };
  const fire = () => subs.forEach(f => f());
  const write = (p, v) => { mine[p] = { v, t: Date.now() }; LS.set('eigene', mine); fire(); };
  const take = async x => { const d = await open(key, x); if (!d?.docs) throw new Error('leer'); base = d.docs; stand = x.iv; LS.set('daten', x); };
  let last = 0;
  const load = async force => { // true, wenn ein neuer Stand da ist
    if (!force && Date.now() - last < 5 * 6e4) return false; last = Date.now();
    const r = await fetch(DATEN + '?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }); if (!r.ok) throw new Error('netz');
    const x = await r.json(); fresh = true; if (x.iv === stand) return false;
    await take(x); fire(); return true;
  };
  const DATEN = 'daten.json';
  const snap = (p, v) => ({ id: p.split('/').pop(), exists: v !== undefined, data: () => v, metadata: { fromCache: !fresh } });
  const doc = p => ({ get: async () => snap(p, all()[p]), set: async v => write(p, v), update: async v => { const o = all()[p]; if (!o) throw { code: 'invalid_argument' }; write(p, { ...o, ...v }); }, delete: async () => write(p, null), onSnapshot: f => { const g = () => f(snap(p, all()[p])); subs.add(g); g(); return () => subs.delete(g); } });
  const col = (c, o, l) => ({ orderBy: (k, dir) => col(c, [k, dir], l), limit: n => col(c, o, n), onSnapshot: f => {
    const g = () => { let d = Object.entries(all()).filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => snap(k, v)); if (o) d.sort((a, b) => String(a.data()[o[0]]).localeCompare(String(b.data()[o[0]])) * (o[1] === 'desc' ? -1 : 1)); if (l) d = d.slice(0, l); f({ docs: d, metadata: { fromCache: false } }); };
    subs.add(g); g(); return () => subs.delete(g); } });

  /* ---------- Anmelden ---------- */
  const ready = (async () => {
    try { key = await idb('readonly', s => s.get('key')); } catch {}
    if (!key) key = await new Promise(done => {
      const el = document.createElement('div'); el.id = 'lock';
      el.innerHTML = '<form><span class="orb"><i></i><i></i></span><h1>Hallo!</h1><p>Gib einmal deinen Code ein. Danach merkt sich Jarvis dieses Gerät.</p><input type="text" name="username" value="Jarvis" autocomplete="username" hidden><input class="field" type="password" name="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Code" aria-label="Code" required><button class="btn main">Öffnen</button><p role="alert"></p></form>';
      document.body.append(el);
      const f = el.firstChild, b = f.querySelector('button'), msg = f.querySelector('[role=alert]');
      f.addEventListener('submit', async e => {
        e.preventDefault(); b.disabled = true; msg.textContent = 'Einen Moment …';
        try { const k = await unlock(f.password.value); try { await idb('readwrite', s => s.put(k, 'key')); } catch {} f.password.value = ''; el.classList.add('weg'); setTimeout(() => el.remove(), 500); done(k); }
        catch (x) { b.disabled = false; msg.textContent = x.message === 'falsch' ? 'Der Code stimmt nicht. Schau noch mal genau hin.' : 'Keine Verbindung. Versuch es noch mal.'; }
      });
    });
    const old = LS.get('daten'); if (old) try { await take(old); } catch {}
    try { await load(true); } catch (e) { console.warn('Daten', e.message); }
    try { navigator.storage?.persist?.(); } catch {}
  })();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && key) load().catch(() => {}); });
  setInterval(() => { if (!document.hidden && key) load().catch(() => {}); }, 6e4);

  /* ---------- Stimme des Geraets ---------- */
  const synth = window.speechSynthesis; let line = null, run = 0;
  const voice = () => { const v = synth.getVoices().filter(x => /^de/i.test(x.lang)); return v.find(x => /premium|enhanced|erweitert|natural|online/i.test(x.name)) || v.find(x => x.default) || v[0] || null; };
  const tts = synth && window.SpeechSynthesisUtterance ? {
    onLine: f => { line = f; return () => { line = null; }; },
    speak: l => new Promise((ok, no) => { const me = ++run; if (synth.speaking || synth.pending) synth.cancel(); if (synth.paused) synth.resume(); let left = l.length; l.forEach((x, i) => { const u = new SpeechSynthesisUtterance(x.text); u.lang = 'de-DE'; const v = voice(); if (v) u.voice = v; u.onstart = () => me === run && line?.({ line: i, id: x.id }); u.onend = () => { if (!--left && me === run) ok(); }; u.onerror = e => { if (me === run) /cancel|interrupt/.test(e.error) ? ok() : no({ code: e.error }); }; synth.speak(u); }); }),
    stop: () => { run++; synth.cancel(); }, pause: () => synth.pause(), resume: () => synth.resume()
  } : null;
  synth?.getVoices();

  /* ---------- Wetter von Open-Meteo, in die Form gebracht, die die App schon kennt ---------- */
  const W = [[[0, 1], 1, 'Klar'], [[2], 4, 'Leicht bewölkt'], [[3], 7, 'Bewölkt'], [[45, 48], 11, 'Nebel'], [[51, 53, 55, 56, 57], 18, 'Nieselregen'], [[61, 66, 80], 18, 'Leichter Regen'], [[63, 65, 67, 81, 82], 18, 'Regen'], [[71, 77, 85], 22, 'Leichter Schnee'], [[73, 75, 86], 22, 'Schnee'], [[95, 96, 99], 15, 'Gewitter']];
  const wmo = c => W.find(x => x[0].includes(c)) || [0, 7, 'Bewölkt'];
  let wx, wxAt = 0;
  const weather = async () => {
    if (wx && Date.now() - wxAt < 5 * 6e4) return wx;
    const o = all()['config/app']?.ort; if (!o) throw { code: 'kein_ort' };
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${+o.lat}&longitude=${+o.lon}&current=temperature_2m,apparent_temperature,weather_code&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FBerlin&forecast_days=7&forecast_hours=13`);
    if (!r.ok) throw { code: 'tool_error' }; wx = await r.json(); wxAt = Date.now(); return wx;
  };
  const mcp = { quelle: 'Open-Meteo', callTool: async (_, tool) => {
    const w = await weather(), off = w.utc_offset_seconds;
    if (/current/.test(tool)) { const c = w.current, k = wmo(c.weather_code); return { payload: { currentConditions: { temperatureValue: c.temperature_2m, realFeelValue: c.apparent_temperature, iconCode: k[1], phrase: k[2] }, alerts: [] }, cache: { storedAt: wxAt } }; }
    if (/hourly/.test(tool)) return { payload: { hourlyForecast: w.hourly.time.map((t, i) => ({ epoch: Date.parse(t + 'Z') / 1000 - off, date: t, temperatureValue: w.hourly.temperature_2m[i], icon: wmo(w.hourly.weather_code[i])[1] })) } };
    return { payload: { dailyForecast: w.daily.time.map((t, i) => ({ date: t, day: { temperature: w.daily.temperature_2m_max[i], icon: wmo(w.daily.weather_code[i])[1] }, night: { temperature: w.daily.temperature_2m_min[i] } })) } };
  } };

  const api = { db: { doc, collection: col }, tts, mcp };
  window.claude = { web: true, neu: () => load(true), use: async n => { await ready; return api[n] || null; } };
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
