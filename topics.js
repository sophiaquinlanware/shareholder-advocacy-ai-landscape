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
    const voted = (list) => list.filter((p) => p.support_pct != null && !critical.has(p.id)).map((p) => p.support_pct);

    const more = (askId) => {
      const a = asks.find((x) => x.id === askId) || {};
      const list = (byAsk.get(askId) || []).slice().sort((x, y) => String(y.meeting_date || y.year).localeCompare(String(x.meeting_date || x.year)));
      const v = voted(list);
      const rows = list.map((p) => `<li>${esc(p.label)}: ${p.support_pct != null ? `${esc(p.support_pct)}%` : esc(p.status)}${critical.has(p.id) ? " <span class=\"note\">(filed by a filer critical of ESG; left out of the figures)</span>" : ""}${src(p.results_url || p.source_url)}</li>`).join("");
      const pl = (polls.get(askId) || []).map((p) => `<li>${esc(p.result)} (${esc(p.pollster)}, ${esc(p.population)}, n = ${esc(p.n)}, ${esc(p.fielded)})${src(p.url)}</li>`).join("");
      return `<h4>${esc(a.label)}</h4>
        <p class="tp-stats">${list.length} filed · best support ${pct(v.length ? Math.max(...v) : null)} · median ${pct(median(v))}</p>
        ${rows ? `<ul class="tp-list">${rows}</ul>` : `<p class="note">No filings recorded for this ask yet.</p>`}
        ${pl ? `<h5>Public opinion</h5><ul class="tp-list">${pl}</ul>` : ""}
        <p><a href="#tracker">See this ask at every company</a></p>`;
    };

    const askName = new Map(asks.map((a) => [a.id, a.label]));
    const STATUS = { "in force": "in force", "adopted, not yet in force": "adopted, not yet in force", proposed: "proposed", voluntary: "voluntary", revoked: "revoked" };
    const D = (d) => (window.DATES && d ? window.DATES.long(String(d)) : esc(d || ""));
    const panel = (area, ef) => {
      const ev = (ef.evidence || []).map((x) => `<li><span class="ticker">${D(x.date)}</span> ${esc(x.text)} <span class="ticker">(${esc(x.source)})</span>${src(x.url)}</li>`).join("");
      const pol = (ef.policy || []).map((x) => `<li><span class="tp-st tp-st-${esc(String(x.status || "").split(",")[0].replace(/\s+/g, "-"))}">${esc(STATUS[x.status] || x.status || "")}</span> ${esc(x.text)} <span class="ticker">${D(x.date)}</span>${src(x.url)}${x.causality_id ? ` <a href="#causality" class="tp-gov">in AI governance</a>` : ""}</li>`).join("");
      const ak = (ef.ask_ids || []).map((id) => `<details class="tp-askrec"><summary>${esc(askName.get(id) || id)} <span class="tp-n">${(byAsk.get(id) || []).length} filed</span></summary>${more(id)}</details>`).join("");
      const al = (ef.alignment_ask_ids || []).map((id) => `<li><a href="#asks" data-al="${esc(id)}">${esc(id.replace(/-/g, " "))}</a></li>`).join("");
      return `<h4>${esc(ef.label)}</h4>
        <p>${esc(ef.what)}</p>
        ${ev ? `<h5>Evidence</h5><ul class="tp-list">${ev}</ul>` : ""}
        ${pol ? `<h5>Rules that reach it</h5><ul class="tp-list">${pol}</ul>` : `<p class="note">No rule found that reaches this yet.</p>`}
        <h5>Investor asks that cover it</h5>
        ${ak || `<p class="note">No recurring shareholder ask covers this yet in this dataset.</p>`}
        ${al ? `<p class="tp-al">AI safety asks for frontier labs that cover it:</p><ul class="tp-list">${al}</ul>` : ""}
        ${ef.company_levers ? `<p class="note">${esc(ef.company_levers)}</p>` : ""}`;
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
      const filed = (ef.ask_ids || []).reduce((n, id) => n + (byAsk.get(id) || []).length, 0);
      return { ev: ev.length, latest: years[years.length - 1] || "", rules, nRules: ACTIVE.reduce((n, k) => n + rules[k], 0), asks: (ef.ask_ids || []).length, filed, lab: (ef.alignment_ask_ids || []).length };
    };
    const none = `<span class="tp-none">none</span>`;
    const row = (area, ef, flat, max) => {
      const st = stats(ef);
      // One square per rule, by status: a count, not a share of some maximum (owner, 2026-11-29: "why is it out of three").
      const seg = ACTIVE.flatMap((k) => Array.from({ length: st.rules[k] }, () => `<span class="tp-unit tp-seg-${k.replace(" ", "-")}" title="${k}"></span>`)).join("");
      return `<tr class="tp-row" data-area="${esc(area.id)}" data-ef="${esc(ef.id)}">
        <th scope="row" class="tp-eff"><button type="button" class="tp-ef" data-area="${esc(area.id)}" data-ef="${esc(ef.id)}" aria-expanded="false">${esc(ef.label)}</button>${flat ? `<span class="ticker tp-area-of">${esc(area.label)}</span>` : ""}</th>
        <td data-col="Evidence">${st.ev ? `${st.ev} ${st.ev === 1 ? "source" : "sources"}<span class="ticker tp-sub">latest ${esc(st.latest)}</span>` : none}</td>
        <td data-col="Rules that reach it">${st.nRules ? `<span class="tp-units" aria-hidden="true">${seg}</span>${st.nRules} ${st.nRules === 1 ? "rule" : "rules"}` : none}</td>
        <td data-col="Shareholder proposals filed">${st.asks ? `${st.filed ? `<span class="tp-bar" aria-hidden="true"><span class="tp-seg tp-seg-filed" style="width:${(st.filed / max.filed) * 100}%"></span></span>` : ""}${st.filed} ${st.filed === 1 ? "proposal" : "proposals"}<span class="ticker tp-sub">asking for ${esc((ef.ask_ids || []).map((id) => (asks.find((a) => a.id === id) || {}).short_label || askName.get(id) || id).join("; ").toLowerCase())}</span>` : none}</td>
        <td data-col="Safety asks for labs">${st.lab ? `${st.lab} ${st.lab === 1 ? "ask" : "asks"}<span class="ticker tp-sub">${esc((ef.alignment_ask_ids || []).map((id) => id.replace(/-/g, " ")).join("; "))}</span>` : none}</td>
      </tr>`;
    };
    // Clustered heatmap (owner, 2026-11-29: "those heat maps where it's all connected ... a clear way to see what is
    // being engaged with and what is not"): one row per effect, one column per kind of engagement, shaded from none
    // (white) to the most in that column (dark blue). Rows are ordered by average-linkage clustering of their profiles,
    // with the tree drawn at the left, so effects covered the same way sit together.
    const HEAT_COLS = [
      { key: "ev", label: "Evidence", get: (st) => st.ev, unit: (n) => `${n} ${n === 1 ? "source" : "sources"}` },
      { key: "force", label: "Rules in force", get: (st) => st.rules["in force"], unit: (n) => `${n} in force` },
      { key: "adopted", label: "Rules adopted", get: (st) => st.rules.adopted, unit: (n) => `${n} adopted` },
      { key: "proposed", label: "Rules proposed", get: (st) => st.rules.proposed, unit: (n) => `${n} proposed` },
      { key: "voluntary", label: "Voluntary codes", get: (st) => st.rules.voluntary, unit: (n) => `${n} voluntary` },
      { key: "filed", label: "Shareholder proposals", get: (st) => st.filed, unit: (n) => `${n} ${n === 1 ? "proposal" : "proposals"}` },
      { key: "lab", label: "Safety asks for labs", get: (st) => st.lab, unit: (n) => `${n} ${n === 1 ? "ask" : "asks"}` },
    ];
    function cluster(vecs) {
      // Average linkage on Euclidean distance; returns the leaf order and the merge tree for drawing.
      const d = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
      let nodes = vecs.map((v, i) => ({ leaves: [i], h: 0, id: i }));
      const dist = (A, B) => { let t = 0; A.leaves.forEach((i) => B.leaves.forEach((j) => { t += d(vecs[i], vecs[j]); })); return t / (A.leaves.length * B.leaves.length); };
      while (nodes.length > 1) {
        let best = null;
        for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const x = dist(nodes[i], nodes[j]); if (!best || x < best.x) best = { i, j, x }; }
        const A = nodes[best.i], B = nodes[best.j];
        const m = { leaves: [...A.leaves, ...B.leaves], h: best.x, kids: [A, B] };
        nodes = nodes.filter((_, k) => k !== best.i && k !== best.j).concat(m);
      }
      return nodes[0];
    }
    function drawHeat(box, all) {
      const raw = all.map((x) => HEAT_COLS.map((c) => c.get(x.st)));
      // One count scale for every column, so one rule never looks like 25 proposals: none, 1, 2, 3-4, 5-9, 10+.
      const bin = (v) => (v <= 0 ? 0 : v === 1 ? 1 : v === 2 ? 2 : v <= 4 ? 3 : v <= 9 ? 4 : 5);
      const norm = raw.map((r) => r.map((v) => bin(v) / 5));
      const root = cluster(norm);
      const order = root.leaves;
      const cell = 30, rowH = 20, treeW = 90, labelW = 330, top = 120, W = treeW + labelW + HEAT_COLS.length * cell + 110, H = top + order.length * rowH + 10;
      const yOf = new Map(order.map((i, k) => [i, top + k * rowH + rowH / 2]));
      const maxH = root.h || 1;
      const xOfH = (h) => treeW - 6 - (h / maxH) * (treeW - 12);
      let tree = "";
      const walk = (n) => {
        if (!n.kids) return { y: yOf.get(n.leaves[0]), x: treeW - 6 };
        const a = walk(n.kids[0]), b = walk(n.kids[1]), x = xOfH(n.h);
        tree += `<path d="M${a.x},${a.y}H${x}V${b.y}H${b.x}" fill="none" stroke="var(--control-edge)" stroke-width="1"/>`;
        return { y: (a.y + b.y) / 2, x };
      };
      walk(root);
      const shade = (t) => (t <= 0 ? "var(--surface)" : `var(--heat-${Math.round(t * 5)})`);
      const heads = HEAT_COLS.map((c, j) => `<text transform="translate(${treeW + labelW + j * cell + cell / 2},${top - 8}) rotate(-50)" font-size="12" fill="var(--ink-soft)">${esc(c.label)}</text>`).join("");
      const rows = order.map((i, k) => {
        const x = all[i], y = top + k * rowH;
        const cells = HEAT_COLS.map((c, j) => { const v = raw[i][j]; return `<rect x="${treeW + labelW + j * cell + 1}" y="${y + 1}" width="${cell - 2}" height="${rowH - 2}" rx="2" fill="${shade(norm[i][j])}" stroke="${v ? "none" : "var(--line)"}"><title>${esc(x.ef.label)}: ${esc(v ? c.unit(v) : "none")}</title></rect>`; }).join("");
        return `<g class="tp-heat-row" data-heat-ef="${esc(x.ef.id)}" tabindex="0" role="button" aria-label="${esc(x.ef.label)}: ${esc(HEAT_COLS.map((c, j) => `${c.label} ${raw[i][j]}`).join(", "))}">
          <rect class="tp-heat-hit" x="${treeW}" y="${y}" width="${labelW + HEAT_COLS.length * cell}" height="${rowH}" fill="transparent"/>
          <text x="${treeW + 6}" y="${y + rowH / 2 + 4}" font-size="13" fill="var(--ink)">${esc(x.ef.label.length > 44 ? x.ef.label.slice(0, 43) + "…" : x.ef.label)}</text>${cells}</g>`;
      }).join("");
      const legend = `<span class="tp-heat-leg">Count: <span class="tp-k" style="background:var(--surface);box-shadow:inset 0 0 0 1px var(--line)"></span>none ${["1", "2", "3–4", "5–9", "10 or more"].map((t, n) => `<span class="tp-k" style="background:var(--heat-${n + 1})"></span>${t}`).join(" ")}</span>`;
      box.innerHTML = `<p class="status-note">Each row is an effect; each column a kind of engagement, shaded by count on one scale for every column. The tree groups effects that are engaged the same way, so the pale block is what nobody is working on yet. Select a row for its record.</p>${legend}
        <div class="table-wrap"><svg class="tp-heat-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-label="Heatmap of engagement by effect">${tree}${heads}${rows}</svg></div>
        <div class="tp-heat-more" hidden></div>`;
      box.addEventListener("keydown", (e) => { const g = e.target.closest("[data-heat-ef]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); g.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
    }
    const draw = (E) => {
      const areas = (E && E.areas) || [];
      const all = areas.flatMap((a) => (a.effects || []).map((ef) => ({ a, ef, st: stats(ef) })));
      const max = { filed: Math.max(1, ...all.map((x) => x.st.filed)) };
      let order = "area", view = "table";
      // Most engaged first within each area (owner, 2026-11-29): shareholder proposals filed, then lab safety asks,
      // then rules.
      const engaged = (st) => [st.filed, st.lab, st.nRules, st.ev];
      const byEngaged = (a, b) => { const x = engaged(stats(a)), y = engaged(stats(b)); for (let i = 0; i < x.length; i++) if (y[i] !== x[i]) return y[i] - x[i]; return 0; };
      const body = () => order === "area"
        ? areas.map((a) => `<tr class="tp-area"><th colspan="5" scope="colgroup">${esc(a.label)}<span class="tp-about">${esc(a.about)}</span></th></tr>${(a.effects || []).slice().sort(byEngaged).map((ef) => row(a, ef, false, max)).join("")}`).join("")
        : all.slice().sort((x, y) => (x.st.asks + x.st.lab) - (y.st.asks + y.st.lab) || x.st.filed - y.st.filed || x.st.nRules - y.st.nRules).map((x) => row(x.a, x.ef, true, max)).join("");
      el.innerHTML = `<h2>Effects of AI</h2>
        <div class="net-controls tp-controls"><div class="seg" role="group" aria-label="View"><button type="button" data-view="table" aria-pressed="true">Table</button><button type="button" data-view="heat" aria-pressed="false">Heatmap</button></div><div class="seg tp-order" role="group" aria-label="Order"><button type="button" data-order="area" aria-pressed="true">By area</button><button type="button" data-order="gaps" aria-pressed="false">Fewest asks first</button></div>
          <span class="tp-key" aria-hidden="true">Rules: <span class="tp-k tp-seg-in-force"></span>in force <span class="tp-k tp-seg-adopted"></span>adopted <span class="tp-k tp-seg-proposed"></span>proposed <span class="tp-k tp-seg-voluntary"></span>voluntary</span></div>
        <div class="tp-heat" hidden></div>
        <div class="table-wrap tp-wrap"><table class="tp-table as-cards"><thead><tr><th scope="col">Effect</th><th scope="col">Evidence</th><th scope="col">Rules that reach it</th><th scope="col">Shareholder proposals filed</th><th scope="col">Safety asks for labs</th></tr></thead><tbody>${body()}</tbody></table></div>
        <p class="note">Evidence: dated sources in this site's record. Rules: laws, rules and voluntary codes found that reach the effect, one square each, by status. Shareholder proposals filed: AI proposals under the recurring shareholder asks that cover the effect, with those asks named; bars share one scale. Safety asks for labs: practices a shareholder could ask of a frontier lab, listed under AI safety asks below. Open a row for the sources.</p>`;
      const tbody = el.querySelector(".tp-table tbody");
      const heatBox = el.querySelector(".tp-heat"), tableBox = el.querySelector(".tp-wrap");
      el.addEventListener("click", (e) => {
        const v = e.target.closest("[data-view]");
        if (v) {
          view = v.dataset.view;
          el.querySelectorAll("[data-view]").forEach((x) => x.setAttribute("aria-pressed", String(x === v)));
          heatBox.hidden = view !== "heat";
          tableBox.hidden = view === "heat";
          el.querySelector(".tp-order").hidden = view === "heat";
          el.querySelector(".tp-key").hidden = view === "heat";
          if (view === "heat" && !heatBox.dataset.built) { heatBox.dataset.built = "1"; drawHeat(heatBox, all); }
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
        const o = e.target.closest("[data-order]");
        if (o) {
          order = o.dataset.order;
          el.querySelectorAll("[data-order]").forEach((x) => x.setAttribute("aria-pressed", String(x === o)));
          tbody.innerHTML = body();
          return;
        }
        const al = e.target.closest("[data-al]");
        if (al) {
          // Opens the folded safety asks below and brings that ask into view.
          e.preventDefault();
          const f = document.getElementById("fold-asks");
          if (f) { f.open = true; setTimeout(() => { const t = document.getElementById("ask-" + al.dataset.al); if (t && t.tagName === "DETAILS") t.open = true; window.MOTION.glide(t || f, { block: "start" }); }, 150); }
          return;
        }
        if (e.target.closest(".tp-detail")) return;
        const r = e.target.closest(".tp-row");
        if (!r) return;
        const b = r.querySelector(".tp-ef");
        const open = b.getAttribute("aria-expanded") === "true";
        tbody.querySelectorAll(".tp-detail").forEach((x) => x.remove());
        tbody.querySelectorAll(".tp-ef[aria-expanded='true']").forEach((x) => { x.setAttribute("aria-expanded", "false"); x.closest(".tp-row").classList.remove("on"); });
        if (open) return;
        const area = areas.find((x) => x.id === r.dataset.area), ef = area && (area.effects || []).find((x) => x.id === r.dataset.ef);
        if (!ef) return;
        b.setAttribute("aria-expanded", "true");
        r.classList.add("on");
        r.insertAdjacentHTML("afterend", `<tr class="tp-detail"><td colspan="5"><div class="tp-more">${panel(area, ef)}</div></td></tr>`);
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
