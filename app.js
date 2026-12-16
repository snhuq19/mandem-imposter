(() => {
  "use strict";

  // ---------- state ----------
  const KEY = "mandem-imposter-v1";
  const DEFAULTS = {
    players: [],
    settings: { packs: ["Food", "Places", "Animals"], mode: "classic", imposters: 1, hint: "related", custom: "", perPack: 25 },
    mandemAdded: [],   // [word, similar, hint] added on this phone
    mandemPw: "",      // password that unlocked the Mandem pack on this phone
    mandemUnlocked: null,
    lockPrompted: false,
    used: {},          // words already played, so nothing repeats until a pack runs out
    round: null,
    screen: "setup",
  };

  const clone = o => JSON.parse(JSON.stringify(o));
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.settings) return { ...clone(DEFAULTS), ...s, settings: { ...DEFAULTS.settings, ...s.settings } };
    } catch (e) { /* fall through */ }
    return clone(DEFAULTS);
  }
  const S = load();
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));

  // ---------- helpers ----------
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rand = n => Math.floor(Math.random() * n);
  const pick = a => a[rand(a.length)];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const maxImposters = n => Math.max(1, Math.min(3, Math.floor((n - 1) / 2)));

  const PACKS = window.PACKS || {};
  const LOCKED = window.MANDEM_LOCKED || null;
  const hasMandem = () => !LOCKED || !!S.mandemUnlocked;
  const packNames = () => (hasMandem() ? ["Mandem", ...Object.keys(PACKS)] : Object.keys(PACKS));

  const parseLine = line => {
    const [w, d, h] = line.split("/").map(x => x.trim());
    return w ? [w, d || "", h || ""] : null;
  };
  const mandemWords = () => [...(S.mandemUnlocked || []), ...S.mandemAdded];
  const packWords = name => (name === "Mandem" ? mandemWords() : PACKS[name] || []);
  const customWords = () => S.settings.custom.split("\n").map(parseLine).filter(Boolean);

  const MAX_PER_PACK = 25;
  const perPack = () => Math.min(MAX_PER_PACK, Math.max(1, S.settings.perPack || MAX_PER_PACK));
  const activePacks = () => S.settings.packs.filter(p => packNames().includes(p));
  const keyOf = e => `${e.cat}|${e.w}`;

  // every word in the chosen packs (used to look words up and find similar words)
  function buildPool() {
    const pool = [];
    for (const name of activePacks()) for (const [w, d, h] of packWords(name)) pool.push({ cat: name, w, d, h });
    for (const [w, d, h] of customWords()) pool.push({ cat: "Custom", w, d, h });
    return pool;
  }

  // The deck: up to `perPack` words from each normal pack, plus all Mandem and custom words.
  // Words are drawn at random and never repeat until the whole deck is played, then it reshuffles.
  // Changing packs, the limit or custom words starts a new deck.
  const deckSig = () => JSON.stringify([[...activePacks()].sort(), perPack(), S.settings.custom, mandemWords().length]);
  function buildDeck() {
    const keys = [];
    for (const name of activePacks()) {
      let words = packWords(name);
      if (name !== "Mandem" && words.length > perPack()) {
        // next deck gets words this pack hasn't given yet
        let fresh = words.filter(([w]) => !S.used[`${name}|${w}`]);
        if (fresh.length < perPack()) { words.forEach(([w]) => delete S.used[`${name}|${w}`]); fresh = words; }
        words = shuffle(fresh).slice(0, perPack());
      }
      keys.push(...words.map(([w]) => `${name}|${w}`));
    }
    keys.push(...customWords().map(([w]) => `Custom|${w}`));
    return keys;
  }

  // ---------- markup bits ----------
  const mugHTML = (name, extra = "") =>
    `<div class="mug big">${extra}<div class="hd"></div><div class="bd"></div><div class="plate">${esc(name.toUpperCase())}</div></div>`;

  const sceneSVG = () => `
    <svg viewBox="0 0 320 200" aria-hidden="true">
      <defs>
        <radialGradient id="cone" cx="50%" cy="0%" r="100%">
          <stop offset="0" stop-color="#ffd678" stop-opacity=".42"/>
          <stop offset="1" stop-color="#ffd678" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <g class="swing">
        <line x1="160" y1="0" x2="160" y2="34" stroke="#555" stroke-width="2"/>
        <path d="M134 56 Q160 24 186 56 Z" fill="#3a3a3a" stroke="#222"/>
        <g class="lamp-light">
          <ellipse cx="160" cy="56" rx="8" ry="3.5" fill="#ffe7a8"/>
          <path d="M137 56 L40 190 L280 190 L183 56 Z" fill="url(#cone)"/>
        </g>
      </g>
      <rect x="80" y="150" width="160" height="9" rx="3" fill="#6b4a2a" stroke="#3a2614"/>
      <line x1="94" y1="159" x2="94" y2="196" stroke="#6b4a2a" stroke-width="6"/>
      <line x1="226" y1="159" x2="226" y2="196" stroke="#6b4a2a" stroke-width="6"/>
      <line x1="0" y1="196" x2="320" y2="196" stroke="#25284a" stroke-width="2"/>
    </svg>`;

  // ---------- screens ----------
  const SCREENS = ["setup", "pass", "game", "suspense", "reveal"];
  function go(screen) {
    S.screen = screen;
    save();
    render();
  }
  function render() {
    for (const s of SCREENS) $(s).classList.toggle("hidden", s !== S.screen);
    document.body.classList.toggle("dark", ["game", "suspense", "reveal"].includes(S.screen));
    ({ setup: renderSetup, pass: renderPass, game: renderGame, suspense: renderSuspense, reveal: renderReveal })[S.screen]();
    window.scrollTo(0, 0);
  }

  // ---------- setup ----------
  function renderSetup() {
    const n = S.players.length;
    $("playerList").innerHTML = S.players
      .map((p, i) => `<li><span>${esc(p)}</span><button type="button" class="x" data-i="${i}" aria-label="Remove ${esc(p)}">✕</button></li>`)
      .join("");
    $("playerNote").textContent = n < 3 ? `Add at least ${3 - n} more.` : `${n} players`;

    const max = maxImposters(n);
    if (S.settings.imposters > max) S.settings.imposters = max;
    [...$("imposters").options].forEach(o => (o.disabled = +o.value > max));
    $("imposters").value = S.settings.imposters;

    renderPacks();

    for (const b of $("mode").children) b.classList.toggle("on", b.dataset.mode === S.settings.mode);
    $("modeNote").textContent = S.settings.mode === "classic"
      ? "The imposter knows they're the imposter and gets a hint."
      : "The imposter gets a similar word and doesn't know they're the imposter.";
    $("hintWrap").classList.toggle("hidden", S.settings.mode !== "classic");
    $("hint").value = S.settings.hint;

    $("perPack").value = S.settings.perPack;
    $("custom").value = S.settings.custom;
    const c = customWords().length;
    $("customCount").textContent = c ? `(${c})` : "";
    $("editMandem").textContent = hasMandem() ? `Edit Mandem pack (${mandemWords().length} words)` : "Unlock Mandem pack";
  }

  function renderPacks() {
    const PACK_NAMES = packNames();
    const sel = S.settings.packs.filter(p => PACK_NAMES.includes(p));
    const all = PACK_NAMES.every(p => sel.includes(p));
    $("packsBtn").textContent = !sel.length ? "Pick packs" : all ? "Random (all packs)"
      : sel.length <= 2 ? sel.join(", ") : `${sel.slice(0, 2).join(", ")} +${sel.length - 2}`;
    $("packsPanel").innerHTML =
      PACK_NAMES.map(p => `<label><input type="checkbox" data-pack="${esc(p)}" ${sel.includes(p) ? "checked" : ""}>${esc(p)}<small>${packWords(p).length}</small></label>`).join("") +
      `<hr><label><input type="checkbox" data-pack="*" ${all ? "checked" : ""}>🎲 Random (all packs)</label>`;
  }

  $("addForm").addEventListener("submit", e => {
    e.preventDefault();
    const name = $("nameInput").value.trim();
    if (!name) return;
    if (S.players.some(p => p.toLowerCase() === name.toLowerCase())) { $("setupError").textContent = `${name} is already in.`; return; }
    S.players.push(name);
    $("nameInput").value = "";
    $("setupError").textContent = "";
    save(); renderSetup();
    $("nameInput").focus();
  });
  $("playerList").addEventListener("click", e => {
    const i = e.target.dataset.i;
    if (i === undefined) return;
    S.players.splice(+i, 1);
    save(); renderSetup();
  });

  $("packsBtn").addEventListener("click", () => $("packsPanel").classList.toggle("hidden"));
  document.addEventListener("click", e => { if (!$("packs").contains(e.target)) $("packsPanel").classList.add("hidden"); });
  $("packsPanel").addEventListener("change", e => {
    const p = e.target.dataset.pack;
    const PACK_NAMES = packNames();
    if (p === "*") S.settings.packs = e.target.checked ? [...PACK_NAMES] : [];
    else if (e.target.checked) S.settings.packs = PACK_NAMES.filter(x => x === p || S.settings.packs.includes(x));
    else S.settings.packs = S.settings.packs.filter(x => x !== p);
    save(); renderPacks();
  });

  $("mode").addEventListener("click", e => {
    if (!e.target.dataset.mode) return;
    S.settings.mode = e.target.dataset.mode;
    save(); renderSetup();
  });
  $("imposters").addEventListener("change", e => { S.settings.imposters = +e.target.value; save(); });
  $("hint").addEventListener("change", e => { S.settings.hint = e.target.value; save(); });
  $("custom").addEventListener("input", e => {
    S.settings.custom = e.target.value;
    const c = customWords().length;
    $("customCount").textContent = c ? `(${c})` : "";
    save();
  });
  $("perPack").addEventListener("input", e => {
    const v = Math.round(+e.target.value);
    if (!e.target.value || v < 1 || v > MAX_PER_PACK) {
      $("perPackNote").textContent = `Pick a number from 1 to ${MAX_PER_PACK}.`;
      $("perPackNote").classList.add("error");
      return;
    }
    $("perPackNote").textContent = "Limit is 25 max.";
    $("perPackNote").classList.remove("error");
    S.settings.perPack = v;
    save();
  });
  $("perPack").addEventListener("blur", () => { $("perPack").value = S.settings.perPack; $("perPackNote").classList.remove("error");
    $("perPackNote").textContent = "Limit is 25 max."; });
  $("startBtn").addEventListener("click", startRound);

  // ---------- mandem editor ----------
  function openMandem() {
    const starter = S.mandemUnlocked || [];
    const line = ([w, d, h]) => `${esc(w)}${d ? ` <small>/ ${esc(d)}</small>` : ""}${h ? ` <small>· ${esc(h)}</small>` : ""}`;
    openModal(`
      <h2>Mandem pack</h2>
      <p class="note">Your own words and inside jokes. Similar word and hint are optional.</p>
      <form id="mForm">
        <input id="mWord" placeholder="Word" maxlength="40" autocomplete="off" style="margin-top:12px">
        <div class="row" style="margin-top:8px">
          <input id="mDecoy" placeholder="Similar word" maxlength="40" autocomplete="off">
          <input id="mHint" placeholder="Hint" maxlength="40" autocomplete="off">
        </div>
        <button type="submit" class="btn">Add word</button>
      </form>
      <ul class="list" id="mList">
        ${S.mandemAdded.map((e, i) => `<li><span>${line(e)}</span><button type="button" class="x" data-i="${i}" aria-label="Remove">✕</button></li>`).join("")}
        ${starter.map(e => `<li><span>${line(e)}</span><small>built in</small></li>`).join("")}
      </ul>
      ${!S.mandemAdded.length && !starter.length ? `<p class="note">No words yet.</p>` : ""}
      <details>
        <summary>Share or import a list</summary>
        <p class="note">One per line: word / similar word / hint. Copy yours to send to a friend, or paste theirs and import.</p>
        <textarea id="mBulk" rows="5">${esc(S.mandemAdded.map(e => e.filter(Boolean).join(" / ")).join("\n"))}</textarea>
        <div class="row">
          <button type="button" class="btn ghost" id="mCopy">Copy</button>
          <button type="button" class="btn ghost" id="mImport">Import</button>
        </div>
      </details>
      <button type="button" class="btn ghost" id="mClose">Done</button>`);

    $("mForm").addEventListener("submit", e => {
      e.preventDefault();
      const w = $("mWord").value.trim();
      if (!w) return;
      S.mandemAdded.unshift([w, $("mDecoy").value.trim(), $("mHint").value.trim()]);
      save(); openMandem(); $("mWord").focus();
    });
    $("mList").addEventListener("click", e => {
      const i = e.target.dataset.i;
      if (i === undefined) return;
      S.mandemAdded.splice(+i, 1);
      save(); openMandem();
    });
    $("mCopy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText($("mBulk").value); $("mCopy").textContent = "Copied"; }
      catch (e) { $("mBulk").select(); }
    });
    $("mImport").addEventListener("click", () => {
      const have = new Set(mandemWords().map(e => e[0].toLowerCase()));
      for (const e of $("mBulk").value.split("\n").map(parseLine).filter(Boolean)) {
        if (!have.has(e[0].toLowerCase())) { S.mandemAdded.push(e); have.add(e[0].toLowerCase()); }
      }
      save(); openMandem();
    });
    $("mClose").addEventListener("click", () => { closeModal(); renderSetup(); });
  }
  $("editMandem").addEventListener("click", () => (hasMandem() ? openMandem() : openUnlock()));

  // ---------- mandem lock ----------
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function decryptMandem(pw) {
    try {
      const enc = new TextEncoder(), sub = crypto.subtle;
      const base = await sub.importKey("raw", enc.encode(pw.trim().toLowerCase()), "PBKDF2", false, ["deriveKey"]);
      const kek = await sub.deriveKey({ name: "PBKDF2", salt: b64(LOCKED.salt), iterations: LOCKED.iter, hash: "SHA-256" },
        base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      for (const k of LOCKED.keys) {
        let raw;
        try { raw = await sub.decrypt({ name: "AES-GCM", iv: b64(k.iv) }, kek, b64(k.k)); } catch (e) { continue; }
        const dk = await sub.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
        const pt = await sub.decrypt({ name: "AES-GCM", iv: b64(LOCKED.iv) }, dk, b64(LOCKED.ct));
        return JSON.parse(new TextDecoder().decode(pt));
      }
    } catch (e) { /* wrong password or no crypto support */ }
    return null;
  }

  function openUnlock() {
    openModal(`
      <h2>Mandem pack</h2>
      <p class="note">Got the password? Enter it to unlock the Mandem pack. No password? Skip and play the other packs.</p>
      <form id="lockForm">
        <input id="lockPw" type="password" placeholder="Password" autocomplete="off" autocapitalize="none" style="margin-top:12px">
        <p class="error" id="lockErr"></p>
        <button type="submit" class="btn" id="lockGo">Unlock</button>
      </form>
      <button type="button" class="btn ghost" id="lockSkip">Skip</button>`);
    $("lockPw").focus();
    $("lockForm").addEventListener("submit", async e => {
      e.preventDefault();
      const pw = $("lockPw").value;
      if (!pw.trim()) return;
      $("lockGo").textContent = "Checking...";
      const words = await decryptMandem(pw);
      if (!words) { $("lockGo").textContent = "Unlock"; $("lockErr").textContent = "Not on the list. Try again."; return; }
      S.mandemPw = pw.trim().toLowerCase();
      S.mandemUnlocked = words;
      S.lockPrompted = true;
      if (!S.settings.packs.includes("Mandem")) S.settings.packs.unshift("Mandem");
      save(); closeModal(); renderSetup();
    });
    $("lockSkip").addEventListener("click", () => { S.lockPrompted = true; save(); closeModal(); });
  }

  // ---------- modal ----------
  function openModal(html) { $("modalBox").innerHTML = html; $("modal").classList.remove("hidden"); }
  function closeModal() { $("modal").classList.add("hidden"); $("modalBox").innerHTML = ""; }

  // ---------- round ----------
  function startRound() {
    const err = msg => { $("setupError").textContent = msg; if (S.screen !== "setup") go("setup"); };
    const n = S.players.length;
    if (n < 3) return err("You need at least 3 players.");
    const pool = buildPool();
    if (!pool.length) {
      return err(S.settings.packs.includes("Mandem") && !mandemWords().length
        ? "The Mandem pack is empty. Add some words or pick another pack."
        : "Pick at least one word pack or add custom words.");
    }
    const similar = S.settings.mode === "similar";
    if (similar && new Set(pool.map(e => e.w.toLowerCase())).size < 2 && !pool.some(e => e.d)) {
      return err("Similar word mode needs at least 2 words.");
    }
    $("setupError").textContent = "";

    // draw the next word from the deck
    const sig = deckSig();
    if (!S.deck || S.deck.sig !== sig || !S.deck.left.length) S.deck = { sig, left: buildDeck() };
    let entry = null;
    while (!entry && S.deck.left.length) {
      const k = S.deck.left.splice(rand(S.deck.left.length), 1)[0];
      entry = pool.find(e => keyOf(e) === k);
    }
    if (!entry) { S.deck = { sig, left: buildDeck() }; entry = pick(pool); }
    S.used[keyOf(entry)] = 1;

    let decoy = entry.d;
    if (!decoy) {
      const others = pool.filter(e => e.w.toLowerCase() !== entry.w.toLowerCase());
      const sameCat = others.filter(e => e.cat === entry.cat);
      decoy = (pick(sameCat.length ? sameCat : others) || {}).w || "";
    }

    const count = Math.min(S.settings.imposters, maxImposters(n));
    const imposters = shuffle(S.players).slice(0, count);
    const crew = S.players.filter(p => !imposters.includes(p));

    let hint = null;
    if (S.settings.hint === "related") hint = entry.h || entry.cat;
    else if (S.settings.hint === "category") hint = entry.cat;

    S.round = {
      mode: S.settings.mode,
      word: entry.w, decoy, cat: entry.cat, hint,
      imposters,
      order: [...S.players],
      idx: 0,
      first: pick(crew),
    };
    flipped = false;
    go("pass");
  }

  // ---------- pass the phone ----------
  let flipped = false;

  function renderPass() {
    const r = S.round, name = r.order[r.idx];
    const last = r.idx === r.order.length - 1;
    $("passStep").textContent = `${r.idx + 1} of ${r.order.length}`;
    $("passLead").textContent = `Hand the phone to ${name}`;
    $("card").classList.remove("flipped");
    $("cardBack").innerHTML = `
      <div class="heights">6'0<br>5'6<br>5'0<br>4'6</div>
      <div class="hd"></div><div class="bd"></div>
      <div class="plate">${esc(name.toUpperCase())}<small>#${String(1000 + r.idx * 7 + 17).slice(1)}</small></div>`;
    $("cardFront").className = "face front";
    $("cardFront").innerHTML = "";
    $("tapNote").textContent = "Tap the card to flip it";
    $("passBtn").textContent = last ? "Start" : "Pass to next";
    $("passBtn").classList.add("hidden");
    flipped = false;
  }

  function fillFront() {
    const r = S.round, name = r.order[r.idx];
    const isImp = r.imposters.includes(name);
    const front = $("cardFront");
    if (isImp && r.mode === "classic") {
      const others = r.imposters.filter(p => p !== name);
      front.className = "face front imp";
      front.innerHTML = `
        <div class="tag t">MANDEM</div>
        <div class="small">You are the</div>
        <div class="word">IMPOSTER</div>
        <div class="hintbox">${r.hint ? `Hint: <b>${esc(r.hint)}</b>` : "No hint this round"}</div>
        ${others.length ? `<div class="small" style="margin-top:10px">With: ${others.map(esc).join(", ")}</div>` : ""}
        <div class="tag b">IMPOSTER</div>`;
    } else {
      const word = isImp ? r.decoy : r.word;
      front.className = "face front crew";
      front.innerHTML = `
        <div class="diamond d1"></div><div class="diamond d2"></div>
        <div class="small">Your word</div>
        <div class="word">${esc(word)}</div>
        <div class="small">${esc(r.cat)}</div>`;
    }
  }

  $("card").addEventListener("click", () => {
    flipped = !flipped;
    if (flipped) fillFront();
    $("card").classList.toggle("flipped", flipped);
    $("tapNote").textContent = flipped ? "Tap again to hide it" : "Tap the card to flip it";
    if (flipped) $("passBtn").classList.remove("hidden");
  });

  $("passBtn").addEventListener("click", () => {
    const r = S.round;
    r.idx++;
    if (r.idx >= r.order.length) go("game");
    else { save(); renderPass(); }
  });

  // ---------- interrogation ----------
  function renderGame() {
    $("gameScene").innerHTML = sceneSVG();
    $("firstName").textContent = S.round.first;
  }

  $("revealBtn").addEventListener("click", () => {
    openModal(`
      <h2>Reveal the imposter?</h2>
      <p class="note">Make sure everyone's made their accusations first.</p>
      <div class="row" style="margin-top:6px">
        <button type="button" class="btn ghost" id="notYet">Not yet</button>
        <button type="button" class="btn danger" id="doReveal">Reveal</button>
      </div>`);
    $("notYet").addEventListener("click", closeModal);
    $("doReveal").addEventListener("click", () => { closeModal(); go("suspense"); });
  });

  // ---------- suspense -> reveal ----------
  let suspenseTimer = null;
  function renderSuspense() {
    $("suspenseScene").innerHTML = sceneSVG();
    $("suspense").querySelector("h2").textContent = S.round.imposters.length > 1 ? "The imposters are..." : "The imposter is...";
    clearTimeout(suspenseTimer);
    suspenseTimer = setTimeout(() => go("reveal"), 2200);
  }

  function renderReveal() {
    const r = S.round, many = r.imposters.length > 1;
    $("revealMode").textContent = r.mode === "classic" ? "Classic" : "Similar word";
    $("revealMugs").classList.toggle("many", many);
    $("revealMugs").innerHTML = r.imposters.map(p => mugHTML(p, `<div class="stamp">IMPOSTER</div>`)).join("");
    const names = r.imposters.length === 1 ? r.imposters[0]
      : `${r.imposters.slice(0, -1).join(", ")} and ${r.imposters[r.imposters.length - 1]}`;
    $("revealName").textContent = names;
    $("revealSub").textContent = many ? "were the imposters" : "was the imposter";
    if (r.mode === "classic") {
      $("revealWords").innerHTML = `
        <div class="wordbox">
          <div class="note" style="margin:0">The word was</div>
          <div class="big">${esc(r.word)}</div>
          <div class="note" style="margin:0">${r.hint ? `Hint they got: ${esc(r.hint)}` : "They got no hint"}</div>
        </div>`;
    } else {
      $("revealWords").innerHTML = `
        <div class="words2">
          <div class="wordbox"><div class="note" style="margin:0">Everyone had</div><div class="big">${esc(r.word)}</div></div>
          <div class="wordbox bad"><div class="note" style="margin:0">${many ? "They had" : `${esc(r.imposters[0])} had`}</div><div class="big">${esc(r.decoy)}</div></div>
        </div>`;
    }
  }

  $("nextRound").addEventListener("click", startRound);
  $("changeSetup").addEventListener("click", () => { S.round = null; go("setup"); });

  // ---------- boot ----------
  if (S.screen !== "setup" && !S.round) S.screen = "setup";
  if (S.screen === "suspense") S.screen = "reveal";
  if (!LOCKED) { S.mandemUnlocked = null; }
  render();
  if (LOCKED && S.mandemPw) {
    // refresh in case the pack changed since this phone unlocked it
    decryptMandem(S.mandemPw).then(words => {
      S.mandemUnlocked = words;
      if (!words) S.mandemPw = "";
      save();
      if (S.screen === "setup") renderSetup();
    });
  } else if (LOCKED && !S.mandemUnlocked && !S.lockPrompted && S.screen === "setup") {
    openUnlock();
  }
})();
