// Encrypts the Mandem pack so any listed password unlocks it.
// Usage: node tools/lock-mandem.mjs [private/mandem.json]
// Input: { "passwords": [...], "words": [[word, similar?, hint?], ...] }  (keep it out of git)
// Output: mandem.js with only ciphertext. Passwords are trimmed and lowercased.
import { readFileSync, writeFileSync } from "node:fs";
const { subtle } = globalThis.crypto;

const src = JSON.parse(readFileSync(process.argv[2] || "private/mandem.json", "utf8"));
const enc = new TextEncoder();
const b64 = buf => Buffer.from(buf).toString("base64");
const rnd = n => globalThis.crypto.getRandomValues(new Uint8Array(n));
const ITER = 250000;

const salt = rnd(16);
const dataKey = rnd(32);
const dk = await subtle.importKey("raw", dataKey, "AES-GCM", false, ["encrypt"]);
const iv = rnd(12);
const ct = await subtle.encrypt({ name: "AES-GCM", iv }, dk, enc.encode(JSON.stringify(src.words)));

const norm = p => p.trim().toLowerCase();
const keys = [];
for (const pw of [...new Set(src.passwords.map(norm))].sort(() => Math.random() - 0.5)) {
  const base = await subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveKey"]);
  const kek = await subtle.deriveKey({ name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" }, base,
    { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const kiv = rnd(12);
  keys.push({ iv: b64(kiv), k: b64(await subtle.encrypt({ name: "AES-GCM", iv: kiv }, kek, dataKey)) });
}

const out = { v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct), keys };
writeFileSync("mandem.js",
  "// Mandem pack (locked). Unlock it in the game with the password.\n" +
  `window.MANDEM_LOCKED = ${JSON.stringify(out, null, 1)};\n`);
console.log(`Locked ${src.words.length} words for ${keys.length} passwords.`);
