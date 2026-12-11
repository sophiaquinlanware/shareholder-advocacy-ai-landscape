// Ask the site, part 2: the question box on the Principles page. ask.js works out the answer; this file draws it and
// opens a record on the site. The question stays in the browser.
(() => {
  const form = document.getElementById("ask"), out = document.getElementById("ask-out"), say = document.getElementById("ask-say");
  if (!form || !out || !window.ASK) return;
  const box = form.querySelector("input"), esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const FIRST = 5, sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
  const HEAD = { none: "Not in the data", declined: "Not something this site answers", closest: "Closest matches" };

  // Three files the rest of the site does not load up front, fetched when someone first uses the box.
  let extra = null;
  const get = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); });
  function load() {
    extra ||= Promise.all([get("data/instruments.json"), get("data/commitments.json"), get("data/ai_effects.json")]).catch((e) => { extra = null; throw e; });
    return extra;
  }
  const NEEDS = ["companies", "upcoming", "people", "proposals", "causality", "graph", "fund_votes", "value_chain", "value_chain_dependence", "value_chain_companies", "holdings", "public_opinion"];
  const ready = () => window.DATA && NEEDS.every((k) => window.DATA[k]) && window.statusLabel && window.RULES;
  async function data() {
    const [instruments, commitments, ai_effects] = await load();
    for (let i = 0; !ready(); i += 1) {
      if (i > 100) throw new Error("The site’s data did not load");
      await sleep(150);
    }
    return { ...window.DATA, instruments, commitments, ai_effects };
  }

  const link = (s) => (/^https?:\/\//.test(s.url || "") ? ` <a class="src" href="${esc(s.url)}" target="_blank" rel="noopener">[${esc(s.label)}]</a>` : "");
  function record(r, i) {
    const links = r.sources.map(link).join("");
    const rest = r.facts.slice(2);
    return `<li class="ask-rec"${i >= FIRST ? " hidden" : ""}><p class="ask-kind">${esc(r.type)}</p><p class="ask-t" id="ask-t${i}" tabindex="-1">${esc(r.title)}</p>
      ${r.facts.slice(0, 2).map((f) => `<p class="ask-f">${esc(f)}</p>`).join("")}
      ${r.tags.map((t) => `<p class="ask-f unverified">${esc(t[0].toUpperCase() + t.slice(1))}</p>`).join("")}
      ${rest.length ? `<details class="ask-more"><summary>More on this record<span class="visually-hidden">: ${esc(r.title)}</span></summary>${rest.map((f) => `<p class="ask-f">${esc(f)}</p>`).join("")}</details>` : ""}
      <p class="ask-go"><button type="button" class="tool" data-open="${i}" aria-describedby="ask-t${i}">${esc(r.open.label)}</button>${links || (r.type === "Page" || r.type === "Effect of AI" ? "" : ` <span class="unverified">source pending</span>`)}</p></li>`;
  }
  function draw(a) {
    out.innerHTML = `${a.read ? `<p class="ask-read">Read as: ${esc(a.read)}</p>` : ""}
      ${a.records.length ? `<h3 class="ask-h">${a.records.length === 1 ? "The record behind this" : `The ${a.records.length} records behind this`}</h3><ul class="ask-recs">${a.records.map(record).join("")}</ul>` : ""}
      ${a.records.length > FIRST ? `<button type="button" class="tool" id="ask-all">Show all ${a.records.length}</button>` : ""}`;
    say.innerHTML = `${HEAD[a.kind] ? `<h3 class="ask-head">${HEAD[a.kind]}</h3>` : ""}${a.lines.map((l, i) => `<p${i ? "" : ' class="ask-lead"'}>${esc(l)}</p>`).join("")}`;
    // On a phone the answer starts below the fold, so bring it up; on a desktop it is already in view.
    if (say.getBoundingClientRect().top > innerHeight * 0.75) window.MOTION.glide(say, { block: "start" });
    out.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => open(a.records[b.dataset.open].open)));
    const all = document.getElementById("ask-all");
    if (all) all.addEventListener("click", () => {
      out.querySelectorAll(".ask-rec[hidden]").forEach((li) => { li.hidden = false; });
      all.remove();
      document.getElementById(`ask-t${FIRST}`).focus(); // the first record just shown, so the keyboard keeps its place
    });
  }

  // ---------- Opening a record where it lives on the site ----------
  const when = async (find, then) => { for (let i = 0; i < 40; i += 1) { const x = find(); if (x) { then(x); return; } await sleep(100); } };
  function open(o) {
    if (o.how === "company") window.LENS_CTX.openCompany(o.id);
    else if (o.how === "node") { window.showTab("network", true); setTimeout(() => window.focusNetworkNode(o.id), 400); }
    else if (o.how === "event") { window.showTab("causality", true); when(() => window.czOpen, (go) => go(o.id)); }
    else if (o.how === "power") { window.showTab("value-chain", true); when(() => document.getElementById("vc-power"), (el) => el.scrollIntoView({ block: "start" })); }
    else if (o.how === "proposal") {
      window.filterFeedCompany(o.company);
      window.showTab("feed", true);
      when(() => document.querySelector(`#feed-table #${CSS.escape(`prop-${o.id}`)} td`), (td) => { td.click(); setTimeout(() => window.MOTION.glide(td, { block: "center" }), 400); });
    } else window.showTab(o.id, true);
  }

  let turn = 0;
  async function ask() {
    const q = box.value.trim(), mine = ++turn;
    if (!q) { out.innerHTML = ""; say.innerHTML = "<p>Type a question first.</p>"; box.focus(); return; }
    out.innerHTML = "";
    say.innerHTML = "<p>Looking through the data…</p>";
    try {
      const D = await data();
      if (mine === turn) draw(window.ASK.find(q, D)); // a newer question has replaced this one otherwise
    } catch (e) {
      console.error(e);
      if (mine === turn) say.innerHTML = "<p>The site’s data did not load, so this question was not answered. Check the connection and ask again.</p>";
    }
  }
  form.addEventListener("submit", (e) => { e.preventDefault(); if (matchMedia("(pointer: coarse)").matches) box.blur(); ask(); });
  box.addEventListener("focus", () => load().catch(() => {}), { once: true });
  form.querySelectorAll("[data-ask]").forEach((b) => b.addEventListener("click", () => { box.value = b.textContent; ask(); }));
})();
