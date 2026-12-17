// Governance coverage by area (owner, 2026-11-30: "an interactive data visualization for institutional investors
// showing which areas of responsible AI are least governed"). Every number and colour is computed here from
// data/inventory.json (built by scripts/build_inventory.py from data/instruments.json and data/proposals.json);
// nothing is scored by hand. One view: the coverage heat map of risks, grouped by category.
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TYPES = [
    { id: "binding_law", label: "Binding law", short: "Binding" },
    { id: "soft_law", label: "Soft law", short: "Soft law" },
    { id: "voluntary_commitment", label: "Voluntary commitments", short: "Voluntary" },
    { id: "investor_action", label: "Investor action", short: "Investor" },
  ];
  // Two screens (owner, 2026-12-17: "make it clear who's doing what and what the outcome is"; "the first screen should
  // be the successful engagement"). Each column sits under the name of whoever acted: governments, companies, investors.
  //   worked: what came of it. Laws in force, split by whether a regulator can impose penalties, and investor wins,
  //           split by kind. Penalties are a power written in the law; the records do not say if one was ever imposed.
  //   all:    everything on record, whatever came of it.
  const VIEWS = {
    worked: { tab: "Successful engagement", title: "Successful engagement: what is in force and what investors won", cols: [
      { id: "law_pen", who: "Governments", label: "Law with penalties", note: "Binding law or rule in force. A regulator can impose fines or sanctions for breach." },
      { id: "law_other", who: "Governments", label: "Law, no penalties recorded", note: "Binding law or rule in force, with no regulator penalty in this site's records." },
      { id: "won_commit", who: "Investors", label: "Company agreed to act", note: "Shareholder proposals after which the company committed to act." },
      { id: "won_vote", who: "Investors", label: "Won a majority vote", note: "Shareholder proposals that more than half the votes supported. Such votes are usually advisory." },
    ] },
    all: { tab: "All engagement", title: "All engagement: everything on record, whatever came of it", cols: [
      { id: "binding_law", who: "Governments", label: "Binding law" },
      { id: "soft_law", who: "Governments", label: "Soft law" },
      { id: "voluntary_commitment", who: "Companies", label: "Own commitments" },
      { id: "investor_action", who: "Investors", label: "Proposals and statements" },
    ] },
  };
  const TYPE_NOTE = {
    binding_law: "Statutes, regulations, binding orders and rulings.",
    soft_law: "Non-binding government or intergovernmental texts: strategies, principles, guidance, codes.",
    voluntary_commitment: "A company's or lab's own published commitment or policy.",
    investor_action: "Shareholder proposals and investor statements.",
  };
  const TIERS = [
    null,
    { label: "No instruments", angle: "Governance vacuum: request new policies and disclosure" },
    { label: "Investor action only", angle: "Governance vacuum: request new policies and disclosure" },
    { label: "Voluntary commitments", angle: "Ask companies to report against existing commitments" },
    { label: "Soft law", angle: "Ask companies to adopt the framework formally" },
    { label: "Binding law, no penalties", angle: "Ask for compliance disclosure and board oversight" },
    { label: "Binding law with regulator penalties", angle: "Ask for compliance disclosure and board oversight" },
  ];
  // Where an area or effect stands, from two facts: is any binding law in force, and have investors acted.
  const STAND = [
    null,
    { cls: "gap", label: "Gap: no law, no investor action", short: "No law and no investor action" },
    { cls: "inv", label: "Investors acting, no binding law", short: "Investors acting, no binding law" },
    { cls: "law", label: "Law, no investor action", short: "Binding law, no investor action" },
    { cls: "both", label: "Law and investor action", short: "Binding law and investor action" },
  ];
  const ENF = { none: "No enforcement", self_reported: "Self-reported", third_party_audit: "Third-party audit", regulator_with_penalties: "Regulator with penalties" };
  const STATUS = { in_force: "In force", adopted_not_yet_in_force: "Adopted, not yet in force", proposed: "Proposed", withdrawn: "Withdrawn" };
  const JURIS = [["US", "US"], ["EU", "EU"], ["UK", "UK"], ["China", "China"], ["Global", "Global"], ["Any", "Any jurisdiction"]];
  const year = (d) => String(d || "").slice(0, 4);

  function draw(box) {
    const S = { juris: "US", status: "in_force", lever: false, area: null, by: "engagement", view: "worked" };
    // Investor actions that succeeded, by the proposal record (data/proposals.json): the company committed to act or
    // the proposal won a majority. Inventory ids for proposals are "proposal-" + the proposal id.
    const OUTCOME = new Map(((typeof DATA !== "undefined" && DATA.proposals && DATA.proposals.proposals) || []).map((p) => ["proposal-" + p.id, p.outcome]));
    // Engagement bands (user feedback, 2026-12-14: "look at it and quickly say: these areas aren't engaged, these are
    // engaged a lot but it's not successful, these are engaged and successful").
    // Successful engagement runs from most achieved to least; All engagement from least engaged to most.
    const BANDS = {
      worked: ["Law in force and an investor win", "Investor win, no law in force", "Law in force, no investor win", "No law and no investor win"],
      all: ["No investor action", "Investor action on record"],
    };
    let INV = null;
    box.innerHTML = `<p class="status-note" role="status">Loading…</p>`;
    fetch("data/inventory.json").then((r) => r.json()).then((d) => { INV = d; render(); }).catch(() => { box.innerHTML = `<p class="status-note">The governance inventory did not load.</p>`; });

    // Instruments that count under the current controls: the chosen jurisdiction (never summed across them, except
    // under "Any jurisdiction", where each instrument counts once) and status (in force, or also adopted and proposed).
    const included = (i) => (S.juris === "Any" || (i.jurisdictions || []).includes(S.juris))
      && (i.status === "in_force" || (S.view === "all" && S.status === "all" && (i.status === "adopted_not_yet_in_force" || i.status === "proposed")));
    function metrics() {
      // Rows are the risks (effects), grouped under the seven categories of Risks of AI (owner, 2026-12-14: no
      // separate view of the categories; show the grouping in the one heat map).
      const units = INV.areas.flatMap((ar, gi) => ar.effects.map((ef) => ({ id: ef.id, label: ef.label, about: ar.label, area: ar.label, group: gi, match: (t) => (t.effect_ids || []).includes(ef.id) })));
      return units.map((a) => {
        const list = INV.instruments.filter((i) => included(i) && (i.areas || []).some(a.match));
        const by = Object.fromEntries(TYPES.map((t) => [t.id, list.filter((i) => i.instrument_type === t.id)]));
        const later = (t) => (by[t] || []).filter((i) => i.status !== "in_force").length;
        const binding = by.binding_law;
        const tier = binding.some((i) => i.enforcement === "regulator_with_penalties") ? 6 : binding.length ? 5
          : by.soft_law.length ? 4 : by.voluntary_commitment.length ? 3 : by.investor_action.length ? 2 : 1;
        const govTier = binding.length ? (tier >= 5 ? tier : 5) : by.soft_law.length ? 4 : 1;
        const law = binding.length > 0, eng = by.investor_action.length > 0;
        const stand = !law && !eng ? 1 : !law ? 2 : !eng ? 3 : 4;
        by.law_pen = binding.filter((i) => i.enforcement === "regulator_with_penalties");
        by.law_other = binding.filter((i) => i.enforcement !== "regulator_with_penalties");
        by.won_commit = by.investor_action.filter((i) => OUTCOME.get(i.id) === "commitment");
        by.won_vote = by.investor_action.filter((i) => OUTCOME.get(i.id) === "majority");
        const won = by.won_commit.length + by.won_vote.length;
        const band = S.view === "all" ? (eng ? 1 : 0) : law && won ? 0 : won ? 1 : law ? 2 : 3;
        return {
          a, list, by, later, tier, stand, won, band,
          unconfirmed: tier === 5 && binding.some((i) => !i.enforcement),
          lever: govTier <= 4 && by.voluntary_commitment.length >= 2,
          gap: !binding.length,
          thin: list.length < 2,
        };
      // By engagement, the whole table runs one way, least engaged at the top to most at the bottom: band, then investor
      // actions, then all instruments on record, fewest first (user feedback, 2026-12-14: "have some level of consistency").
      }).sort((x, y) => (S.by === "engagement" && S.view === "worked" ? x.band - y.band || y.won - x.won || y.by.law_pen.length - x.by.law_pen.length || y.by.law_other.length - x.by.law_other.length || x.a.label.localeCompare(y.a.label) : S.by === "engagement" ? x.band - y.band || x.by.investor_action.length - y.by.investor_action.length || TYPES.reduce((n, t) => n + x.by[t.id].length, 0) - TYPES.reduce((n, t) => n + y.by[t.id].length, 0) || x.a.label.localeCompare(y.a.label) : 0) || x.a.group - y.a.group || x.stand - y.stand || x.tier - y.tier || y.by.investor_action.length - x.by.investor_action.length || x.a.label.localeCompare(y.a.label));
    }
    // One scale for the whole table, in four steps, so the same number is the same blue in every column (owner,
    // 2026-12-17: "no correlation of color and number is confusing"). Until then each column had its own scale, and a 1
    // was pale in one column and navy in the next.
    const STEPS = [{ from: 1, label: "1", d: 0.12 }, { from: 2, label: "2–4", d: 0.4 }, { from: 5, label: "5–9", d: 0.7 }, { from: 10, label: "10 or more", d: 1 }];
    const depth = (n) => STEPS.findLast((s) => n >= s.from).d;
    // Binding law whose penalties are not yet recorded reads "Binding law", not "no penalties".
    const tierBadge = (m) => `<span class="cv-tier cv-t${m.tier}">${m.unconfirmed ? `Binding law<span class="cv-tier-note">penalties not yet recorded</span>` : esc(TIERS[m.tier].label)}</span>`;
    const standBadge = (m) => `<span class="cv-stand cv-stand-${STAND[m.stand].cls}">${esc(STAND[m.stand].label)}</span>`;
    const tags = (m) => `${m.lever ? `<span class="cv-tag cv-tag-lever">Hold to commitments</span>` : ""}${m.thin ? `<span class="cv-tag">Thin evidence</span>` : ""}`;
    const instLine = (i, unit) => {
      const t = unit && (i.areas || []).find(unit.match);
      return `<li class="cv-inst${i.status !== "in_force" ? " cv-later" : ""}"><a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.name)}</a>
        <span class="ticker">${esc(i.issuer)}, ${esc(year(i.date))} · ${i.instrument_type === "investor_action" ? esc(i.notes || "") : `${esc(STATUS[i.status])} · ${esc(i.enforcement ? ENF[i.enforcement] : "Enforcement not recorded")}`}</span>
        ${t ? `<span class="cv-prov">${esc(t.provision)}${t.coverage_note ? `: ${esc(t.coverage_note)}` : ""}</span>` : ""}
        ${i.enforcement_quote ? `<span class="cv-quote">“${esc(i.enforcement_quote)}”${i.enforcement_source ? ` <a href="${esc(i.enforcement_source)}" target="_blank" rel="noopener" class="src">source</a>` : ""}</span>` : ""}
        ${i.applies_to ? `<span class="cv-applies">Applies to: ${esc(i.applies_to)}</span>` : ""}</li>`;
    };

    // A category heading row: the same shape mark and name as the category cards above.
    const groupRow = (label) => {
      const cls = typeof topicStyle === "function" ? topicStyle(label).cls : "tp-other";
      return `<tr class="cv-grp"><th scope="colgroup" colspan="5"><span class="topic-tag"><span class="dot ${cls}" aria-hidden="true"></span>${esc(label)}</span></th></tr>`;
    };
    // In the engagement grouping each risk keeps its category for screen readers.
    const catDot = (label) => `<span class="visually-hidden">${esc(label)}: </span>`;
    const bandRow = (b, n) => `<tr class="cv-grp cv-band cv-band-${S.view}-${b}"><th scope="colgroup" colspan="5"><span class="cv-band-name">${esc(BANDS[S.view][b])}</span> <span class="cv-band-n">${n} risk type${n === 1 ? "" : "s"}</span></th></tr>`;
    function render() {
      const M = metrics();
      const V = VIEWS[S.view], COLS = V.cols;
      const rows = M.filter((m) => S.view !== "all" || !S.lever || m.lever);
      const whos = [...new Set(COLS.map((c) => c.who))].map((w) => [w, COLS.filter((c) => c.who === w).length]);
      const jLabel = (JURIS.find((j) => j[0] === S.juris) || [])[1];
      const seg = (name, opts, cur) => `<div class="seg" role="group" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" data-cv-${esc(name.toLowerCase())}="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join("")}</div>`;
      // Gaps and engagement read at a glance (owner, 2026-12-09: "obviously visible where the gaps are and where there's
      // engagement"): a governance type with nothing in force is an orange "None" cell; investor action is a bar.
      // A compact heatmap (owner, 2026-12-10: "see it in one go", "each block one solid colour"): every cell is one
      // flat colour, grey where there is nothing, blue deeper with the count on one scale for every column.
      const cell = (m, t) => {
        const n = m.by[t.id].length, later = m.later(t.id);
        const label = `aria-label="${esc(m.a.label)}, ${esc(t.who)}, ${esc(t.label)}: ${n}${later ? `, ${later} not yet in force` : ""}"`;
        if (n === 0) return `<td class="cv-c cv-gap" data-cv-cell="${esc(m.a.id)}|${t.id}" tabindex="0" ${label}><span class="cv-n">0</span></td>`;
        const d = depth(n);
        return `<td class="cv-c cv-fill${d > 0.55 ? " cv-deep" : ""}" style="--d:${d.toFixed(2)}" data-cv-cell="${esc(m.a.id)}|${t.id}" tabindex="0" ${label}><span class="cv-n">${n}</span></td>`;
      };
      box.innerHTML = `<div class="seg cv-views" role="group" aria-label="Screen">${Object.entries(VIEWS).map(([k, v]) => `<button type="button" data-cv-view="${k}" aria-pressed="${k === S.view}">${esc(v.tab)}</button>`).join("")}</div>
        <h3 class="cv-title">${esc(V.title)}</h3>
        <p class="cv-sub">${S.view === "worked" ? `Laws in force, and shareholder proposals that won. The records show which laws allow penalties, not whether any has been imposed, and do not say whether investors helped bring about a law.${M.some((m) => m.by.won_vote.length) ? "" : " No majority vote for a proposal on these risks is on record."}` : "Laws and guidance from governments, commitments companies made themselves, and what investors have asked for."}</p>
        <div class="net-controls cv-controls">
          ${seg("Group", [["engagement", S.view === "worked" ? "By outcome" : "By engagement"], ["category", "By risk category"]], S.by)}
          ${seg("Jurisdiction", JURIS, S.juris)}
          ${S.view === "all" ? `${seg("Status", [["in_force", "In force only"], ["all", "Include adopted and proposed"]], S.status)}
          <label class="cv-check"><input type="checkbox" id="cv-lever"${S.lever ? " checked" : ""}> Only risks to hold to commitments</label>` : ""}
          <!-- Key at the right end of the controls row, same on every figure (user feedback, 2026-12-14). -->
          <div class="fig-tools fig-tools-row"><button type="button" class="chip vc-keychip" popovertarget="cv-keypop" aria-label="Key: how to read the heat map">Key</button></div>
        </div>
        <div id="cv-keypop" class="vc-keypop" popover aria-labelledby="cv-keyh"><div class="vc-keyhead"><h3 id="cv-keyh">Key</h3><button type="button" class="linklike" popovertarget="cv-keypop" popovertargetaction="hide">Close</button></div>
        <p class="cv-key cv-hkey"><span class="cv-key-i"><i class="cv-sw cv-sw-0" aria-hidden="true"></i>0</span>${STEPS.map((s) => `<span class="cv-key-i"><i class="cv-sw" style="--d:${s.d}" aria-hidden="true"></i>${s.label}</span>`).join("")}<span class="cv-key-i">Each cell is the number of records ${S.view === "all" && S.status === "all" ? "in force, adopted or proposed" : "in force"} ${S.juris === "Any" ? "in any jurisdiction" : S.juris === "Global" ? "globally" : ["US", "EU", "UK"].includes(jLabel) ? `in the ${esc(jLabel)}` : `in ${esc(jLabel)}`}; the same number is the same blue in every column. A count is how much is on record, not whether it worked.</span></p>
        ${COLS.map((t) => `<p class="cv-key"><strong>${esc(t.who)}, ${esc(t.label.toLowerCase())}:</strong> ${esc(t.note || TYPE_NOTE[t.id])}</p>`).join("")}</div>
        <div class="cv-wrap"><div class="table-wrap"><table class="cv-table cv-heat">
          <thead><tr><th scope="col" rowspan="2" class="cv-rt">Risk type</th>${whos.map(([w, n]) => `<th scope="colgroup" colspan="${n}" class="cv-who${n === 1 ? " cv-who1" : ""}">${esc(w)}</th>`).join("")}</tr>
          <tr>${COLS.map((t, k) => `<th scope="col" class="cv-h${k && COLS[k - 1].who !== t.who ? " cv-h-new" : ""}"><span title="${esc(t.note || TYPE_NOTE[t.id])}">${esc(t.label)}</span></th>`).join("")}</tr></thead>
          <tbody>${rows.map((m, k) => `${S.by === "engagement" ? (k === 0 || rows[k - 1].band !== m.band ? bandRow(m.band, rows.filter((x) => x.band === m.band).length) : "") : k === 0 || rows[k - 1].a.group !== m.a.group ? groupRow(m.a.area) : ""}<tr class="cv-row${S.area === m.a.id ? " on" : ""}" data-cv-area="${esc(m.a.id)}"><th scope="row"><button type="button" class="cv-area" data-cv-area="${esc(m.a.id)}">${S.by === "engagement" ? catDot(m.a.area) : ""}${esc(m.a.label)}</button><span class="visually-hidden">. ${esc(STAND[m.stand].label)}</span></th>${COLS.map((t) => cell(m, t)).join("")}</tr>`).join("") || `<tr><td colspan="5" class="status-note">No risk matches.</td></tr>`}</tbody>
        </table></div><aside class="cv-panel" id="cv-panel"${S.area ? "" : " hidden"}></aside></div>
        <div class="cv-tip" id="cv-tip" hidden></div>
        ${method()}`;
      // Opened from Plan an engagement's Policy environment: show that effect's row and its panel.
      const want = window.COVERAGE.pending;
      if (want) {
        window.COVERAGE.pending = null;
        S.area = want;
        setTimeout(() => { const row = box.querySelector(`.cv-row[data-cv-area="${CSS.escape(want)}"]`); if (row) window.MOTION.glide(row, { block: "center" }); }, 120);
      }
      if (S.area) openPanel(S.area);
    }
    box.cvRender = render;

    function method() {
      const v = INV.validation || {};
      return `<details class="fold cv-method"><summary>Methodology and data</summary><div class="cv-method-body">
        <p class="ticker">Last updated ${esc(window.DATES ? window.DATES.long((INV.meta || {}).last_updated) : (INV.meta || {}).last_updated)} · version ${esc((INV.meta || {}).version)} · ${INV.instruments.length} instruments in the inventory.${INV.source_note ? ` ${esc(INV.source_note)}` : ""}</p>
        <p>Soft law and company commitments count as governance in the table but not as binding law. Risks are grouped by category; within each, they run least governed first, then by how many shareholder proposals investors have filed.</p>
        <h4>What counts as one instrument</h4>
        <p>One distinct legal instrument or published commitment, not each clause. Steps of one law (proposal, adoption, entry into force) are one instrument with its current status. An instrument is counted in an area only when a specific provision addresses it; the provision is listed with it. Every AI shareholder proposal is one investor action, counted in the areas its recurring ask covers; proposals lead-filed by filers critical of ESG are left out (${(v.left_out_critical_of_esg || []).length}).</p>
        <h4>Types</h4><ul>${TYPES.map((t) => `<li><strong>${esc(t.label)}:</strong> ${esc(TYPE_NOTE[t.id])}</li>`).join("")}</ul>
        <h4>Enforcement</h4><ul>${Object.entries(ENF).map(([k, l]) => `<li><strong>${esc(l)}</strong>${k === "regulator_with_penalties" ? ": a regulator can impose fines or sanctions for breach" : k === "third_party_audit" ? ": the instrument requires an outside audit or assessment" : k === "self_reported" ? ": the party reports on its own compliance" : ": no mechanism"}</li>`).join("")}</ul>
        <p>Each enforcement value is backed by a quote from the instrument, shown with it.</p>
        <h4>Strongest governance</h4><p>The highest type present in the area and jurisdiction: ${TIERS.slice(1).map((t, k) => `${k + 1}. ${esc(t.label)}`).join("; ")}. "Hold to commitments" marks an area where government action is soft law or less and at least two voluntary commitments exist, so companies have promised more than the law requires.</p>
        <h4>Known limits</h4><p>The inventory is not exhaustive. Counts reflect activity, not quality, so a deeper blue means more on record, not stronger governance. ${(v.enforcement_not_recorded || []).length ? `Enforcement is not yet recorded for ${(v.enforcement_not_recorded || []).length} instruments; binding law among them shows "penalties not recorded".` : ""} ${(v.thin_evidence_areas || []).length ? `Areas with fewer than two instruments: ${esc(v.thin_evidence_areas.join(", "))}.` : ""}</p>
        <h4>Download the data</h4><p><a href="data/inventory/instruments.csv" download>instruments.csv</a> · <a href="data/inventory/instrument_areas.csv" download>instrument_areas.csv</a> · <a href="data/inventory/areas.csv" download>areas.csv</a> · <a href="data/inventory/meta.json" download>meta.json</a></p>
      </div></details>`;
    }

    function openPanel(id) {
      const m = metrics().find((x) => x.a.id === id), p = box.querySelector("#cv-panel");
      if (!m || !p) return;
      p.hidden = false;
      p.innerHTML = `<button type="button" class="net-close" data-cv-close aria-label="Close the panel">Close ×</button>
        <h4>${esc(m.a.label)}</h4><p class="status-note">${esc(m.a.about)}</p>${standBadge(m)} ${tierBadge(m)} ${tags(m)}
        <p class="cv-angle">${esc(m.lever ? TIERS[3].angle : TIERS[m.tier].angle)}</p>
        ${TYPES.map((t) => `<h5>${esc(t.label)} (${m.by[t.id].length})</h5>${m.by[t.id].length ? `<ul class="cv-list">${m.by[t.id].slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map((i) => instLine(i, m.a)).join("")}</ul>` : `<p class="note">None ${S.juris === "Any" ? "anywhere" : `in ${esc((JURIS.find((j) => j[0] === S.juris) || [])[1])}`} in this inventory.</p>`}`).join("")}`;
      box.querySelectorAll(".cv-row").forEach((r) => r.classList.toggle("on", r.dataset.cvArea === id));
    }

    // Hovering or focusing a cell lists its instruments, with links; the list stays while the pointer is over it.
    let hideT;
    let tipTd = null;
    function placeTip(tip, td) {
      // Worked out in screen pixels, then divided by the page zoom (wide screens scale the page; 2026-12-15).
      const z = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1, px = (v) => `${v / z}px`;
      const r = td.getBoundingClientRect(), w = Math.min(340 * z, innerWidth - 32), h = tip.offsetHeight * z;
      const right = r.right + 8 + w <= innerWidth - 8, left = r.left - 8 - w >= 8;
      if (right || left) {
        tip.style.left = px(right ? r.right + 8 : r.left - 8 - w);
        tip.style.top = px(Math.max(8, Math.min(r.top - 4, innerHeight - h - 8)));
      } else {
        // Narrow screens: just under the cell, or just above it near the bottom, never over it.
        // A tall list is capped to the larger gap and scrolls, so it never covers its own cell.
        const below = innerHeight - 8 - (r.bottom + 6), above = r.top - 6 - 8, room = Math.max(below, above);
        tip.style.maxHeight = h > room ? px(Math.max(80, room)) : "";
        tip.style.overflowY = h > room ? "auto" : "";
        const hh = Math.min(h, Math.max(80, room));
        tip.style.left = px(Math.max(8, Math.min(r.left, innerWidth - w - 8)));
        tip.style.top = px(below >= hh ? r.bottom + 6 : Math.max(8, r.top - 6 - hh));
      }
    }
    function showTip(td) {
      const [area, type] = td.dataset.cvCell.split("|");
      const m = metrics().find((x) => x.a.id === area), tip = box.querySelector("#cv-tip");
      const list = m.by[type], inv = type === "investor_action" || type.startsWith("won_"), col = VIEWS[S.view].cols.find((t) => t.id === type);
      clearTimeout(hideT);
      // What sits behind the number (user feedback, 2026-12-11): a high count can be many separate attempts, so the
      // tip says how spread out they are: how many companies or issuers, and over which years.
      const yrs = list.map((i) => Number(year(i.date))).filter(Boolean);
      const who = new Set(list.map((i) => (inv ? i.applies_to : i.issuer)).filter(Boolean)).size;
      const spread = list.length > 1 ? `<p class="ticker">${list.length} ${inv ? `at ${who} ${who === 1 ? "company" : "companies"}` : `from ${who} ${who === 1 ? "issuer" : "issuers"}`}${yrs.length ? `, ${Math.min(...yrs) === Math.max(...yrs) ? Math.min(...yrs) : `${Math.min(...yrs)}–${Math.max(...yrs)}`}` : ""}.</p>` : "";
      tip.innerHTML = `<strong>${esc(m.a.label)}: ${esc(col.who)}, ${esc(col.label.toLowerCase())}</strong>${spread}${list.length ? `<ul>${list.slice(0, 8).map((i) => `<li><a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.name)}</a> <span class="ticker">${esc(i.issuer)}, ${esc(year(i.date))}${!inv ? `, ${esc(i.enforcement ? ENF[i.enforcement] : "enforcement not recorded")}` : ""}</span></li>`).join("")}</ul>${list.length > 8 ? `<p class="ticker">and ${list.length - 8} more; select the row for all</p>` : ""}` : `<p class="ticker">None.</p>`}`;
      tip.hidden = false;
      // Right beside the cell (owner, 2026-12-12: the list sat far from the pointer); flips left at the window's edge.
      tipTd = td;
      placeTip(tip, td);
    }
    const hideTip = () => { hideT = setTimeout(() => { const t = box.querySelector("#cv-tip"); if (t) t.hidden = true; }, 180); };
    box.addEventListener("mouseover", (e) => { const td = e.target.closest("[data-cv-cell]"); if (td) showTip(td); else if (e.target.closest("#cv-tip")) clearTimeout(hideT); });
    box.addEventListener("mouseout", (e) => { if (e.target.closest("[data-cv-cell], #cv-tip")) hideTip(); });
    // The list follows its cell when the page scrolls.
    addEventListener("scroll", () => { const t = box.querySelector("#cv-tip"); if (t && !t.hidden && tipTd && tipTd.isConnected) placeTip(t, tipTd); }, { passive: true });
    box.addEventListener("focusin", (e) => { const td = e.target.closest("[data-cv-cell]"); if (td) showTip(td); });
    box.addEventListener("focusout", (e) => { if (e.target.closest("[data-cv-cell]")) hideTip(); });
    box.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { const t = box.querySelector("#cv-tip"); if (t) t.hidden = true; }
      const td = e.target.closest("[data-cv-cell]");
      if (td && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); S.area = td.dataset.cvCell.split("|")[0]; openPanel(S.area); }
    });
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button, input");
      if (b && b.dataset.cvView) { S.view = b.dataset.cvView; render(); box.querySelector(`[data-cv-view="${S.view}"]`).focus({ preventScroll: true }); return; }
      if (b && b.dataset.cvJurisdiction) { S.juris = b.dataset.cvJurisdiction; render(); return; }
      if (b && b.dataset.cvStatus) { S.status = b.dataset.cvStatus; render(); return; }
      if (b && b.dataset.cvGroup) { S.by = b.dataset.cvGroup; render(); return; }
      if (b && b.id === "cv-lever") { S.lever = b.checked; render(); return; }
      if (e.target.closest("[data-cv-close]")) { S.area = null; box.querySelector("#cv-panel").hidden = true; box.querySelectorAll(".cv-row.on").forEach((r) => r.classList.remove("on")); return; }
      if (e.target.closest("a")) return;
      const row = e.target.closest("[data-cv-area]");
      if (row) {
        S.area = row.dataset.cvArea;
        openPanel(S.area);
        const p = box.querySelector("#cv-panel");
        if (p && window.matchMedia("(max-width: 1099px)").matches) window.MOTION.glide(p, { block: "start" });
      }
    });
  }
  // Where one effect stands under the heatmap's default view (US, in force): the same rule as its rows, for other
  // views that quote it (Plan an engagement › Policy environment).
  function standOf(inv, effectId, juris = "US") {
    const list = (inv.instruments || []).filter((i) => (i.jurisdictions || []).includes(juris) && i.status === "in_force"
      && (i.areas || []).some((t) => (t.effect_ids || []).includes(effectId)));
    const n = (t) => list.filter((i) => i.instrument_type === t).length;
    const counts = Object.fromEntries(TYPES.map((t) => [t.id, n(t.id)]));
    const law = counts.binding_law > 0, eng = counts.investor_action > 0;
    const stand = !law && !eng ? 1 : !law ? 2 : !eng ? 3 : 4;
    return { stand, cls: STAND[stand].cls, label: STAND[stand].label, counts };
  }
  window.COVERAGE = { draw, standOf, types: TYPES, pending: null };
})();
