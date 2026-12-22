// Verschluesselt eine JSON-Datei fuer die App. Aufruf: node zuschliessen.mjs eingabe.json daten.json
// Hier liegt nur der oeffentliche Schluessel: Damit kann man zuschliessen, aber nichts lesen.
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as c } from 'node:crypto';
const [, , ein, aus = 'daten.json'] = process.argv, b64 = b => Buffer.from(b).toString('base64');
const klar = JSON.stringify(JSON.parse(readFileSync(ein, 'utf8')));
const pub = JSON.parse(readFileSync(new URL('./schluessel.json', import.meta.url), 'utf8')).oeffentlich;
const rsa = await c.subtle.importKey('jwk', pub, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
const aes = await c.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']), iv = c.getRandomValues(new Uint8Array(12));
const d = await c.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(klar));
const k = await c.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, await c.subtle.exportKey('raw', aes));
writeFileSync(aus, JSON.stringify({ v: 1, k: b64(k), iv: b64(iv), d: b64(d) }));
console.log('ok', aus, b64(d).length);
