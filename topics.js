// Effects of AI (owner, 2026-11-28: "make the effect of ai page super up to date with all the recent and policy work so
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
        ${ak ? `<ul class="tp-list">${ak}</ul><p class="tp-go"><a href="#tracker">Each filing and its result, in Advocacy proposals</a></p>` : `<p class="note">No recurring shareholder ask covers this yet in this dataset.</p>`}
        ${al ? `<h6>Safety asks for frontier labs</h6><ul class="tp-list">${al}</ul>` : ""}
        ${ef.company_levers ? `<p class="note">${esc(ef.company_levers)}</p>` : ""}
        ${ev ? `<details class="tp-ev"><summary>Evidence of this effect (${(ef.evidence || []).length})</summary><ul class="tp-list">${ev}</ul></details>` : ""}`;
    };
    // Coverage table (owner, 2026-11-29: "you can also change the effects of ai slide"; layout proposal A): one row per
    // effect, grouped by area, with evidence, the rules that reach it, the investor asks and the lab safety asks that
    // cover it as marks on shared scales, so gaps line up down a column. A row opens its record underneath.
    const ACTIVE = ["in force", "adopted", "proposed", "voluntary"];
    const statusOf = (x) => { const t = String(x.status || "").toLowerCase(); return t.startsWith("in force") ? "in force" : t.startsWith("adopted") ? "adopted" : t.startsWith("proposed") ? "proposed" : t.startsWith("voluntary") ? "voluntary" : "other"; };
    const stats = (ef) => {
      const ev = ef.evidence || [];
      const years = ev.map((x) => String(x.date || "").slice(0, 4)).filter(Boolean).sort();
      const rules = { "in force": 0, adopted: 0, proposed: 0, voluntary: 0 };
      (ef.policy || []).forEach((x) => { const k = statusOf(x); if (k in rules) rules[k]++; });
      const filedList = (ef.ask_ids || []).flatMap((id) => byAsk.get(id) || []);
      const filed = filedList.length, succeeded = filedList.filter(won).length;
      return { ev: ev.length, latest: years[years.length - 1] || "", rules, nRules: ACTIVE.reduce((n, k) => n + rules[k], 0), asks: (ef.ask_ids || []).length, filed, succeeded, lab: (ef.alignment_ask_ids || []).length };
    };
    // Engagement heatmap (owner, 2026-11-29, revised 2026-11-30: "the evidence axis doesn't make sense" and "these
    // groupings are not clear"). Columns are only the ways people act on an effect: rules (binding or proposed),
    // voluntary codes, shareholder proposals and safety asks put to labs. Evidence is context, not engagement, so it
    // stays in each record. Rows fall into named groups by which of those channels reach them, in place of an unlabelled
    // clustering tree, and each cell prints its count.
    const HEAT_COLS = [
      { label: ["Binding", "rules"], short: "Binding", get: (st) => st.rules["in force"] + st.rules.adopted, unit: (n) => `${n} binding ${n === 1 ? "rule" : "rules"} (in force or adopted)` },
      { label: ["Proposed", "rules"], short: "Proposed", get: (st) => st.rules.proposed, unit: (n) => `${n} proposed ${n === 1 ? "rule" : "rules"}` },
      { label: ["Voluntary", "codes"], short: "Codes", get: (st) => st.rules.voluntary, unit: (n) => `${n} voluntary ${n === 1 ? "code" : "codes"}` },
      { label: ["Proposals", "filed"], short: "Filed", get: (st) => st.filed, unit: (n) => `${n} shareholder ${n === 1 ? "proposal" : "proposals"} filed` },
      { label: ["Proposals", "that succeeded"], short: "Won", get: (st) => st.succeeded, unit: (n) => `${n} ${n === 1 ? "proposal" : "proposals"} won a majority or a company commitment` },
    ];
    function drawHeat(box, all) {
      const raw = all.map((x) => HEAT_COLS.map((c) => c.get(x.st)));
      // One count scale for every column, so one rule never looks like 25 proposals: none, 1, 2, 3-4, 5-9, 10+.
      const bin = (v) => (v <= 0 ? 0 : v === 1 ? 1 : v === 2 ? 2 : v <= 4 ? 3 : v <= 9 ? 4 : 5);
      // Grouped by area, as in Topics; within an area, most acted on first (rules, then proposals).
      const areaIds = [...new Set(all.map((x) => x.a.id))];
      const groupOf = all.map((x) => areaIds.indexOf(x.a.id));
      const weight = (r) => [r[0] + r[1] + r[2] + r[3], r[0], r[3]];
      const cmp = (i, j) => { const x = weight(raw[i]), y = weight(raw[j]); for (let k = 0; k < x.length; k++) if (y[k] !== x[k]) return y[k] - x[k]; return all[i].ef.label.localeCompare(all[j].ef.label); };
      // An HTML table rather than SVG, so long effect names wrap on a phone and the five columns stay on screen.
      let body = "";
      areaIds.forEach((aid, gi) => {
        const g = { label: all.find((x) => x.a.id === aid).a.label };
        const ids = raw.map((_, i) => i).filter((i) => groupOf[i] === gi).sort(cmp);
        if (!ids.length) return;
        body += `<tr class="tp-heat-gh"><th colspan="${HEAT_COLS.length + 1}" scope="colgroup" class="tp-heat-group">${esc(g.label)}</th></tr>`;
        ids.forEach((i) => {
          const x = all[i];
          const cells = HEAT_COLS.map((c, j) => {
            const v = raw[i][j], b = bin(v);
            return `<td class="tp-hc tp-hc-${b}" title="${esc(v ? c.unit(v) : `No ${c.label.join(" ").toLowerCase()}`)}">${v || ""}</td>`;
          }).join("");
          body += `<tr class="tp-heat-row" data-heat-ef="${esc(x.ef.id)}" tabindex="0" aria-label="${esc(x.ef.label)}: ${esc(HEAT_COLS.map((c, j) => `${c.label.join(" ").toLowerCase()} ${raw[i][j]}`).join(", "))}"><th scope="row">${esc(x.ef.label)}</th>${cells}</tr>`;
        });
      });
      // Coverage by area (owner, 2026-11-30: "which sections have the most regulations and where they have the least";
      // a summed table was unclear and counted a rule or proposal once per effect it covers). Each bar is the share of
      // the area's effects that have at least one binding rule, a proposal filed, or a proposal that succeeded, so areas
      // of different sizes compare directly and nothing is counted twice.
      const MEASURES = [
        { label: "Have a binding rule", has: (r) => r[0] > 0 },
        { label: "Have had a shareholder proposal", has: (r) => r[3] > 0 },
        { label: "Have had a proposal succeed", has: (r) => r[4] > 0 },
      ];
      const covRow = (label, ids, cls = "") => `<tr class="tp-cov-row${cls}"><th scope="row">${esc(label)}</th>${MEASURES.map((m) => {
        const k = ids.filter((i) => m.has(raw[i])).length, f = ids.length ? k / ids.length : 0;
        return `<td><span class="tp-cov-bar" aria-hidden="true"><span style="width:${(100 * f).toFixed(1)}%"></span></span><span class="tp-cov-n">${k} of ${ids.length}</span></td>`;
      }).join("")}</tr>`;
      const areaRows = areaIds.map((aid) => ({ label: all.find((x) => x.a.id === aid).a.label, ids: all.map((_, i) => i).filter((i) => all[i].a.id === aid) }))
        .sort((x, y) => x.ids.filter((i) => raw[i][0] > 0).length / x.ids.length - y.ids.filter((i) => raw[i][0] > 0).length / y.ids.length);
      const totals = `<h4 class="tp-tot-title">Share of each area's effects that have been acted on</h4>
        <p class="note tp-cov-note">Least regulated area first. Each bar is the share of that area's effects with at least one of these.</p>
        <table class="tp-cov-table"><thead><tr><th scope="col"><span class="visually-hidden">Area</span></th>${MEASURES.map((m) => `<th scope="col">${esc(m.label)}</th>`).join("")}</tr></thead>
        <tbody>${areaRows.map((r) => covRow(r.label, r.ids)).join("")}${covRow("All areas", all.map((_, i) => i), " tp-cov-all")}</tbody></table>
        <h4 class="tp-tot-title">Each effect</h4>`;
      const heads = HEAT_COLS.map((c) => `<th scope="col"><span class="tp-hl-long">${esc(c.label[0])} ${esc(c.label[1])}</span><span class="tp-hl-short" aria-hidden="true">${esc(c.short)}</span></th>`).join("");
      const legend = `<p class="tp-heat-leg">Count, one scale for every column: ${[["none", 0], ["1", 1], ["2", 2], ["3–4", 3], ["5–9", 4], ["10 or more", 5]].map(([t, n]) => `<span class="tp-heat-li"><span class="tp-k tp-hc-${n}"></span>${t}</span>`).join("")}</p>`;
      box.innerHTML = `<h3 class="tp-heat-title">How each effect of AI is being acted on (${all.length} effects)</h3>
        <p class="status-note">Each row is an effect of AI and each column a way it is being acted on: rules, shareholder proposals and proposals that succeeded. Empty cells are where nothing has been done yet. Select a row for what has been done.</p>${totals}${legend}
        <table class="tp-heat-table"><colgroup><col>${HEAT_COLS.map(() => `<col class="tp-hcol">`).join("")}</colgroup><thead><tr><th scope="col"><span class="visually-hidden">Effect</span></th>${heads}</tr></thead><tbody>${body}</tbody></table>
        <p class="note">Rules and codes: the policy listed in each effect's record. Proposals filed: AI shareholder proposals under the recurring asks that cover the effect. Succeeded: won a majority of votes cast, or withdrawn after the company agreed to act; proposals lead-filed by filers critical of ESG are left out.</p>
        <div class="tp-heat-more" hidden></div>`;
      box.addEventListener("keydown", (e) => { const g = e.target.closest("[data-heat-ef]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); g.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
    }
    // Two views (owner, 2026-11-30): Topics, one box per area of responsible AI with its effects as chips, for
    // learning the field; then Gaps, the heatmap, for seeing where nobody is acting yet. A chip or a heatmap row opens
    // that effect's record.
    const areaCard = (a) => `<article class="card tp-card${a.id === "frontier-safety" ? " tp-safety" : ""}" id="area-${esc(a.id)}">
        <h3>${esc(a.label)}</h3>
        <p>${esc(a.about)}</p>
        <div class="tp-asks" role="group" aria-label="Effects in ${esc(a.label)}">${(a.effects || []).map((ef) => `<button type="button" class="chip tp-chip" data-area="${esc(a.id)}" data-ef="${esc(ef.id)}" aria-expanded="false">${esc(ef.label)}</button>`).join("")}</div>
        <div class="tp-more" hidden></div>
      </article>`;
    const draw = (E) => {
      const areas = (E && E.areas) || [];
      const all = areas.flatMap((a) => (a.effects || []).map((ef) => ({ a, ef, st: stats(ef) })));
      el.innerHTML = `<h2>Effects of AI</h2>
        <div class="net-controls tp-controls"><div class="seg" role="group" aria-label="View"><button type="button" data-view="topics" aria-pressed="true">Topics</button><button type="button" data-view="heat" aria-pressed="false">Gaps</button></div></div>
        <div class="tp-grid">${areas.map(areaCard).join("")}</div>
        <div class="tp-heat" hidden></div>`;
      const heatBox = el.querySelector(".tp-heat"), grid = el.querySelector(".tp-grid");
      // The safety asks for labs belong with the AI safety area (owner, 2026-11-30), so the fold moves into that box.
      const fold = document.getElementById("fold-asks"), safe = el.querySelector(".tp-safety");
      if (fold && safe) safe.appendChild(fold);
      el.addEventListener("click", (e) => {
        const v = e.target.closest("[data-view]");
        if (v) {
          el.querySelectorAll("[data-view]").forEach((x) => x.setAttribute("aria-pressed", String(x === v)));
          heatBox.hidden = v.dataset.view !== "heat";
          grid.hidden = v.dataset.view === "heat";
          if (!heatBox.hidden && !heatBox.dataset.built) { heatBox.dataset.built = "1"; drawHeat(heatBox, all); }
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
        const hr = e.target.closest("[data-heat-ef]");
        if (hr) {
          const x = all.find((y) => y.ef.id === hr.dataset.heatEf);
          const box = heatBox.querySelector(".tp-heat-more");
          heatBox.querySelectorAll("[data-heat-ef]").forEach((y) => y.classList.toggle("on", y === hr));
          box.innerHTML = `<div class="tp-more">${panel(x.a, x.ef)}</div>`;
          box.hidden = false;
          window.MOTION.glide(box, { block: "nearest" });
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
      fetch("data/ai_effects.json").then((r) => r.json()).then(draw).then(done, () => { el.innerHTML = `<p class="status-note">This view's data did not load.</p>`; done(); });
    };
    const seen = new MutationObserver(load);
    seen.observe(el, { attributes: true, attributeFilter: ["hidden"] });
    load();
  };
})();
