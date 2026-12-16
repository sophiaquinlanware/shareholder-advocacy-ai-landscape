// Risks of AI (owner, 2026-11-28: "make the effect of ai page super up to date with all the recent and policy work so
// the user has an idea of all the ways ai can affect the world and group it into digestible areas so that when they
// make a proposal they can easily identify what in ai world they want fixed ... connect to the policy section ... give
// people a clear idea of ai safety"). data/ai_effects.json: areas, each with effects, their dated evidence, the rules
// that reach them (linked to AI governance) and the recurring asks that cover them. Click an effect for its record.
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const src = (u, label = "source") => (u ? ` <a href="${esc(u)}" rel="noopener" target="_blank" class="src">${esc(label)}<span class="visually-hidden"> (opens in a new tab)</span></a>` : "");
  const LEAD = new Set(["lead filer", "filed (named in proxy)"]);
  const median = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  const pct = (v) => (v == null ? "none" : `${Math.round(v)}%`);

  window.renderTopics = (data) => {
    const el = document.getElementById("tab-topics");
    if (!el || el.dataset.built) return;
    const A = data.asks || {}, G = data.graph && data.graph.nodes ? data.graph : { nodes: [], edges: [] };
    const cats = A.categories || [], asks = A.asks || [];
    if (!cats.length) return;
    el.dataset.built = "1";
    const nodes = new Map(G.nodes.map((n) => [n.id, n]));
    // Lead-filed from a critical stance on ESG: listed, but left out of the support figures (as in the planner).
    const critical = new Set();
    (G.edges || []).forEach((e) => {
      const a = nodes.get(e.source), b = nodes.get(e.target);
      if (a && b && b.type === "proposal" && LEAD.has(e.type) && /anti-ESG/i.test(a.org_type || "")) critical.add(b.id);
    });
    const props = G.nodes.filter((n) => n.type === "proposal" && n.ask_id);
    const byAsk = new Map();
    props.forEach((p) => { if (!byAsk.has(p.ask_id)) byAsk.set(p.ask_id, []); byAsk.get(p.ask_id).push(p); });
    const polls = new Map();
    ((data.public_opinion && data.public_opinion.polls) || []).forEach((p) => { if (!polls.has(p.ask_id)) polls.set(p.ask_id, []); polls.get(p.ask_id).push(p); });
    const outcome = new Map(((data.proposals && data.proposals.proposals) || []).map((p) => [p.id, p.outcome]));
    // Succeeded (owner, 2026-11-30: "proposals that were successful ... where it's working"): won a majority of votes
    // cast, or was withdrawn after the company agreed to act. Lead filers critical of ESG are left out.
    const won = (p) => !critical.has(p.id) && ((p.support_pct || 0) >= 50 || outcome.get(p.id) === "commitment");
    const voted = (list) => list.filter((p) => p.support_pct != null && !critical.has(p.id)).map((p) => p.support_pct);

    const czEvents = new Map(((data.causality && data.causality.events) || []).map((e) => [e.id, e]));
    const askName = new Map(asks.map((a) => [a.id, a.label]));
    const STATUS = { "in force": "in force", "adopted, not yet in force": "adopted, not yet in force", proposed: "proposed", voluntary: "voluntary", revoked: "revoked" };
    const D = (d) => (window.DATES && d ? window.DATES.long(String(d)) : esc(d || ""));
    const panel = (area, ef) => {
      const ev = (ef.evidence || []).map((x) => `<li><span class="ticker">${D(x.date)}</span> ${esc(x.text)} <span class="ticker">(${esc(x.source)})</span>${src(x.url)}</li>`).join("");
      // Name and status only, opening the event in AI governance, where its text, date and sources are (owner,
      // 2026-11-30: no repeated records). A rule with no event there keeps its text and source here.
      const pol = (ef.policy || []).map((x) => {
        const chip = `<span class="tp-st tp-st-${esc(String(x.status || "").split(",")[0].replace(/\s+/g, "-"))}">${esc(STATUS[x.status] || x.status || "")}</span>`;
        const ev = x.causality_id && czEvents.get(x.causality_id);
        if (!ev) return `<li>${chip} ${esc(x.text)} <span class="ticker">${D(x.date)}</span>${src(x.url)}</li>`;
        const colon = String(x.text || "").indexOf(":");
        const name = colon > 0 && colon < 90 ? x.text.slice(0, colon) : ev.title;
        return `<li>${chip} <a href="#causality" class="tp-czlink" data-cz="${esc(ev.id)}">${esc(name)}</a></li>`;
      }).join("");
      // Counts only; the filings themselves are in Advocacy proposals (owner, 2026-11-30: no repeated lists).
      const ak = (ef.ask_ids || []).map((id) => {
        const list = byAsk.get(id) || [], v = voted(list);
        return `<li>${esc(askName.get(id) || id)}: ${list.length} filed, ${list.filter(won).length} succeeded${v.length ? `; median support ${pct(median(v))}` : ""}</li>`;
      }).join("");
      const al = (ef.alignment_ask_ids || []).map((id) => `<li><a href="#asks" data-al="${esc(id)}">${esc(id.replace(/-/g, " "))}</a></li>`).join("");
      const first = String(ef.what || "").split(/(?<=\.)\s+(?=[A-Z])/)[0];
      return `<h4>${esc(ef.label)}</h4>
        <p>${esc(first)}</p>
        <h5 class="tp-done-h">What has been done</h5>
        <h6>Rules</h6>
        ${pol ? `<ul class="tp-list">${pol}</ul>` : `<p class="note">No rule found that reaches this yet.</p>`}
        <h6>Shareholder proposals</h6>
        ${ak ? `<ul class="tp-list">${ak}</ul><p class="tp-go"><a href="#tracker">Each filing and its result, in Proposals</a></p>` : `<p class="note">No recurring shareholder ask covers this yet in this dataset.</p>`}
        ${al ? `<h6>Safety asks for frontier labs</h6><ul class="tp-list">${al}</ul>` : ""}
        ${ef.company_levers ? `<p class="note">${esc(ef.company_levers)}</p>` : ""}
        ${ev ? `<details class="tp-ev"><summary>Evidence of this risk</summary><ul class="tp-list">${ev}</ul></details>` : ""}`;
    };
    // Two views (owner, 2026-11-30): Topics, one box per area of responsible AI with its effects as chips, for
    // learning the field (a chip opens that effect's record); then Gaps, the governance coverage view (coverage.js),
    // for seeing which areas are least governed.
    // Owner, 2026-12-09: every area gets the formal asks and known targets that the AI safety area already has,
    // with any number or date in bold, like 1.5 °C for climate (data/effect_asks.json).
    let ASKS = {};
    const KIND = { "law/regulation": "Law or rule", standard: "Standard", commitment: "Company commitment", "advocacy ask": "Advocacy ask" };
    const targets = (a) => {
      const g = ASKS[a.id];
      if (!g || !(g.items || []).length) return "";
      return `<details class="fold tp-targets"><summary>Asks and targets</summary>
        <ul class="tp-tlist">${g.items.map((i) => `<li><span class="tp-kind">${esc(KIND[i.kind] || i.kind)}</span> <strong>${esc(i.ask)}</strong>${i.target ? `<div class="tp-target">Target: ${esc(i.target)}</div>` : ""}
          <div class="ticker">${esc(i.by)}. <a href="${esc(i.source_url)}" rel="noopener" target="_blank">${esc(i.source_name)}</a>: “${esc(i.quote)}”${i.note ? ` ${esc(i.note)}` : ""}</div></li>`).join("")}</ul>
        ${g.thin ? `<p class="status-note">${esc(g.thin)}</p>` : ""}</details>`;
    };
    const areaCard = (a) => `<article class="card tp-card${a.id === "frontier-safety" ? " tp-safety" : ""}" id="area-${esc(a.id)}">
        <h3>${esc(a.label)}</h3>
        <p>${esc(a.about)}</p>
        <div class="tp-asks" role="group" aria-label="Risks in ${esc(a.label)}">${(a.effects || []).map((ef) => `<button type="button" class="chip tp-chip" data-area="${esc(a.id)}" data-ef="${esc(ef.id)}" aria-expanded="false">${esc(ef.label)}</button>`).join("")}</div>
        <div class="tp-more" hidden></div>${targets(a)}
      </article>`;
    const draw = (E) => {
      const areas = (E && E.areas) || [];
      // The same folder tabs as AI value chain (owner, 2026-12-14: "make the styling consistent on the tab structure").
      el.innerHTML = `        <div class="subtabs" role="tablist" aria-label="Risks of AI views"><button type="button" role="tab" id="tp-tab-topics" aria-controls="tp-view-topics" data-view="topics" aria-selected="true">Risks by category</button><button type="button" role="tab" id="tp-tab-heat" aria-controls="tp-view-heat" data-view="heat" aria-selected="false" tabindex="-1">Governance gaps</button></div>
        <div class="tp-grid" id="tp-view-topics" role="tabpanel" aria-labelledby="tp-tab-topics">${areas.map(areaCard).join("")}</div>
        <div class="tp-heat" id="tp-view-heat" role="tabpanel" aria-labelledby="tp-tab-heat" hidden></div>`;
      const heatBox = el.querySelector(".tp-heat"), grid = el.querySelector(".tp-grid");
      // The safety asks for labs belong with the AI safety area (owner, 2026-11-30), so the fold moves into that box.
      const fold = document.getElementById("fold-asks"), safe = el.querySelector(".tp-safety");
      if (fold && safe) safe.appendChild(fold);
      // Two columns, each packed without gaps (owner, 2026-12-11: "more compact together neatly, reorganize"): of every
      // way to split the boxes, the one whose columns end closest together. Narrow screens keep the original order.
      // Only a change in the number of columns moves boxes, so opening one never shuffles the rest.
      const cards = [...grid.children];
      let nCols = 0;
      const pack = () => {
        // Three columns on a wide frame (user feedback, 2026-12-15: "three boxes across to match the wideness of the
        // other pages"), two on a laptop, one on a phone.
        const w = grid.clientWidth, want = w >= 1300 ? 3 : w >= 936 ? 2 : 1;
        if (!w || want === nCols) return;
        nCols = want;
        const cols = Array.from({ length: want }, () => Object.assign(document.createElement("div"), { className: "tp-col" }));
        cols[0].append(...cards);
        grid.replaceChildren(...cols);
        if (want === 1) return;
        // Of every way to deal the boxes into columns (the first box stays top left), the one whose tallest column is
        // shortest; ties go to the split whose columns end closest together. 7 boxes: at most 3^6 = 729 splits.
        const h = cards.map((c) => c.offsetHeight + 28);
        let best = null, bestKey = [Infinity, Infinity];
        const n = want ** (cards.length - 1);
        for (let code = 0; code < n; code++) {
          const sums = Array(want).fill(0), pick = [0];
          sums[0] = h[0];
          for (let i = 1, c = code; i < cards.length; i++, c = Math.floor(c / want)) { pick.push(c % want); sums[c % want] += h[i]; }
          const key = [Math.max(...sums), Math.max(...sums) - Math.min(...sums)];
          if (key[0] < bestKey[0] || (key[0] === bestKey[0] && key[1] < bestKey[1])) { bestKey = key; best = pick; }
        }
        cards.forEach((c, i) => cols[best[i]].append(c));
      };
      pack();
      new ResizeObserver(pack).observe(grid);
      el.querySelector(".subtabs").addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const tabs = [...el.querySelectorAll("[data-view]")], i = tabs.indexOf(document.activeElement);
        if (i < 0) return;
        e.preventDefault();
        const t = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
        t.focus(); t.click();
      });
      el.addEventListener("click", (e) => {
        const v = e.target.closest("[data-view]");
        if (v) {
          el.querySelectorAll("[data-view]").forEach((x) => { x.setAttribute("aria-selected", String(x === v)); x.tabIndex = x === v ? 0 : -1; });
          heatBox.hidden = v.dataset.view !== "heat";
          grid.hidden = v.dataset.view === "heat";
          if (!heatBox.hidden && !heatBox.dataset.built && window.COVERAGE) { heatBox.dataset.built = "1"; window.COVERAGE.draw(heatBox); }
          return;
        }
        const cz = e.target.closest("[data-cz]");
        if (cz) { e.preventDefault(); if (window.czOpen) window.czOpen(cz.dataset.cz); else location.hash = "#causality"; return; }
        const al = e.target.closest("[data-al]");
        if (al) {
          // Opens the folded safety asks below and brings that ask into view.
          e.preventDefault();
          if (grid.hidden) el.querySelector('[data-view="topics"]').click();
          const f = document.getElementById("fold-asks");
          if (f) { f.open = true; setTimeout(() => { const t = document.getElementById("ask-" + al.dataset.al); if (t && t.tagName === "DETAILS") t.open = true; window.MOTION.glide(t || f, { block: "start" }); }, 150); }
          return;
        }
        const b = e.target.closest(".tp-chip");
        if (!b) return;
        const art = b.closest(".tp-card"), box = art.querySelector(".tp-more");
        const open = b.getAttribute("aria-expanded") === "true";
        art.querySelectorAll(".tp-chip").forEach((x) => x.setAttribute("aria-expanded", "false"));
        if (open) { box.hidden = true; return; }
        const area = areas.find((x) => x.id === b.dataset.area), ef = area && (area.effects || []).find((x) => x.id === b.dataset.ef);
        if (!ef) return;
        b.setAttribute("aria-expanded", "true");
        box.innerHTML = panel(area, ef);
        box.hidden = false;
      });
    };
    // The effects file is fetched the first time this page is shown, not on every visit to the site. Until it has
    // drawn, the panel is marked busy and keeps its room (styles.css), so the folds below don't jump.
    el.innerHTML = `<p class="status-note" role="status">Loading…</p>`;
    el.setAttribute("aria-busy", "true");
    const done = () => el.removeAttribute("aria-busy");
    const load = () => {
      if (el.hidden || el.dataset.loading) return;
      el.dataset.loading = "1";
      seen.disconnect();
      Promise.all([fetch("data/ai_effects.json").then((r) => r.json()), fetch("data/effect_asks.json").then((r) => r.json()).catch(() => ({}))]).then(([E, K]) => { ASKS = (K && K.areas) || {}; draw(E); }).then(done, () => { el.innerHTML = `<p class="status-note">This view's data did not load.</p>`; done(); });
    };
    const seen = new MutationObserver(load);
    seen.observe(el, { attributes: true, attributeFilter: ["hidden"] });
    load();
  };
})();
