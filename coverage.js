// Governance coverage by area (owner, 2026-11-30: "an interactive data visualization for institutional investors
// showing which areas of responsible AI are least governed"). Every number and colour is computed here from
// data/inventory.json (built by scripts/build_inventory.py from data/instruments.json and data/proposals.json);
// nothing is scored by hand. Three views: the coverage heatmap, engagement priorities, and the timeline.
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TYPES = [
    { id: "binding_law", label: "Binding law", short: "Binding" },
    { id: "soft_law", label: "Soft law", short: "Soft law" },
    { id: "voluntary_commitment", label: "Voluntary commitments", short: "Voluntary" },
    { id: "investor_action", label: "Investor action", short: "Investor" },
  ];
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
    const S = { juris: "US", status: "in_force", lever: false, area: null, rows: "effects" };
    let INV = null;
    box.innerHTML = `<p class="status-note" role="status">Loading…</p>`;
    fetch("data/inventory.json").then((r) => r.json()).then((d) => { INV = d; render(); }).catch(() => { box.innerHTML = `<p class="status-note">The governance inventory did not load.</p>`; });

    // Instruments that count under the current controls: the chosen jurisdiction (never summed across them, except
    // under "Any jurisdiction", where each instrument counts once) and status (in force, or also adopted and proposed).
    const included = (i) => (S.juris === "Any" || (i.jurisdictions || []).includes(S.juris))
      && (i.status === "in_force" || (S.status === "all" && (i.status === "adopted_not_yet_in_force" || i.status === "proposed")));
    function metrics() {
      // Rows are the seven areas, or the effects inside them (owner, 2026-11-30: the gaps show at the level of effects).
      const units = S.rows === "effects"
        ? INV.areas.flatMap((ar) => ar.effects.map((ef) => ({ id: ef.id, label: ef.label, about: ar.label, area: ar.label, match: (t) => (t.effect_ids || []).includes(ef.id) })))
        : INV.areas.map((ar) => ({ id: ar.id, label: ar.label, about: ar.about, match: (t) => t.area === ar.id }));
      return units.map((a) => {
        const list = INV.instruments.filter((i) => included(i) && (i.areas || []).some(a.match));
        const by = Object.fromEntries(TYPES.map((t) => [t.id, list.filter((i) => i.instrument_type === t.id)]));
        const later = (t) => by[t].filter((i) => i.status !== "in_force").length;
        const binding = by.binding_law;
        const tier = binding.some((i) => i.enforcement === "regulator_with_penalties") ? 6 : binding.length ? 5
          : by.soft_law.length ? 4 : by.voluntary_commitment.length ? 3 : by.investor_action.length ? 2 : 1;
        const govTier = binding.length ? (tier >= 5 ? tier : 5) : by.soft_law.length ? 4 : 1;
        const law = binding.length > 0, eng = by.investor_action.length > 0;
        const stand = !law && !eng ? 1 : !law ? 2 : !eng ? 3 : 4;
        return {
          a, list, by, later, tier, stand,
          unconfirmed: tier === 5 && binding.some((i) => !i.enforcement),
          lever: govTier <= 4 && by.voluntary_commitment.length >= 2,
          gap: !binding.length,
          thin: list.length < 2,
        };
      }).sort((x, y) => x.stand - y.stand || x.tier - y.tier || y.by.investor_action.length - x.by.investor_action.length || x.a.label.localeCompare(y.a.label));
    }
    // Each column on its own scale (owner, 2026-12-09: "colour gradients ... from blue to orange with orange being gaps"):
    // a count is a blue gradient whose depth runs from pale at 1 to deep at the column's largest count; none is orange.
    const depth = (n, max) => (max <= 1 ? 1 : 0.15 + (0.85 * (n - 1)) / (max - 1));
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

    function render() {
      const M = metrics();
      const rows = M.filter((m) => !S.lever || m.lever);
      const max = Object.fromEntries(TYPES.map((t) => [t.id, Math.max(1, ...M.map((m) => m.by[t.id].length))]));
      const jLabel = (JURIS.find((j) => j[0] === S.juris) || [])[1];
      const seg = (name, opts, cur) => `<div class="seg" role="group" aria-label="${esc(name)}">${opts.map(([v, l]) => `<button type="button" data-cv-${esc(name.toLowerCase())}="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join("")}</div>`;
      // Gaps and engagement read at a glance (owner, 2026-12-09: "obviously visible where the gaps are and where there's
      // engagement"): a governance type with nothing in force is an orange "None" cell; investor action is a bar.
      // A compact heatmap (owner, 2026-12-10: "see it in one go", "each block one solid colour"): every cell is one
      // flat colour, orange where there is nothing, blue deeper with the count on each column's own scale.
      const cell = (m, t) => {
        const n = m.by[t.id].length, later = m.later(t.id);
        const label = `aria-label="${esc(m.a.label)}, ${esc(t.label)}: ${n}${later ? `, ${later} not yet in force` : ""}"`;
        if (n === 0) return `<td class="cv-c cv-gap" data-cv-cell="${esc(m.a.id)}|${t.id}" tabindex="0" ${label}><span class="cv-n">0</span></td>`;
        const d = depth(n, max[t.id]);
        return `<td class="cv-c cv-fill${d > 0.55 ? " cv-deep" : ""}" style="--d:${d.toFixed(2)}" data-cv-cell="${esc(m.a.id)}|${t.id}" tabindex="0" ${label}><span class="cv-n">${n}</span></td>`;
      };
      box.innerHTML = `<h3 class="cv-title">Where AI is governed, and where investors are engaged</h3>
        <p class="status-note">Each number counts the instruments ${S.status === "all" ? "in force, adopted or proposed" : "in force"} ${S.juris === "Any" ? "in any jurisdiction" : S.juris === "Global" ? "globally" : ["US", "EU", "UK"].includes(jLabel) ? `in the ${esc(jLabel)}` : `in ${esc(jLabel)}`}, least governed first. Select a row to see them. A count shows how much is on record, not whether it worked: many investor actions can mean many separate attempts, and 0 means nothing on record yet.</p>
        <div class="net-controls cv-controls">
          ${seg("Rows", [["areas", "Areas"], ["effects", "Risks"]], S.rows)}
          ${seg("Jurisdiction", JURIS, S.juris)}
          ${seg("Status", [["in_force", "In force only"], ["all", "Include adopted and proposed"]], S.status)}
          <label class="cv-check"><input type="checkbox" id="cv-lever"${S.lever ? " checked" : ""}> Only ${S.rows === "effects" ? "risks" : "areas"} to hold to commitments</label>
        </div>
        <div class="cv-summary" role="list">${[1, 2, 3, 4].map((k) => { const n = rows.filter((m) => m.stand === k).length; return `<div class="cv-sum cv-sum-${STAND[k].cls}" role="listitem"><span class="cv-sum-n">${n}</span><span class="cv-sum-l"><span class="cv-stand cv-stand-${STAND[k].cls} cv-dot" aria-hidden="true"></span>${esc(STAND[k].short)}</span></div>`; }).join("")}</div>
        <p class="cv-key cv-hkey"><span class="cv-key-i">0</span><span class="cv-ramp" aria-hidden="true"></span><span class="cv-key-i">more, on each column's own scale</span></p>
        <div class="cv-wrap"><div class="table-wrap"><table class="cv-table cv-heat">
          <thead><tr><th scope="col">${S.rows === "effects" ? "Risk" : "Area"}</th><th scope="col" class="cv-tier-h"><span class="visually-hidden">Where it stands</span></th>${TYPES.map((t) => `<th scope="col"${t.id === "investor_action" ? ' class="cv-eng-h"' : ""}><span title="${esc(TYPE_NOTE[t.id])}">${esc(t.short)}</span></th>`).join("")}</tr></thead>
          <tbody>${rows.map((m) => `<tr class="cv-row${S.area === m.a.id ? " on" : ""}" data-cv-area="${esc(m.a.id)}"><th scope="row"><button type="button" class="cv-area" data-cv-area="${esc(m.a.id)}"${m.a.area ? ` title="${esc(m.a.area)}"` : ""}>${esc(m.a.label)}</button></th><td class="cv-standc"><span class="cv-stand cv-stand-${STAND[m.stand].cls} cv-dot" title="${esc(STAND[m.stand].label)}"></span><span class="visually-hidden">${esc(STAND[m.stand].label)}</span></td>${TYPES.map((t) => cell(m, t)).join("")}</tr>`).join("") || `<tr><td colspan="6" class="status-note">No ${S.rows === "effects" ? "effect" : "area"} matches.</td></tr>`}</tbody>
        </table></div><aside class="cv-panel" id="cv-panel"${S.area ? "" : " hidden"}></aside></div>
        <div class="cv-tip" id="cv-tip" hidden></div>
        ${(() => {
          // Only risks with something on record, most first, on one shared scale (owner, 2026-12-12: "it isn't clear
          // what this shows, make this more useful"): rows of empty charts said nothing, and own scales hid size.
          const any = rows.filter((m) => m.list.length).sort((x, y) => y.list.length - x.list.length || x.a.label.localeCompare(y.a.label));
          const none = rows.filter((m) => !m.list.length);
          const top = Math.max(1, ...any.map((m) => m.list.length));
          const unit = S.rows === "effects" ? "risk" : "area";
          return `<section class="cv-sec"><h3 class="cv-title">How governance of each ${unit} has built up over time</h3>
          <p class="status-note">The running total of laws, soft law, company commitments and investor actions for each ${unit}, by the year each took effect or was announced, ${S.juris === "Any" ? "in any jurisdiction" : `in ${S.juris === "Global" ? "global instruments" : `the ${esc(jLabel)}`}`}. All charts share one scale, so a taller chart means more on record. The most governed come first.</p>
          <p class="cv-key">${TYPES.map((t) => `<span class="cv-key-i"><span class="cv-sw cv-ty-${t.id}"></span>${esc(t.label)}</span>`).join("")}</p>
          <div class="cv-multiples">${any.map((m) => spark(m, top)).join("")}</div>
          ${none.length ? `<p class="note cv-none">Nothing on record yet for ${none.length} ${plural2(none.length, unit)}: ${none.map((m) => esc(m.a.label)).join("; ")}.</p>` : ""}</section>`;
        })()}
        ${method()}`;
      // Opened from Plan an engagement's Policy environment: show that effect's row and its panel.
      const want = window.COVERAGE.pending;
      if (want) {
        if (S.rows !== "effects") { S.rows = "effects"; render(); return; }
        window.COVERAGE.pending = null;
        S.area = want;
        setTimeout(() => { const row = box.querySelector(`.cv-row[data-cv-area="${CSS.escape(want)}"]`); if (row) window.MOTION.glide(row, { block: "center" }); }, 120);
      }
      if (S.area) openPanel(S.area);
    }
    box.cvRender = render;

    // Small multiple: cumulative instruments by year, stacked by type, drawn as steps.
    const plural2 = (n, w) => (n === 1 ? w : `${w}s`);
    function spark(m, shared) {
      const y0 = 2016, y1 = new Date().getFullYear(), W = 240, H = 90, pad = 18;
      const years = []; for (let y = y0; y <= y1; y++) years.push(y);
      const cum = years.map((y) => TYPES.map((t) => m.by[t.id].filter((i) => Number(year(i.date)) <= y).length));
      const top = shared || Math.max(1, ...cum.map((c) => c.reduce((s, v) => s + v, 0)));
      const x = (k) => pad + ((W - pad - 4) * k) / (years.length - 1), yv = (v) => H - 14 - ((H - 24) * v) / top;
      const layers = TYPES.map((t, ti) => {
        const lo = cum.map((c) => c.slice(0, ti).reduce((s, v) => s + v, 0)), hi = cum.map((c, k) => lo[k] + c[ti]);
        const upper = years.map((_, k) => `${x(k)},${yv(hi[k])}`).join(" "), lower = years.map((_, k) => `${x(k)},${yv(lo[k])}`).reverse().join(" ");
        return `<polygon class="cv-ty-${t.id}" points="${upper} ${lower}"/>`;
      }).join("");
      return `<figure class="cv-mult"><figcaption>${esc(m.a.label)} <span class="ticker">${m.list.length}</span></figcaption>
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.a.label)}: ${m.list.length} instruments by ${y1}">${layers}
        <line x1="${pad}" x2="${W - 4}" y1="${H - 14}" y2="${H - 14}" class="cv-axis"/><text x="${pad}" y="${H - 2}" class="cv-tick">${y0}</text><text x="${W - 4}" y="${H - 2}" class="cv-tick" text-anchor="end">${y1}</text><text x="${pad - 4}" y="${yv(top) + 4}" class="cv-tick" text-anchor="end">${top}</text></svg></figure>`;
    }

    function method() {
      const v = INV.validation || {};
      return `<details class="fold cv-method"><summary>Methodology and data</summary><div class="cv-method-body">
        <p class="ticker">Last updated ${esc(window.DATES ? window.DATES.long((INV.meta || {}).last_updated) : (INV.meta || {}).last_updated)} · version ${esc((INV.meta || {}).version)} · ${INV.instruments.length} instruments in the inventory.${INV.source_note ? ` ${esc(INV.source_note)}` : ""}</p>
        <p>Soft law and company commitments count as governance in the table but not as binding law in the four summary counts. Rows run least governed first, then by how many shareholder proposals investors have filed.</p>
        <h4>What counts as one instrument</h4>
        <p>One distinct legal instrument or published commitment, not each clause. Steps of one law (proposal, adoption, entry into force) are one instrument with its current status. An instrument is counted in an area only when a specific provision addresses it; the provision is listed with it. Every AI shareholder proposal is one investor action, counted in the areas its recurring ask covers; proposals lead-filed by filers critical of ESG are left out (${(v.left_out_critical_of_esg || []).length}).</p>
        <h4>Types</h4><ul>${TYPES.map((t) => `<li><strong>${esc(t.label)}:</strong> ${esc(TYPE_NOTE[t.id])}</li>`).join("")}</ul>
        <h4>Enforcement</h4><ul>${Object.entries(ENF).map(([k, l]) => `<li><strong>${esc(l)}</strong>${k === "regulator_with_penalties" ? ": a regulator can impose fines or sanctions for breach" : k === "third_party_audit" ? ": the instrument requires an outside audit or assessment" : k === "self_reported" ? ": the party reports on its own compliance" : ": no mechanism"}</li>`).join("")}</ul>
        <p>Each enforcement value is backed by a quote from the instrument, shown with it.</p>
        <h4>Strongest governance</h4><p>The highest type present in the area and jurisdiction: ${TIERS.slice(1).map((t, k) => `${k + 1}. ${esc(t.label)}`).join("; ")}. "Hold to commitments" marks an area where government action is soft law or less and at least two voluntary commitments exist, so companies have promised more than the law requires.</p>
        <h4>Known limits</h4><p>The inventory is not exhaustive. Counts reflect activity, not quality, which is why colour is scaled within each column and the strongest-governance column leads. ${(v.enforcement_not_recorded || []).length ? `Enforcement is not yet recorded for ${(v.enforcement_not_recorded || []).length} instruments; binding law among them shows "penalties not recorded".` : ""} ${(v.thin_evidence_areas || []).length ? `Areas with fewer than two instruments: ${esc(v.thin_evidence_areas.join(", "))}.` : ""}</p>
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
      const r = td.getBoundingClientRect(), w = Math.min(340, innerWidth - 32), h = tip.offsetHeight;
      const right = r.right + 8 + w <= innerWidth - 8, left = r.left - 8 - w >= 8;
      if (right || left) {
        tip.style.left = `${right ? r.right + 8 : r.left - 8 - w}px`;
        tip.style.top = `${Math.max(8, Math.min(r.top - 4, innerHeight - h - 8))}px`;
      } else {
        // Narrow screens: just under the cell, or just above it near the bottom, never over it.
        tip.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
        tip.style.top = `${r.bottom + 6 + h <= innerHeight - 8 ? r.bottom + 6 : Math.max(8, r.top - 6 - h)}px`;
      }
    }
    function showTip(td) {
      const [area, type] = td.dataset.cvCell.split("|");
      const m = metrics().find((x) => x.a.id === area), tip = box.querySelector("#cv-tip");
      const list = m.by[type];
      clearTimeout(hideT);
      // What sits behind the number (user feedback, 2026-12-11): a high count can be many separate attempts, so the
      // tip says how spread out they are: how many companies or issuers, and over which years.
      const yrs = list.map((i) => Number(year(i.date))).filter(Boolean);
      const who = new Set(list.map((i) => (type === "investor_action" ? i.applies_to : i.issuer)).filter(Boolean)).size;
      const spread = list.length > 1 ? `<p class="ticker">${list.length} ${type === "investor_action" ? `at ${who} ${who === 1 ? "company" : "companies"}` : `from ${who} ${who === 1 ? "issuer" : "issuers"}`}${yrs.length ? `, ${Math.min(...yrs) === Math.max(...yrs) ? Math.min(...yrs) : `${Math.min(...yrs)}–${Math.max(...yrs)}`}` : ""}.</p>` : "";
      tip.innerHTML = `<strong>${esc(m.a.label)}: ${esc(TYPES.find((t) => t.id === type).label)}</strong>${spread}${list.length ? `<ul>${list.slice(0, 8).map((i) => `<li><a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.name)}</a> <span class="ticker">${esc(i.issuer)}, ${esc(year(i.date))}${type !== "investor_action" ? `, ${esc(i.enforcement ? ENF[i.enforcement] : "enforcement not recorded")}` : ""}</span></li>`).join("")}</ul>${list.length > 8 ? `<p class="ticker">and ${list.length - 8} more; select the row for all</p>` : ""}` : `<p class="ticker">None.</p>`}`;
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
      if (b && b.dataset.cvRows) { S.rows = b.dataset.cvRows; S.area = null; render(); return; }
      if (b && b.dataset.cvJurisdiction) { S.juris = b.dataset.cvJurisdiction; render(); return; }
      if (b && b.dataset.cvStatus) { S.status = b.dataset.cvStatus; render(); return; }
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
