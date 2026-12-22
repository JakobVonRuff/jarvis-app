// Verschluesselt einen Ordner mit Dokumenten (<ordner>/<sammlung>/<id>.json) fuer die App. Aufruf: node zuschliessen.mjs ordner daten.json
// Hier liegt nur der oeffentliche Schluessel: Damit kann man zuschliessen, aber nichts lesen.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { webcrypto as c } from 'node:crypto';
const [, , ein, aus = 'daten.json'] = process.argv, b64 = b => Buffer.from(b).toString('base64');
const docs = {}, ERLAUBT = ['briefings', 'tasks', 'events', 'projects', 'config', 'notes', 'weights', 'sleep', 'days', 'calendar'];
for (const s of readdirSync(ein, { withFileTypes: true })) if (s.isDirectory() && ERLAUBT.includes(s.name)) for (const f of readdirSync(`${ein}/${s.name}`)) if (f.endsWith('.json')) {
  const x = JSON.parse(readFileSync(`${ein}/${s.name}/${f}`, 'utf8'));
  docs[`${s.name}/${f.slice(0, -5)}`] = x && typeof x.data === 'object' && 'version' in x ? x.data : x;
}
const b = Object.keys(docs).filter(k => k.startsWith('briefings/')).sort().at(-1);
if (!b || !docs[b].headline || !docs['config/app']) throw new Error('Briefing oder config/app fehlt, daten.json bleibt wie sie ist');
const klar = JSON.stringify({ at: new Date().toISOString(), docs });
const pub = JSON.parse(readFileSync(new URL('./schluessel.json', import.meta.url), 'utf8')).oeffentlich;
const rsa = await c.subtle.importKey('jwk', pub, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
const aes = await c.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']), iv = c.getRandomValues(new Uint8Array(12));
const d = await c.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(klar));
const k = await c.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, await c.subtle.exportKey('raw', aes));
writeFileSync(aus, JSON.stringify({ v: 1, k: b64(k), iv: b64(iv), d: b64(d) }));
console.log('ok', Object.keys(docs).length, 'Dokumente, neuestes Briefing', b);
