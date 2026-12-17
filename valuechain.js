// Value chain tab: a layered flow of sourced ties between companies, by value-chain tier, and an engagement
// map (tier × engagement type). Reads data/value_chain.json (tiers, ties, per_tier, derived_note) and
// data/companies.json. Plan: docs/plans/2026-11-26-value-chain-ui.md.
//
// Owner (2026-11-25): "One visual is a map of engagement, and another visual is a map of the value chain …
// it's clear that engaging at this level, hyperscaler level, means this is the effect you can have, these are
// the different players you can reach, and these are the stakeholders you need to engage with."
// Everything shown comes from the data with its source; nothing here is advice.

(() => {
  // Draw-in progress and the traced tie, kept across redraws.
  const S = {};
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // Colours are read from the map's own box, which sets the dark figure palette (user feedback, 2026-12-14).
  const cssVar = (n) => getComputedStyle(document.getElementById("vc-flow") || document.documentElement).getPropertyValue(n).trim() || "#1f4e98";
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  const src = (u, label = "source") => (u ? ` <a class="src" href="${esc(u)}" target="_blank" rel="noopener">[${esc(label)}]</a>` : ` <span class="unverified">source pending</span>`);
  // Tie types differ by dash pattern, not colour (all marks are blue on white).
  // Six clearly different line patterns (owner, 2026-11-27: the old dashes were "not distinct enough"): solid, long
  // dash, round dots, dash-dot, short dash, dash-dot-dot. Dotted lines use round caps so the dots read as dots.
  const DASH = { "supplies chips": null, "manufactures for": "14 6", "leases capacity to": "0.1 6", "provides compute to": "12 4 2 4", "supplies power to": "5 5", "distributes models": "12 3 2 3 2 3", "owns or invests in": "2 3", "commercial agreement with": "22 5", "supplies equipment to": "3 2 3 6" };
  const CAP = { "leases capacity to": "round" };
  // Each tie type as words that read as a sentence: "{from} {phrase} {to}".
  const PHRASE = { "supplies chips": "supplies chips to", "manufactures for": "manufactures for", "leases capacity to": "leases capacity to", "provides compute to": "provides compute to", "supplies power to": "supplies power to", "distributes models": "distributes the models of", "owns or invests in": "owns or invests in", "commercial agreement with": "has a commercial agreement with" };
  const phrase = (t) => PHRASE[t] || t;
  // Width of each gap between columns, left to right, as a share of the average gap; they add up to 6.
  const GAPS = [0.98, 0.98, 1.4, 1, 0.84, 0.8];
  const SHORT_TIER = { chips: "Chips", datacenters: "Data centers", cloud: "Cloud platforms", labs: "Frontier labs", capital: "Strategic investors", consumer: "Consumer", business: "Business" };
  // Columns are the site's company roles (roles.js) in value-chain order, with strategic investors in their own
  // column at the end (owner, 2026-11-27: they looked misplaced under frontier labs).
  const FLOW = ["chips", "datacenters", "cloud", "labs", "consumer", "business", "capital"];
  const roleOfId = (id) => (window.ROLES && CO.get(id) ? window.ROLES.roleOf(CO.get(id)) : (CO.get(id) || {}).tier);
  // per_tier data comes by value-chain tier; its rows use the role names, with deployers covering both products roles.
  const TIER_AS_ROLE = { chips: "Chips and hardware", datacenters: "Data centers and power", compute: "Cloud and model platforms", labs: "Frontier labs", capital: "Strategic investors", deployers: "Consumer and business products" };
  let V = null;
  let CO = null;

  // Scope rule (owner, 2026-11-27: make clear the purpose is to model the value chain, not to cover every player, and
  // state the rule that selects the subset). Counted from each company's recorded basis and the sourced lab ties.
  function scopeNote() {
    const BASIS = { "shareholder proposal": "had an AI shareholder proposal on its ballot since 2023", "safety commitment": "signed a frontier AI safety commitment", "investor engagement": "was the subject of an AI engagement reported by an investor", "compute agreement": "holds a compute agreement with a frontier lab" };
    const n = {};
    let viaTie = 0;
    for (const c of CO.values()) {
      if (c.from_pathways) { viaTie++; continue; }
      if (c.basis_type) n[c.basis_type] = (n[c.basis_type] || 0) + 1;
    }
    const parts = Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(BASIS[k] || k)} (${v})`);
    if (viaTie) parts.push(`is named in a sourced ownership, supply or distribution tie to a frontier lab (${viaTie})`);
    return `<details class="vc-scope"><summary>Scope: which companies this model includes</summary>
      <p>The map models how influence travels along the AI value chain toward the frontier labs. It is not a census of every company in AI, and market share is not a criterion. A company is included when its record meets one of these tests; each is counted once, under the reason recorded for it:</p>
      <ul>${parts.map((p) => `<li>it ${p}</li>`).join("")}</ul>
      <p class="status-note">Each company's reason and source are on its profile. Companies outside these tests are out of scope.</p></details>`;
  }

  function shell(el) {
    const nCos = new Set(V.ties.flatMap((t) => [t.from, t.to])).size;
    el.innerHTML = `
      <h2>AI value chain network, by stage</h2>
      <div class="vc-tiers" role="group" aria-label="Value-chain stages">${V.tiers
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((t) => `<button type="button" class="chip" data-tier="${esc(t.id)}" aria-pressed="false">${esc(t.label)}</button>`)
        .join("")}</div>
      <figure class="card chart-card fig vc-mapfig" aria-label="AI value chain network, by stage">
        <!-- The key stays beside the chart (design review, 2026-12-16: "can't view key and graph simultaneously"), and
             its tie types are buttons that show one type at a time. It replaces the Key pop-up of 2026-12-11. A wide
             screen sets it in a column on the chart's left; a narrower one sets it above the chart, folded on phones.
             It closes to a thin strip above the chart, from Close in its heading (owner, 2026-12-17). -->
        <div class="vc-band">
          <aside class="vc-keyside" id="vc-keyside" aria-labelledby="vc-keyh" data-lenis-prevent>
            <details class="vc-keyfold" id="vc-keyfold"${matchMedia("(max-width: 700px)").matches ? "" : " open"}><summary><h3 id="vc-keyh">Key</h3><span class="vc-keynow" id="vc-keynow"></span><span class="vc-keyhues"><span class="vc-keyhue vc-keyhue-in">sells to it or owns part of it</span><span class="vc-keyhue vc-keyhue-out">buys from it or is part-owned by it</span></span><span class="vc-keyact vc-keyact-close" aria-hidden="true">Close ×</span><span class="vc-keyact vc-keyact-show" aria-hidden="true">Show</span></summary>
              <div id="vc-key" class="vc-key"></div>
              <p class="vc-keyfacts">${plural(V.ties.length, "sourced tie")} among ${nCos} companies, dated ${window.yearSpan(V.ties.map((t) => t.as_of))}. Columns are each company's main role (this site's reading).</p>
            </details>
          </aside>
          <div class="chart-scroll vc-chartbox" tabindex="0" role="region" aria-label="Value chain chart (scrolls sideways on small screens)"><div id="vc-flow" class="vc-flow"></div></div>
        </div>
        ${window.figSource("company filings and announcements, cited for each tie in the list view.")}
      </figure>
      <details class="fold vc-port" id="vc-port"><summary>Map your portfolio onto this chart</summary><div id="vc-port-body"></div></details>
      ${scopeNote()}
      <p class="visually-hidden" id="vc-status" aria-live="polite"></p>
      <section id="vc-panel" class="net-panel vc-panel" aria-label="Details"><p class="status-note">Choose a stage or a company to see what it reaches, the asks made there and who is engaging.</p></section>
      <figure class="card chart-card fig" id="vc-company"></figure>
      <figure class="card chart-card fig" id="vc-power">
        ${window.figHead("Customer, supplier and shareholder concentration, by company", "Three sources of pressure: one big customer, a supplier it cannot easily replace, and its shareholders. Longer bar = more concentrated. From each company's own filings.")}
        <div id="vc-relied"></div>
        <div class="seg" role="group" aria-label="Sort by"><button type="button" data-psort="customer" aria-pressed="true">Biggest customer</button><button type="button" data-psort="supplier" aria-pressed="false">Key suppliers</button><button type="button" data-psort="holders" aria-pressed="false">Shareholders' say</button></div>
        <div class="table-wrap" id="vc-power-t" tabindex="0" role="region" aria-label="Who each company answers to"></div>
        ${window.figSource("company annual and quarterly reports and proxy statements, linked on each row. Read by this site, not yet reviewed by a person.")}
      </figure>
      <details class="cz-list"><summary>List view: the same ${V.ties.length} ties as text</summary><div class="table-wrap" id="vc-ties"></div></details>
            <figure class="card chart-card fig">
        ${window.figHead("Engagement record by value-chain stage", "AI proposals since 2023 at companies under US proxy rules. Median support: votes for ÷ (for + against), proposals lead-filed by filers critical of ESG left out; range = lowest to highest; n = proposals with recorded votes. Support by year: median per meeting year. Commitments won: company commitments that ended an engagement or proposal. Next filing deadline: within 90 days. AI proposals counts each proposal once, at its company's main stage; the other columns count every company active at the stage, so a company at several stages appears in each. Select a figure for its records. Not a recommendation.")}
        <div class="table-wrap" id="vc-heat" tabindex="0" role="region" aria-label="Engagement record by value-chain stage"></div>
        ${window.figSource("company proxy statements and 8-K vote results; investor and coalition records, as cited in each stage's details.")}
      </figure>`;
  }

  const name = (id) => (CO.get(id) || {}).name || id;
  const tierLabel = (id) => TIER_AS_ROLE[id] || (window.ROLES && window.ROLES.label(id)) || (V.tiers.find((t) => t.id === id) || {}).label || id;

  function drawFlow() {
    const box = document.getElementById("vc-flow");
    box.innerHTML = "";
    if (typeof d3 === "undefined") { box.innerHTML = `<p class="status-note">The chart library did not load; the ties are listed below.</p>`; return; }
    const inTies = new Set(V.ties.flatMap((t) => [t.from, t.to]));
    const everyone = new Set([...CO.keys()].filter((id) => FLOW.includes(roleOfId(id))));
    S.boxW = box.clientWidth;
    const W = Math.max(720, box.clientWidth || 900);
    // The chart runs edge to edge (owner, 2026-12-10: "span the entire length of the screen"), so wide screens get
    // more room between columns. The right margin holds the last column's names, which sit beside their circles on shorter screens.
    const [padL, padR] = W >= 1100 ? [85, 165] : [70, 150];
    let gap = (W - padL - padR) / (FLOW.length - 1);
    // Cloud to frontier labs carries the most lines, so it gets the widest gap, and the columns on the right sit closer
    // (owner, 2026-12-17). Phones, whose names already fill the gaps, keep equal columns.
    const share = gap < 125 ? FLOW.slice(1).map(() => 1) : GAPS;
    const colX = (i) => padL + share.slice(0, i).reduce((a, b) => a + b, 0) * gap;
    // Whole map on one screen (owner, 2026-11-26: "rethink the spacing so that on one computer screen you can see
    // the whole visual … I do like the left to right"). Columns hold only companies with a sourced tie; the rest are
    // counted at the foot of their column. Row spacing fits the window height, between 30 and 58 px.
    const cols = FLOW.map((tid, i) => {
      const all = [...everyone].filter((id) => roleOfId(id) === tid);
      const ids = all.filter((id) => inTies.has(id)).sort((a, b) => (valOf(b)?.usd_bn || 0) - (valOf(a)?.usd_bn || 0) || name(a).localeCompare(name(b)));
      return { tid, x: colX(i), ids, untied: all.length - ids.length };
    });
    orderColumns(cols);
    const longest = Math.max(1, ...cols.map((c) => c.ids.length));
    // The whole map fits the window below the sticky tab bar (user feedback, 2026-12-15: "make it smaller ... so that
    // the whole figure is visible on one page"). innerHeight is in screen pixels; the layout is in page pixels, so
    // divide by the wide-screen zoom.
    const z = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const bar = document.querySelector(".tabs")?.offsetHeight || 60;
    // A folded key is a strip above the chart on wide screens, so the chart gives up that much height.
    const fold = document.getElementById("vc-keyfold"), strip = fold && !fold.open && matchMedia("(min-width: 1100px)").matches ? fold.offsetHeight + 1 : 0;
    const room = (window.innerHeight || 900) / z - bar - 16 - strip;
    const fit = (t) => Math.floor((room - t - 48) / longest);
    const compact = fit(100) < 44;
    S.compact = compact;
    // Names centered over their circles need less room at the right edge, so the columns can spread further.
    if (!compact && W >= 1100) { gap = (W - padL - 110) / (FLOW.length - 1); cols.forEach((c, i) => { c.x = colX(i); }); }
    // Short column headings whenever the full ones would run into each other; the tightest pair is on the right.
    const narrow = gap < 190;
    const top = compact ? 74 : 100;
    const rowH = Math.max(22, Math.min(58, fit(top)));
    const H = top + longest * rowH + 48;
    const pos = new Map();
    // Shorter columns spread down the height of the longest (owner, 2026-11-29: "spread the other lines that have
    // less companies in them out more to make the diagram more spacious"), at most 2.5 rows apart.
    cols.forEach((c) => { c.step = c.ids.length > 1 ? Math.min(rowH * 2.5, ((longest - 1) * rowH) / (c.ids.length - 1)) : rowH; });
    cols.forEach((c) => c.ids.forEach((id, j) => pos.set(id, { x: c.x, y: top + j * c.step })));
    // Each company's stage, left to right, so a trace lights up in value-chain order.
    const xs = [...new Set([...pos.values()].map((p) => p.x))].sort((a, b) => a - b);
    S.stageOf = new Map([...pos].map(([id, p]) => [id, xs.indexOf(p.x)]));
    const untiedCols = [];
    cols.forEach((c) => { if (c.untied) untiedCols.push(c); });
    const deg = new Map();
    V.ties.forEach((t) => { deg.set(t.from, (deg.get(t.from) || 0) + 1); deg.set(t.to, (deg.get(t.to) || 0) + 1); });
    const svg = d3.select(box).append("svg").attr("viewBox", [0, 0, W, H]).attr("width", W).attr("height", H)
      .attr("role", "group").attr("aria-label", `Value chain: ${V.ties.length} sourced ties between companies, by stage. Each company is a button; the same ties are in the list view below.`);
    // On phones the columns are closer than a two-word heading is wide, so each word gets its own line.
    const stacked = gap < 125;
    cols.forEach((c) => {
      const label = (narrow ? SHORT_TIER[c.tid] || tierLabel(c.tid) : c.tid === "business" ? "Business and government" : tierLabel(c.tid)).toUpperCase();
      const lines = stacked ? label.split(" ") : [label];
      const head = svg.append("text").attr("class", "vc-head").attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 400).attr("fill", cssVar("--ink-soft"));
      lines.forEach((l, i) => head.append("tspan").attr("x", c.x).attr("y", 24 - (lines.length - 1 - i) * 13).text(l));
    });
    // Upstream to downstream, the supply-chain terms (user feedback, 2026-12-14: "Sellers" and "Buyers" read as if
    // each company only sells or only buys, but most do both, and ties such as investments run either way).
    // The arrow shows where a stage sits in the chain, not which way each tie runs.
    const ax = svg.append("g").attr("class", "vc-axis"), ay = 46, x1 = cols[0].x, x2 = cols[cols.length - 2].x;
    ax.append("line").attr("x1", x1 + 48).attr("x2", x2 - 58).attr("y1", ay).attr("y2", ay).attr("stroke", cssVar("--control-edge")).attr("stroke-width", 1);
    ax.append("path").attr("d", `M${x2 - 58},${ay - 4}l8,4l-8,4z`).attr("fill", cssVar("--control-edge"));
    [[x1, "Upstream"], [x2, "Downstream"]].forEach(([x, t]) => ax.append("text").attr("x", x).attr("y", ay + 4).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 600).attr("fill", cssVar("--ink")).text(t));
    const ink = cssVar("--blue-2");
    // Drawn in as the reader scrolls (owner, 2026-11-26: "animate it to be liquid as you scroll … filled out across
    // the value chain so you can see it being drawn"): a soft-edged mask sweeps from chips to AI products, tied to
    // how far the chart has come into view. It never undraws; with reduced motion it is drawn at once.
    const FEATHER = 140;
    const defs = svg.append("defs");
    const grad = defs.append("linearGradient").attr("id", "vc-feather");
    grad.append("stop").attr("offset", 0).attr("stop-color", "#fff");
    grad.append("stop").attr("offset", 1).attr("stop-color", "#000");
    const mask = defs.append("mask").attr("id", "vc-reveal").attr("maskUnits", "userSpaceOnUse").attr("x", 0).attr("y", 0).attr("width", W).attr("height", H);
    const solid = mask.append("rect").attr("x", 0).attr("y", 0).attr("height", H).attr("fill", "#fff");
    const edge = mask.append("rect").attr("y", 0).attr("width", FEATHER).attr("height", H).attr("fill", "url(#vc-feather)");
    const drawn = svg.append("g").attr("mask", "url(#vc-reveal)");
    const setReveal = (p) => {
      const x = -FEATHER + p * (W + FEATHER * 2);
      solid.attr("width", Math.max(0, x));
      edge.attr("x", x);
    };
    S.reveal = { set: setReveal, W };
    setReveal(REDUCED() ? 1.2 : S.revealP || 0);
    drawn.append("g").attr("fill", "none").selectAll("path").data(V.ties.filter((t) => pos.has(t.from) && pos.has(t.to))).join("path")
      .attr("d", (t) => {
        const a = pos.get(t.from), b = pos.get(t.to);
        const mx = (a.x + b.x) / 2;
        return a.x === b.x ? `M${a.x},${a.y}C${a.x + 60},${a.y} ${b.x + 60},${b.y} ${b.x},${b.y}` : `M${a.x},${a.y}C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`;
      })
      .attr("class", "vc-tie").attr("stroke", ink).attr("stroke-opacity", opOf).attr("stroke-width", wOf).attr("stroke-dasharray", dashOf).attr("stroke-linecap", (t) => CAP[t.type] || "butt")
      .attr("marker-end", (t) => arrowFor(defs, t))
      .append("title").text((t) => `${name(t.from)} ${phrase(t.type)} ${name(t.to)}${t.amt ? `: ${amtText(t.amt)}` : ""}`);
    // Tap (or Enter on) a line to trace it: the tie and every tie upstream of it and downstream of it along the
    // value chain turn orange, so a path from chips to AI products reads at a glance (owner, 2026-11-26). Wide,
    // invisible strokes make thin and dotted lines easy to hit.
    drawn.append("g").attr("fill", "none").selectAll("path").data(V.ties.filter((t) => pos.has(t.from) && pos.has(t.to))).join("path")
      .attr("d", (t) => {
        const a = pos.get(t.from), b = pos.get(t.to);
        const mx = (a.x + b.x) / 2;
        return a.x === b.x ? `M${a.x},${a.y}C${a.x + 60},${a.y} ${b.x + 60},${b.y} ${b.x},${b.y}` : `M${a.x},${a.y}C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`;
      })
      .attr("class", "vc-hit").attr("stroke", "transparent").attr("stroke-width", 12).style("cursor", "pointer")
      .attr("tabindex", 0).attr("role", "button").attr("aria-label", (t) => `Trace: ${name(t.from)} ${phrase(t.type)} ${name(t.to)}`)
      .on("click", (ev, t) => { ev.stopPropagation(); trace(t); })
      .on("keydown", (ev, t) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); trace(t); } });
    svg.on("click", () => { if (S.traced) trace(null); closeSide(); });
    const nodes = drawn.append("g").selectAll("g").data([...pos.entries()]).join("g").attr("class", "vc-co").attr("transform", ([, p]) => `translate(${p.x},${p.y})`);
    const co = nodes.filter(([id]) => id !== "__capital__")
      .attr("tabindex", 0).attr("role", "button").attr("aria-label", ([id]) => `${name(id)}: ${plural(deg.get(id) || 0, "tie")}${valOf(id) ? `; ${valText(valOf(id))}` : ""}`).style("cursor", "pointer")
      .on("click", (ev, [id]) => { ev.stopPropagation(); showCompany(id); })
      .on("keydown", (ev, [id]) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); showCompany(id); } });
    co.append("circle").attr("class", "vc-dot").attr("r", ([id]) => rOf(id))
      .attr("fill", ([id]) => { const z = valOf(id); return !z || z.usd_bn == null ? cssVar("--surface") : valEst(z) ? cssVar("--blue-mid") : cssVar("--blue-1"); })
      .attr("stroke", cssVar("--blue-1")).attr("stroke-width", 1.4).attr("stroke-dasharray", ([id]) => (valOf(id) && valOf(id).kind === INHOUSE ? "1.5 1.5" : null));
    // Ring: the share of this company's revenue that comes from its biggest customer, from its own filing.
    const ring = co.filter(([id]) => mainCustomer(id)).append("g").attr("class", "vc-ring").attr("pointer-events", "none");
    ring.append("circle").attr("r", ([id]) => rOf(id) + 4.5).attr("fill", "none").attr("stroke", cssVar("--ink")).attr("stroke-opacity", 0.15).attr("stroke-width", 3);
    ring.append("path").attr("fill", cssVar("--ink")).attr("d", ([id]) => d3.arc()({ innerRadius: rOf(id) + 3, outerRadius: rOf(id) + 6, startAngle: 0, endAngle: (mainCustomer(id).share_pct / 100) * 2 * Math.PI }));
    ring.append("title").text(([id]) => mainCustomer(id).statement);
    // Beside its circle, a name is cut where the next column starts. Phones scroll sideways and keep 20 letters.
    const nameMax = (id) => { const next = share[FLOW.indexOf(roleOfId(id))]; return gap < 125 || !next ? 20 : Math.min(20, Math.floor((gap * next - rOf(id) - 18) / 6.4)); };
    // Names sit just above each circle, clear of the lines that leave it sideways, larger and with a wide white
    // outline so crossing lines never run through the letters.
    co.append("text").attr("class", "vc-name").attr("x", ([id]) => (compact ? rOf(id) + (mainCustomer(id) ? 9 : 4) : 0)).attr("y", ([id]) => (compact ? 4 : -rOf(id) - (mainCustomer(id) ? 11 : 6))).attr("text-anchor", compact ? "start" : "middle").attr("font-size", compact ? 13 : 14).attr("font-weight", 400).attr("fill", ([id]) => (deg.get(id) ? cssVar("--ink") : cssVar("--ink-soft")))
      .attr("stroke", cssVar("--surface")).attr("stroke-width", 8).attr("stroke-linejoin", "round").attr("paint-order", "stroke").text(([id]) => { const n = name(id), max = compact ? nameMax(id) : Math.max(26, Math.floor(gap / 7.5)); return n.length > max ? n.slice(0, max - 1) + "…" : n; });
    untiedCols.forEach((c) => svg.append("text").attr("x", c.x).attr("y", top + Math.max(0, c.ids.length - 1) * c.step + rowH + 4).attr("text-anchor", compact ? "start" : "middle").attr("font-size", 11.5).attr("fill", cssVar("--ink-soft")).text(narrow ? `+${c.untied} untied` : `+${c.untied} with no sourced tie yet`).append("title").text(`${c.untied} more at this stage with no sourced tie yet, listed in the stage's details`));
    // Key: one dash pattern per tie type.
    // Width samples on the same scale as the lines.
    // Two rows, each saying what it encodes (owner, 2026-11-28: "dollars v the type be two separate lines").
    const widthKey = V.ties.some((t) => t.amt) ? `<div class="vc-krow"><span class="vc-klabel">Line width: dollars a year</span>${[1, 10, 50].map((bn) => `<span class="leg static"><svg class="mark vc-line vc-wline" viewBox="0 0 44 20" aria-hidden="true"><line x1="2" y1="10" x2="42" y2="10" stroke="${ink}" stroke-opacity="0.8" stroke-width="${wBn(bn).toFixed(1)}"></line></svg>${money(bn)}</span>`).join("")}<span class="leg static"><svg class="mark vc-line vc-wline" viewBox="0 0 44 20" aria-hidden="true"><line x1="2" y1="10" x2="42" y2="10" stroke="${ink}" stroke-opacity="0.6" stroke-width="${W_MIN}"></line></svg>no amount found</span><span class="leg static"><svg class="mark vc-line vc-wline" viewBox="0 0 44 20" aria-hidden="true"><line x1="2" y1="10" x2="42" y2="10" stroke="${ink}" stroke-opacity="0.38" stroke-width="${wBn(10).toFixed(1)}"></line></svg>rough estimate</span></div>` : "";
    // What the two colors mean has its own row, first (owner, 2026-12-11: "where do you say what blue v orange means").
    const hue = (c, text, op = 1) => `<span class="leg static"><svg class="mark vc-line" viewBox="0 0 44 10" aria-hidden="true"><g opacity="${op}"><line x1="2" y1="5" x2="34" y2="5" stroke="${c}" stroke-width="3"></line><path d="M32,0 L42,5 L32,10 Z" fill="${c}"></path></g></svg>${text}</span>`;
    const hueKey = `<div class="vc-krow vc-hues"><span class="vc-klabel">Color: when you click a company</span>${hue(TRACE, "sells to it or owns part of it")}${hue(cssVar("--blue-1"), "buys from it or is part-owned by it")}${hue(TRACE, "its suppliers’ own suppliers", 0.45)}${hue(cssVar("--blue-1"), "its customers’ own customers", 0.45)}</div>`;
    // Type of tie first: each is a button that shows only that type (design review, 2026-12-16: "filter buttons by
    // connection category ... isolate one relationship type at a time"). Then what colour, width, arrow and ring mean.
    const types = [...new Set(V.ties.map((t) => t.type))].map((k) => [k, V.ties.filter((t) => t.type === k).length]).sort((a, b) => b[1] - a[1]);
    const typeKey = `<div class="vc-krow vc-types" role="group" aria-label="Show one type of tie"><span class="vc-klabel">Line pattern: type of tie</span><span class="vc-khint">Click a type to show only its lines.</span>` + types.map(([k, n]) =>
      `<button type="button" class="leg vc-typebtn" data-vc-type="${esc(k)}" aria-pressed="false"><svg class="mark vc-line" viewBox="0 0 44 10" aria-hidden="true"><line x1="2" y1="5" x2="42" y2="5" stroke="${ink}" stroke-width="2.5"${DASH[k] ? ` stroke-dasharray="${DASH[k]}"` : ""}${CAP[k] ? ` stroke-linecap="${CAP[k]}"` : ""}></line></svg>${esc(k)} <span class="vc-typen">${n}</span></button>`).join("") + `<button type="button" class="linklike vc-typeall" id="vc-typeall" hidden>Show all types</button></div>`;
    document.getElementById("vc-key").innerHTML = typeKey + hueKey + widthKey
      + `<div class="vc-krow"><span class="vc-klabel">Arrow: direction</span><span class="leg static"><svg class="mark vc-line" viewBox="0 0 44 10" aria-hidden="true"><line x1="2" y1="5" x2="34" y2="5" stroke="${ink}" stroke-width="2"></line><path d="M32,1 L42,5 L32,9 Z" fill="${ink}"></path></svg>from supplier to customer (for ownership, from owner to company)</span></div>`
      + `<div class="vc-krow"><span class="vc-klabel">Circle size: market value</span><span class="leg static">on one scale for every company; pale = private lab, by its last funding round</span></div>`
      + `<div class="vc-krow"><span class="vc-klabel">Ring: reliance on one customer</span><span class="leg static"><svg class="mark" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-opacity=".15" stroke-width="3"></circle><path d="M10,2.5 A7.5,7.5 0 0 1 10,17.5" fill="none" stroke="currentColor" stroke-width="3"></path></svg>half filled: half its revenue comes from its biggest customer. No ring: no figure given, or no customer over 10%</span></div>`
      + `<p class="status-note vc-tapnote">Click a company or a line to trace its ties; click the chart again to clear.</p><details class="vc-guide"><summary>How to read this chart</summary><p class="status-note">Each line is one sourced tie; open a company to read its ties in words. Circle size: market value in US dollars, on one scale for every company, as a measure of weight in the market. Solid circles are listed companies' market capitalization at one day's close; pale circles are private labs, sized by the valuation from their latest funding round, which is a price agreed by a few investors rather than a market price; dashed circles are units inside a larger company with no separate value; a small hollow circle means no figure was found. Open a company for its value, its annual revenue and their sources. Line width: estimated US dollars a year flowing from customer to supplier through that tie, on one scale for every line, from disclosed amounts, revenue share times the supplier's revenue, or a contract's value spread over its term. Where no figure is disclosed, a paler line gives a rough estimate from analyst reports or deal sizes, so the chart shows roughly how big each tie is; treat those as orders of magnitude. Open a company for each figure's basis and source. Line pattern: the type of tie, kept at every width. Arrows point from supplier to customer (for ownership, from owner to company); a trace draws in orange in that direction. Tapping a company draws the ties that feed it in orange and the ties it feeds in blue, and the onward ties beyond them pale; those onward ties may not involve the company tapped. Ownership stakes are not supply and stay hairlines. Each column lists its companies with a sourced tie; the count beneath it is the companies at that stage with none yet (listed in the stage's details). Ties to frontier labs, including equity stakes and parent companies, come from Routes to labs.</p></details>`;
    applyTypes();
    // Lets the portfolio overlay (portfolio.js) mark holdings again after a redraw.
    document.dispatchEvent(new CustomEvent("vcdrawn"));
  }

  // One type of tie at a time: the other types' lines leave the chart and companies with no tie of that type fade.
  // Choosing the lit type again, or "Show all types", brings everything back.
  function applyTypes() {
    const k = S.type || null, shown = (t) => !k || t.type === k;
    if (typeof d3 !== "undefined") {
      d3.selectAll("#vc-flow path.vc-tie, #vc-flow path.vc-hit").classed("vc-type-off", (t) => !shown(t));
      const has = new Set(V.ties.filter(shown).flatMap((t) => [t.from, t.to]));
      d3.selectAll("#vc-flow g.vc-co").classed("vc-untyped", ([id]) => !!k && !has.has(id));
    }
    document.querySelectorAll(".vc-typebtn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vcType === k)));
    const all = document.getElementById("vc-typeall");
    if (all) all.hidden = !k;
    // A closed key still says when a filter chosen in it is hiding lines.
    const now = document.getElementById("vc-keynow");
    if (now) now.textContent = k ? `Showing only “${k}” ties` : "";
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".vc-typebtn"), all = e.target.closest("#vc-typeall");
    if (!b && !all) return;
    S.type = all || S.type === b.dataset.vcType ? null : b.dataset.vcType;
    applyTypes();
    const n = V.ties.filter((t) => t.type === S.type).length;
    announce(S.type ? `Showing only “${S.type}” ties: ${n} of ${V.ties.length}.` : `Showing all ${V.ties.length} ties.`);
    if (all) { const first = document.querySelector(".vc-typebtn"); if (first) first.focus(); }
  });

  const REDUCED = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Draw-in: once the chart is on screen, the sweep runs from chips to AI products over 4 seconds by itself,
  // whatever the reader does with the scroll (owner, 2026-11-26). It plays once; reduced motion draws it at once.
  function wireReveal() {
    if (S.revealWired) return;
    S.revealWired = true;
    const done = () => { S.revealP = 1.2; if (S.reveal) S.reveal.set(1.2); };
    if (REDUCED() || typeof IntersectionObserver === "undefined") { done(); return; }
    const DUR = 4000;
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const play = () => {
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / DUR);
        S.revealP = 1.2 * ease(t);
        if (S.reveal) S.reveal.set(S.revealP);
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { io.disconnect(); play(); }
    }, { threshold: 0.15 });
    io.observe(document.getElementById("vc-flow"));
  }
  const TRACE = "#e8590c";
  // A trace lights up stage by stage, from chips to the end of the chain (owner, 2026-11-28: "light up sequentially in
  // order from the start of the value chain to the end ... so you can see the progress of the whole value chain").
  // Each lit tie turns orange when its supplier's stage comes up; each company turns orange as the trace reaches it.
  const STEP = 420;
  // `direct`: ties drawn in full orange; the rest of `on` are onward ties, drawn pale (owner, 2026-11-28: clicking
  // CoreWeave lit Microsoft's own deal with OpenAI, which need not run on CoreWeave; "everything should flow from" it).
  function lightUp(on, widthOf, picked, direct = on, colorOf = () => TRACE, dotOf = () => TRACE) {
    const pale = (x) => !direct.has(x);
    const strong = new Set([...picked, ...[...direct].flatMap((x) => [x.from, x.to])]);
    const stage = (id) => (S.stageOf && S.stageOf.has(id) ? S.stageOf.get(id) : 0);
    const first = Math.min(...[...on].map((x) => stage(x.from)), ...[...picked].map(stage));
    const delay = (n) => (REDUCED() ? 0 : Math.max(0, n - first) * STEP);
    const reached = new Map();
    on.forEach((x) => {
      reached.set(x.from, Math.min(reached.get(x.from) ?? 1e9, stage(x.from)));
      reached.set(x.to, Math.min(reached.get(x.to) ?? 1e9, Math.max(stage(x.from), stage(x.to))));
    });
    picked.forEach((id) => reached.set(id, Math.min(reached.get(id) ?? 1e9, stage(id))));
    // Companies off the traced path turn pale grey (owner, 2026-12-12: "turn grey and not black so it's more clear").
    d3.selectAll("#vc-flow g.vc-co").classed("vc-off", ([id]) => !reached.has(id));
    const ties = d3.selectAll("#vc-flow path.vc-tie").interrupt();
    // A picked company's unrelated ties all but disappear, arrowheads too, so only its own orange and blue ties and
    // their pale onward ties stand out (user feedback, 2026-12-15: "fade them").
    const company = direct !== on;
    ties.attr("stroke", cssVar("--blue-2")).attr("stroke-opacity", (x) => (on.has(x) ? 0.55 : company ? 0.05 : 0.4)).attr("stroke-width", (x) => (on.has(x) ? widthOf(x) : company ? Math.min(wOf(x), 1.2) : Math.max(wOf(x), 1.2)));
    const GROW = REDUCED() ? 0 : 380;
    const defs = d3.select("#vc-flow svg defs");
    ties.attr("marker-end", (x) => (company && !on.has(x) ? null : arrowFor(defs, x, direct.has(x) && company)));
    ties.filter((x) => on.has(x)).raise()
      .transition().delay((x) => delay(stage(x.from)) + GROW).duration(REDUCED() ? 0 : 120)
      .attr("stroke", colorOf).attr("stroke-opacity", (x) => (pale(x) ? 0.3 : 1)).attr("stroke-width", (x) => (pale(x) ? 1.6 : widthOf(x)));
    // The orange draws from supplier to customer along each lit line (owner, 2026-11-28: "have the orange also grow in
    // the direction that it's connecting in the value chain"), then the line itself turns orange.
    d3.selectAll("#vc-flow path.vc-grow").remove();
    if (GROW) ties.filter((x) => on.has(x)).each(function (x) {
      const L = this.getTotalLength();
      d3.select(this.parentNode).append("path").attr("class", "vc-grow").attr("d", this.getAttribute("d")).attr("fill", "none")
        .attr("stroke", colorOf(x)).attr("stroke-width", pale(x) ? 1.6 : widthOf(x)).attr("stroke-opacity", pale(x) ? 0.3 : 1).attr("stroke-linecap", "butt").attr("pointer-events", "none")
        .attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L)
        .transition().delay(delay(stage(x.from))).duration(GROW).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0)
        .transition().duration(160).attr("stroke-opacity", 0).remove();
    });
    d3.selectAll("#vc-flow circle.vc-dot").interrupt().attr("stroke", cssVar("--blue-1")).attr("stroke-width", 1.4).attr("stroke-opacity", 1)
      .filter(([id]) => reached.has(id))
      .transition().delay(([id]) => delay(reached.get(id))).duration(REDUCED() ? 0 : 320)
      .attr("stroke", ([id]) => dotOf(id)).attr("stroke-width", ([id]) => (picked.has(id) ? 3.2 : strong.has(id) ? 2.2 : 1.4))
      .attr("stroke-opacity", ([id]) => (strong.has(id) ? 1 : 0.45));
  }
  function unlight() {
    if (typeof d3 === "undefined") return;
    d3.selectAll("#vc-flow .vc-tag").remove();
    d3.selectAll("#vc-flow path.vc-grow").interrupt().remove();
    const defs = d3.select("#vc-flow svg defs");
    d3.selectAll("#vc-flow path.vc-tie").interrupt().attr("marker-end", (x) => arrowFor(defs, x, false));
    d3.selectAll("#vc-flow circle.vc-dot").interrupt().attr("stroke", cssVar("--blue-1")).attr("stroke-width", 1.4).attr("stroke-opacity", 1);
    d3.selectAll("#vc-flow g.vc-co").classed("vc-off", false);
  }
  // Draws the chart again when the room it has changes, and lights an open trace again.
  function refit() {
    const box = document.getElementById("vc-flow");
    if (!box || !box.firstChild || box.clientWidth === S.boxW) return;
    const t = S.traced;
    drawFlow();
    if (t && t.company) traceCompany(t.company); else if (t) trace(t);
    placeSide();
  }
  // While a company is open on a wide screen, the key folds to its strip and the whole chart fits beside the text
  // (owner, 2026-12-17: "see the value chain and the text about Apple ... at once"). Closing the company puts the key
  // back as it was. The reader can still open the key meanwhile.
  function makeRoom(on) {
    const fold = document.getElementById("vc-keyfold");
    if (!fold) return;
    if (on) {
      if (!matchMedia("(min-width: 1100px)").matches) return;
      if (S.keyWas == null) { S.keyWas = fold.open; fold.open = false; }
    } else if (S.keyWas != null) { if (S.keyWas) fold.open = true; S.keyWas = null; }
    refit();
  }
  // A company's details open in a side panel beside the chart, so the trace and its context share one screen
  // (owner, 2026-12-12). Closing it, clicking empty chart space or Escape clears the trace.
  function closeSide() {
    const panel = document.getElementById("vc-panel");
    if (!panel || !panel.classList.contains("vc-side")) return;
    panel.classList.remove("vc-side", "vc-side-left", "vc-lit");
    document.body.classList.remove("vc-side-open", "vc-side-left");
    panel.innerHTML = `<p class="status-note">Choose a stage or a company to see what it reaches, the asks made there and who is engaging.</p>`;
    glidedTo = null;
    makeRoom(false);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("vc-side-open")) { trace(null); closeSide(); } });
  // The panel's top lines up with the top of the map (owner, 2026-12-15: "box top of the pop up should be at
  // the height of the top of the visual graph"), and stops under the sticky tab bar once the map scrolls up.
  // Screen pixels are divided by the wide-screen zoom on :root, because the panel's top is in page pixels.
  function placeSide() {
    const panel = document.getElementById("vc-panel"), band = document.querySelector("#tab-value-chain .vc-band");
    if (!panel || !band || !panel.classList.contains("vc-side")) return;
    const z = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const floor = (Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar-h")) || 0) + 8;
    panel.style.setProperty("--vc-side-top", `${Math.max(floor, Math.round(band.getBoundingClientRect().top / z))}px`);
  }
  let placing = false;
  const placeSoon = () => { if (placing || !document.body.classList.contains("vc-side-open")) return; placing = true; requestAnimationFrame(() => { placing = false; placeSide(); }); };
  window.addEventListener("scroll", placeSoon, { passive: true });
  window.addEventListener("resize", placeSoon);
  function trace(t) {
    S.traced = t;
    if (typeof d3 === "undefined") return;
    const ties = V.ties;
    if (!t) {
      unlight();
      d3.selectAll("#vc-flow path.vc-tie").attr("stroke", cssVar("--blue-2")).attr("stroke-opacity", opOf).attr("stroke-width", wOf);
      announce("Trace cleared.");
      return;
    }
    // Upstream: ties into the tie's start, and into theirs; downstream: ties out of its end, and out of theirs.
    const on = new Set([t]);
    const walk = (seed, next, key) => {
      const seen = new Set([seed]);
      const q = [seed];
      while (q.length) {
        const id = q.shift();
        for (const x of ties) if (x[key] === id && !on.has(x)) { on.add(x); const n = next(x); if (!seen.has(n)) { seen.add(n); q.push(n); } }
      }
    };
    walk(t.from, (x) => x.from, "to");
    walk(t.to, (x) => x.to, "from");
    lightUp(on, (x) => Math.max(wOf(x), x === t ? 3.4 : 2.6), new Set([t.from, t.to]));
    announce(`Traced ${name(t.from)} ${phrase(t.type)} ${name(t.to)}: ${on.size} ${on.size === 1 ? "tie" : "ties"} on its path, in orange. Tap the chart again to clear.`);
  }

  // A company's whole stream (owner, 2026-11-27: tap a company "to light up the whole stream of connections off the
  // company in orange"; for a lab, "the value chain that leads up to it lights up"): every tie that feeds into it,
  // and into those, and every tie it feeds, and onward, along the value chain.
  function traceCompany(id) {
    if (typeof d3 === "undefined") return 0;
    const ties = V.ties, on = new Set();
    const walk = (seed, next, key) => {
      const seen = new Set([seed]), q = [seed];
      while (q.length) {
        const x0 = q.shift();
        for (const x of ties) if (x[key] === x0 && !on.has(x)) { on.add(x); const n = next(x); if (!seen.has(n)) { seen.add(n); q.push(n); } }
      }
    };
    walk(id, (x) => x.from, "to");
    const sells = new Set(on); // everything upstream: who sells to it, and who sells to them
    walk(id, (x) => x.to, "from");
    S.traced = { company: id };
    const direct = new Set([...on].filter((x) => x.from === id || x.to === id));
    lightUp(on, (x) => Math.max(wOf(x), 3.2), new Set([id]), direct, (x) => (sells.has(x) ? TRACE : cssVar("--blue-1")), (k) => (k === id || [...sells].some((x) => x.from === k) ? TRACE : cssVar("--blue-1")));
    tagSides(id, direct);
    S.directN = direct.size;
    return on.size;
  }
  // Says beside each company tied to the one picked what it is to it: a seller, a buyer, an owner or a partner.
  const OWNS = "owns or invests in", DEAL = "commercial agreement with";
  function tagSides(id, direct) {
    d3.selectAll("#vc-flow .vc-tag").remove();
    const role = new Map();
    direct.forEach((t) => {
      const other = t.from === id ? t.to : t.from, into = t.to === id;
      const w = t.type === OWNS ? (into ? "investor" : "part-owned") : t.type === DEAL ? "partner" : into ? "seller" : "buyer";
      (role.get(other) || role.set(other, new Map()).get(other)).set(w, into);
    });
    // Beside the name, so it never runs into the row below.
    const ORDER = ["seller", "buyer", "investor", "part-owned", "partner"];
    d3.selectAll("#vc-flow g[role=button]").filter(([k]) => role.has(k)).select("text.vc-name").append("tspan").attr("class", "vc-tag").attr("font-weight", 600)
      .attr("fill", ([k]) => { const r = role.get(k); return r.has("seller") || (!r.has("buyer") && [...r.values()].some(Boolean)) ? "#c2410c" : cssVar("--blue-1"); })
      .text(([k]) => ` · ${ORDER.filter((w) => role.get(k).has(w)).slice(0, 2).join(", ")}`);
  }

  // ---------- Who each company answers to (owner, 2026-12-10: "clearly see where power flows … how vulnerable companies
  // are to being pressured by the companies in their value chain", and how much say shareholders have) ----------
  // data/value_chain_dependence.json: customer and supplier reliance from each company's filings, with quotes.
  let DEP = { rows: [], vote_holders: {} };
  const mainCustomer = (id) => DEP.rows.find((r) => r.company === id && r.main);
  const depOf = (id, side) => DEP.rows.filter((r) => r.company === id && r.side === side);
  const bar = (pct, cls = "") => `<span class="vc-bar ${cls}" aria-hidden="true"><i style="width:${Math.min(100, pct)}%"></i></span>`;
  function customerCell(id) {
    const rs = depOf(id, "customer"), m = mainCustomer(id), none = rs.find((r) => r.measure === "none over 10%");
    const rest = rs.filter((r) => r !== m && (m || r !== none));
    const line = (r) => `<li>${esc(r.statement)} <span class="ticker">${esc(r.period)}</span>${src(r.source_url)}</li>`;
    const head = m ? `${bar(m.share_pct)}<strong>${esc(+m.share_pct.toFixed(1))}%</strong> ${esc(m.unit || "of revenue")}<span class="fact-d">${esc(m.counterparty_label)}. ${esc(m.period)}${src(m.source_url)}</span>`
      : none ? `<strong>No customer over 10%</strong><span class="fact-d">${esc(none.period)}${src(none.source_url)}</span>` : rs.length ? "" : `<span class="ticker">No figure found</span>`;
    return head + (rest.length ? (head ? `<details class="vc-more"><summary>${rest.length} more</summary><ul>${rest.map(line).join("")}</ul></details>` : `<ul class="vc-plain">${rest.map(line).join("")}</ul>`) : "");
  }
  function supplierCell(id) {
    const rs = depOf(id, "supplier");
    if (!rs.length) return `<span class="ticker">None named in the filings read</span>`;
    const label = (r) => (r.counterparty && CO.has(r.counterparty) ? `<button type="button" class="linklike" data-co="${esc(r.counterparty)}">${esc(name(r.counterparty))}</button>` : esc(r.counterparty_label));
    return `<ul class="vc-plain">${rs.map((r) => `<li><strong>${label(r)}</strong>${r.share_pct ? `: ${esc(r.share_pct)}% of wafers or purchases` : ""}<span class="fact-d">${esc(r.statement)}${src(r.source_url)}</span></li>`).join("")}</ul>`.replace("95% of wafers or purchases", "95% of wafers").replace("31.7% of wafers or purchases", "31.7% of purchases");
  }
  function holderCell(id) {
    const c = CO.get(id) || {}, v = (c.matrix || {})["Voting control"], iv = DEP.vote_holders[id], url = (c.control || {}).url || (v || {}).url;
    if (iv) return `${bar(iv.pct, "vc-bar-in")}<strong>${esc(iv.share)}</strong> of votes held by <strong>${esc(iv.holder)}</strong><span class="fact-d">${esc(iv.how)}. ${iv.pct >= 49 ? "Hardly any shareholder vote passes without them" : "Other shareholders can win a vote, against a large block"}${src(url)}</span>`;
    if (v && v.level === "open") return `<strong>No one controls the vote</strong><span class="fact-d">Voting power is spread across many shareholders, with no single owner or founder holding a majority, so a shareholder proposal can pass if enough of them vote for it${src(url)}</span>`;
    return `<span class="ticker">Not researched here</span>`;
  }
  const holderRank = (id) => { const iv = DEP.vote_holders[id]; return iv ? iv.pct : ((CO.get(id) || {}).matrix || {})["Voting control"] ? 0 : 999; };
  let psort = "customer", pall = false;
  function drawPower() {
    const box = document.getElementById("vc-power-t");
    if (!box) return;
    if (!DEP.rows.length) { document.getElementById("vc-power").hidden = true; return; }
    const on = new Set(V.ties.flatMap((t) => [t.from, t.to]));
    const ids = [...new Set([...DEP.rows.map((r) => r.company), ...Object.keys(DEP.vote_holders)])].filter((id) => CO.has(id) && on.has(id));
    const cust = (id) => { const m = mainCustomer(id); return m ? m.share_pct : depOf(id, "customer").some((r) => r.measure === "none over 10%") ? -1 : -0.5; };
    const by = { customer: (a, b) => cust(b) - cust(a), supplier: (a, b) => depOf(b, "supplier").length - depOf(a, "supplier").length || cust(b) - cust(a), holders: (a, b) => holderRank(a) - holderRank(b) }[psort];
    ids.sort((a, b) => by(a, b) || name(a).localeCompare(name(b)));
    const N = 10, show = pall ? ids : ids.slice(0, N);
    box.innerHTML = `<table class="vc-power-t"><caption class="visually-hidden">Reliance on one customer, on key suppliers, and shareholders' voting power, by company</caption><thead><tr><th scope="col">Company</th><th scope="col">Biggest customer</th><th scope="col">Key suppliers it says it relies on</th><th scope="col">Shareholders' say</th></tr></thead><tbody>${show.map((id) => `<tr><th scope="row"><button type="button" class="linklike" data-co="${esc(id)}">${esc(name(id))}</button></th><td>${customerCell(id)}</td><td>${supplierCell(id)}</td><td>${holderCell(id)}</td></tr>`).join("")}</tbody></table>
      ${ids.length > N ? `<p><button type="button" class="tool" id="vc-power-all">${pall ? `Show the first ${N}` : `Show all ${ids.length} companies`}</button></p>` : ""}`;
    const all = document.getElementById("vc-power-all");
    if (all) all.addEventListener("click", () => { pall = !pall; drawPower(); document.getElementById("vc-power-all").focus(); });
    // The other side of reliance: who is relied on, counted from the same rows.
    const held = new Map();
    DEP.rows.filter((r) => r.counterparty && CO.has(r.counterparty)).forEach((r) => (held.get(r.counterparty) || held.set(r.counterparty, new Set()).get(r.counterparty)).add(r.company));
    const top = [...held].sort((a, b) => b[1].size - a[1].size || name(a[0]).localeCompare(name(b[0]))).filter(([, s]) => s.size > 1);
    document.getElementById("vc-relied").innerHTML = `<p class="vc-relied-h">Who the others rely on most</p><ul class="vc-relied">${top.map(([id, s]) => `<li><button type="button" class="linklike" data-co="${esc(id)}">${esc(name(id))}</button> <span class="ticker">named by ${esc([...s].map(name).join(", "))}</span></li>`).join("")}</ul>`;
  }
  function powerHtml(id) {
    if (!DEP.rows.some((r) => r.company === id) && !DEP.vote_holders[id]) return "";
    return `<h4 class="vc-sub">Who ${esc(name(id))} answers to</h4><div class="vc-power-co"><div><p class="vc-power-l">Biggest customer</p>${customerCell(id)}</div><div><p class="vc-power-l">Key suppliers</p>${supplierCell(id)}</div><div><p class="vc-power-l">Shareholders' say</p>${holderCell(id)}</div></div>`;
  }

  // A slow, eased glide to the details (about 1.6 s), after the stage-by-stage light-up has played (about 3.4 s) (owner, 2026-11-27: "a second
  // slower so they have time to look at the graph"), through the page's smooth scroller when it is running.
  // MOTION.glide (motion.js) gives way to the reader: scrolling, a key or a press during the trace cancels it.
  let glidedTo = null;

  // Ties of the chosen tier or company stay strong; the rest fade, so crossing lines stay readable.
  function highlight(keep) {
    if (typeof d3 === "undefined") return;
    S.traced = null;
    unlight();
    d3.selectAll("#vc-flow path.vc-tie").attr("stroke", cssVar("--blue-2"));
    // Faded lines stay readable (owner, 2026-11-26: "make it so that all of these lines are legible"); dotted ties are
    // drawn heavier, since round dots vanish at hairline widths.
    const dot = (x) => (CAP[x.type] ? 1 : 0);
    d3.selectAll("#vc-flow path.vc-tie").attr("stroke-opacity", (x) => (keep(x) ? 1 : 0.4)).attr("stroke-width", (x) => (keep(x) ? 3 : 1.8) + dot(x));
  }
  // Clear then set, so the same message is announced again on a repeat click.
  function announce(t) {
    const el = document.getElementById("vc-status");
    el.textContent = "";
    setTimeout(() => { el.textContent = t; }, 50);
  }
  function tieList(ties, empty = "None recorded in this dataset yet.") {
    return `<ul class="conn">${ties.map((t) => `<li>${esc(name(t.from))} ${esc(phrase(t.type))} ${esc(name(t.to))}${t.as_of ? ` <span class="ticker">(${esc(window.DATES.long(t.as_of))})</span>` : ""}${t.amt ? `. <strong>${esc(amtText(t.amt))}</strong>: ${esc(t.amt.basis || "")}${amtSrc(t.amt)}` : ""}. ${esc(t.description || "")}${src(t.source_url)}${t.source_kind === "secondary" ? ' <span class="conf">· reported (secondary source)</span>' : ""}</li>`).join("") || `<li class="status-note">${esc(empty)}</li>`}</ul>`;
  }

  function showTier(tid, section) {
    const t = V.tiers.find((x) => x.id === tid);
    const p = V.per_tier[tid] || {};
    const list = (arr, f) => (arr && arr.length ? `<ul class="conn">${arr.map(f).join("")}</ul>` : `<p class="status-note">None in the data.</p>`);
    const coLine = (id) => { const c = CO.get(id) || {}; const b = c.engagement_basis || {}; return `<li>${esc(c.name || id)}: ${esc(b.text || "")}${src(b.url)}</li>`; };
    const routes = (p.labs_reached_in_two_steps || []).map((r) => `<li><strong>${esc(r.lab)}</strong>: ${r.routes.map((x) => `${esc(name(x.from))} → ${esc(x.tie)} → ${esc(name(x.via))} → ${esc(x.then)} → ${esc(r.lab)}${src(x.source_url)}`).join("; ")}</li>`);
    const ROUTE = { "US proxy rules apply": ["company under US proxy rules", "companies under US proxy rules"], "US-listed foreign issuer": ["US-listed foreign issuer", "US-listed foreign issuers"], private: ["private company", "private companies"] };
    const routesMix = p.shareholder_routes ? Object.entries(p.shareholder_routes).map(([k, n]) => `${n} ${(ROUTE[k] || [k, k])[n === 1 ? 0 : 1]}`).join(", ") : "";
    const panel = document.getElementById("vc-panel");
    panel.classList.remove("vc-lit", "vc-side", "vc-side-left");
    document.body.classList.remove("vc-side-open", "vc-side-left");
    makeRoom(false);
    const capped = (arr, total, what) => (arr && total && arr.length < total ? `<p class="status-note">The ${arr.length} most recent of ${total} ${what}.</p>` : "");
    const drawn = [...new Set(V.ties.flatMap((x) => [x.from, x.to]))].filter((id) => (CO.get(id) || {}).tier === tid).length;
    const ownLabs = tid === "labs" ? " (this tier's own labs included)" : "";
    // Owner, 2026-11-26: "the headers are hard to find … make this page more clear and obvious why it's of use to
    // the viewer … more pop-open sections … primed for an impact investor". The tier opens with its figures at a
    // glance, then one collapsible section per question an investor brings to it, each headed with its count.
    const labsDirect = p.labs_reached_directly || [];
    const labsTwo = p.labs_reached_in_two_steps || [];
    const filers = p.active_filers || [];
    const stat = (n, label, sub) => `<div class="vc-stat" role="listitem"><span class="vc-stat-n">${n}</span><span class="vc-stat-l">${esc(label)}</span>${sub ? `<span class="vc-stat-s">${esc(sub)}</span>` : ""}</div>`;
    const sec = (id, title, count, body, open) => `<details class="vc-sec" id="${id}"${open ? " open" : ""}><summary><span class="vc-sec-t">${esc(title)}</span>${count != null ? ` <span class="vc-sec-n">${count}</span>` : ""}</summary><div class="vc-sec-b">${body}</div></details>`;
    const askRows = (p.asks_made || []).map((a) => `<tr><td>${esc(a.company)}</td><td class="num">${esc(a.year)}</td><td>${esc(a.title)}</td><td>${src(a.url, "proxy")}</td></tr>`).join("");
    const topics = p.proposal_topics && Object.keys(p.proposal_topics).length ? Object.entries(p.proposal_topics).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li><span>${esc(k)}</span> <span class="vc-sec-n">${n}</span></li>`).join("") : "";
    panel.innerHTML = `
      <p class="eyebrow" style="margin:0 0 4px">Value-chain stage</p>
      <h3 id="vc-panel-h" tabindex="-1" class="vc-tier-h">${esc(t.label)}</h3>
      <p class="vc-tier-what">${esc(t.what_it_is || "")}</p>
      <div class="vc-stats" role="list" aria-label="This stage at a glance">
        ${stat(p.median_support_pct != null ? `${p.median_support_pct}%` : "—", "median support", `${p.support_range ? `range ${p.support_range[0]}–${p.support_range[1]}%; ` : ""}n = ${supportN(p) ?? 0} proposals with recorded votes`)}
        ${stat((p.commitments || []).length, "commitments won", (p.commitments || []).length ? [...new Set(p.commitments.map((c) => c.company))].join(", ") : "none recorded")}
        ${stat((p.deadlines_next_90 || []).length, "filing deadlines in the next 90 days", (p.deadlines_next_90 || []).length ? `first: ${p.deadlines_next_90.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)))[0].name}` : "none")}
        ${stat(labsDirect.length + labsTwo.length, "frontier labs tied to", labsDirect.slice(0, 4).join(", ") + (labsDirect.length > 4 ? ` and ${labsDirect.length - 4} more` : ""))}
      </div>
      <p class="status-note vc-tier-use">Median support: votes for ÷ (for + against), computed by this site; proposals lead-filed by filers critical of ESG are left out. Each section below opens the records and sources.</p>
      <p class="vc-sec-all"><button type="button" class="tool" id="vc-open-all">Open all sections</button></p>
      ${sec("vc-reach", "Frontier labs this stage's companies are tied to", labsDirect.length + labsTwo.length, `
        <p class="status-note">A company at this stage supplies, hosts, distributes, invests in or owns the lab, or does so through one other company. From sourced ties on this map and in Routes to labs${ownLabs}.</p>
        <p><strong>Tied directly:</strong> ${labsDirect.map(esc).join(", ") || "none in the data"}.</p>
        ${routes.length ? `<p><strong>Tied only through another company</strong> (this stage → another company → the lab):</p><ul class="conn">${routes.join("")}</ul>` : ""}
        <p class="status-note">Ties out of this stage: ${p.ties_from_tier ?? 0}; into it: ${p.ties_into_tier ?? 0}. A tie between two companies at the same stage counts both ways.</p>`, true)}
      ${sec("vc-asks", "What investors have already asked here", p.ai_proposals || 0, `
        <p>${plural(p.ai_proposals || 0, "AI proposal")}${p.median_support_pct != null ? `; median support ${p.median_support_pct}% of votes for and against, computed by this site from the recorded figures` : ""}. Commitments won are listed under Commitments won.</p>
        ${topics ? `<p class="vc-sub">By topic</p><ul class="vc-topics">${topics}</ul>` : ""}
        ${askRows ? `<p class="vc-sub">${(p.asks_made || []).length < (p.ai_proposals || 0) ? `The ${(p.asks_made || []).length} most recent of ${p.ai_proposals}` : "All"} proposals</p><div class="table-wrap"><table class="vc-asks-t"><thead><tr><th scope="col">Company</th><th scope="col" class="num">Year</th><th scope="col">Proposal</th><th scope="col">Source</th></tr></thead><tbody>${askRows}</tbody></table></div>` : `<p class="status-note">None in the data.</p>`}`, true)}
      ${sec("vc-commit", "Commitments won", (p.commitments || []).length, `${(p.commitments || []).length ? `<p class="status-note">${plural(p.commitments.length, "promise")} from ${plural(new Set(p.commitments.map((c) => `${c.company}|${c.by}`)).size, "engagement")}. Coverage is uneven: private engagement results come only from investors whose reports this site has read (so far Parnassus Investments); commitments that ended a shareholder proposal come from the proposal records.</p>` : ""}${list(p.commitments, (c) => `<li><strong>${esc(c.company)}</strong>: ${esc(c.promised)} <span class="ticker">${esc(c.by)}</span>${src(c.source_url)}</li>`)}`)}
      ${sec("vc-deadlines", "Proposal filing deadlines in the next 90 days", (p.deadlines_next_90 || []).length, list((p.deadlines_next_90 || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date))), (d) => `<li><strong>${esc(d.name)}</strong>: ${esc(fmtD(d.date))}${src(d.source_url, "proxy")}</li>`))}
      ${sec("vc-who", "Who is already engaging here", null, `
        <p class="status-note">From the site's filer data; each filing, membership and profile is sourced in Network and contacts.</p>
        <p class="vc-sub">Filers${filers.length >= 12 ? " (the 12 most active)" : ""}</p>${list(filers, (x) => `<li>${esc(x.name)} <span class="ticker">${plural(x.proposals, "proposal")}</span></li>`)}
        <p class="vc-sub">Coalitions</p>${list(p.coalitions, (c) => `<li>${esc(c.name)} <span class="ticker">${plural(c.members_active_here, "member")} active here</span></li>`)}
        <p class="vc-sub">People on file</p>${list(p.people, (x) => `<li>${esc(x.name)} <span class="ticker">${esc(x.org)}</span></li>`)}`)}
      ${sec("vc-engagements", "Engagements an investor has reported here", (p.investor_engagements || []).length, list(p.investor_engagements, coLine))}
      ${sec("vc-safety", "AI safety commitments signed here", (p.safety_commitments || []).length, list(p.safety_commitments, coLine))}
      ${sec("vc-routes", "How shareholders can reach these companies", null, `
        <p><strong>Shareholder routes:</strong> ${routesMix ? esc(routesMix) : "not recorded"}.</p>
        <p>How each fund family voted on these proposals: Proposals › Every AI proposal › Fund family votes.</p>`)}
      <p class="status-note">${drawn} of these companies have a sourced tie and appear in the map above. Not a recommendation.</p>`;
    const all = document.getElementById("vc-open-all");
    all.addEventListener("click", () => {
      const secs = [...panel.querySelectorAll("details.vc-sec")];
      const open = !secs.every((d) => d.open);
      secs.forEach((d) => { d.open = open; });
      all.textContent = open ? "Close all sections" : "Open all sections";
    });
    if (section) { const d = document.getElementById(section); if (d && d.tagName === "DETAILS") d.open = true; }
    highlight((x) => (CO.get(x.from) || {}).tier === tid || (CO.get(x.to) || {}).tier === tid);
    announce(`${t.label}: details below the chart.`);
    document.querySelectorAll(".vc-tiers .chip[data-tier]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tier === tid)));
    const sel = section && document.querySelector(`#${section} > summary`);
    const target = sel || document.getElementById("vc-panel-h");
    target.focus({ preventScroll: true });
    window.MOTION.glide(target, { block: "start" });
  }

  function showCompany(id) {
    // The company view below follows the company chosen in the chart.
    if (document.querySelector("#vc-company .vc-cv")) drawCompany(id);
    const c = CO.get(id) || {};
    const outs = V.ties.filter((t) => t.from === id);
    const ins = V.ties.filter((t) => t.to === id);
    const panel = document.getElementById("vc-panel");
    panel.innerHTML = `
      <button type="button" class="net-close vc-side-close" aria-label="Close the details and clear the trace">Close ×</button>
      <p class="eyebrow" style="margin:0 0 4px">${esc(window.ROLES ? window.ROLES.label(window.ROLES.roleOf(c)) : tierLabel(c.tier))}${window.ROLES && window.ROLES.alsoOf(c).length ? ` · also ${esc(window.ROLES.alsoOf(c).map(window.ROLES.label).join(", "))}` : ""}</p>
      <h3 id="vc-panel-h" tabindex="-1" class="vc-find-h"><input id="vc-co-find" class="vc-co-find" type="search" list="vc-co-list" value="${esc(c.name || id)}" aria-label="Company shown; type another company's name to look it up" placeholder="Type a company name" autocomplete="off" spellcheck="false"></h3>
      <datalist id="vc-co-list">${[...new Set(V.ties.flatMap((t) => [t.from, t.to]))].map(name).sort((a, b) => a.localeCompare(b)).map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
      <p class="ticker vc-find-hint">Type in the box to look up another company.</p>
      ${valOf(id) ? `<p><strong>Circle size, market value:</strong> ${esc(valText(valOf(id)))}${valOf(id).note ? ` <span class="ticker">${esc(valOf(id).note)}</span>` : ""}${valOf(id).source_url ? src(valOf(id).source_url) : ""}${valOf(id).source_name ? ` <span class="ticker">${esc(valOf(id).source_name)}</span>` : ""}</p>` : "<p><strong>Circle size, market value:</strong> no figure found yet, so its circle is small and hollow.</p>"}
      ${revOf(id) && revOf(id).usd_bn != null ? `<p><strong>Annual revenue:</strong> ${esc(revText(revOf(id)))}${revOf(id).note ? ` <span class="ticker">${esc(revOf(id).note)}</span>` : ""}${revOf(id).source_url ? src(revOf(id).source_url) : ""}</p>` : ""}
      ${SIZE.has(id) ? `<p><strong>Market position:</strong> ${esc(sizeText(SIZE.get(id)))}${src(SIZE.get(id).source_url)}</p>` : ""}
      ${powerHtml(id)}
      <h4 class="vc-sub">Its customers: what ${esc(c.name || id)} supplies, makes or owns (${outs.length})</h4>${tieList(outs, `No tie from ${c.name || id} to another company is recorded in this dataset yet.`)}
      <h4 class="vc-sub">Its suppliers: who supplies, makes for or owns ${esc(c.name || id)} (${ins.length})</h4>${tieList(ins, `No supplier, manufacturer or owner of ${c.name || id} is recorded in this dataset yet; that is a gap in the data, not a finding that none exists.`)}
      ${c.ticker && window.LENS_CTX && window.LENS_CTX.hasCompany && window.LENS_CTX.hasCompany(c.ticker) ? `<button type="button" class="chip" id="vc-open-co">Open company profile</button>` : ""}`;
    const b = document.getElementById("vc-open-co");
    if (b) b.addEventListener("click", () => window.LENS_CTX.openCompany(c.ticker));
    const n = traceCompany(id);
    announce(`${c.name || id}: its own ${plural(S.directN || 0, "tie")} drawn in full, orange for who sells to it and blue for who buys from it; ${plural(Math.max(0, n - (S.directN || 0)), "onward tie")} of its suppliers and customers drawn pale, which may not involve ${c.name || id}. Details are in the panel beside the chart; tap empty chart space or press Escape to clear.`);
    const h = document.getElementById("vc-panel-h");
    // The panel opens on the side away from the company, so the company and its ties stay in view (owner,
    // 2026-12-15: "if you click on things far to the right, the popups are on the left, and vice versa").
    // The side comes from the company's place in the whole drawing, which does not move when the band
    // narrows or scrolls. Phones ignore it: there the panel is a sheet along the bottom.
    // #vc-flow is the element that scrolls sideways (the band around it only narrows).
    const sc = document.getElementById("vc-flow"), g =[...document.querySelectorAll("#vc-flow g.vc-co")].find((n) => d3.select(n).datum()[0] === id);
    const svg = document.querySelector("#vc-flow svg");
    let left = false;
    if (g && svg) {
      const r = g.getBoundingClientRect(), s = svg.getBoundingClientRect();
      left = r.left + r.width / 2 > s.left + s.width / 2;
    }
    panel.classList.add("vc-side");
    panel.classList.toggle("vc-side-left", left);
    document.body.classList.add("vc-side-open");
    makeRoom(true);
    document.body.classList.toggle("vc-side-left", left);
    panel.scrollTop = 0;
    placeSide();
    // Keep the clicked company in view in the narrowed chart: show the chart's far end on the company's side.
    requestAnimationFrame(() => {
      if (!sc || !g) return;
      sc.scrollLeft = left ? sc.scrollWidth : 0;
      const r = g.getBoundingClientRect(), b = sc.getBoundingClientRect();
      if (r.left < b.left + 40 || r.right > b.right - 40) sc.scrollLeft += r.left - b.left - b.width / 2;
    });
    h.focus({ preventScroll: true });
    panel.querySelector(".vc-side-close").addEventListener("click", () => { trace(null); closeSide(); });
    // The company name is also a search box (user feedback, 2026-12-14: "type other companies and look them up
    // there"). A full name, or the start of exactly one name, opens that company; the trace moves with it.
    const find = document.getElementById("vc-co-find");
    const ids = [...new Set(V.ties.flatMap((t) => [t.from, t.to]))];
    const lookup = (q, loose) => {
      const v = q.trim().toLowerCase();
      if (!v) return null;
      const exact = ids.find((k) => name(k).toLowerCase() === v);
      if (exact || !loose) return exact || null;
      const starts = ids.filter((k) => name(k).toLowerCase().startsWith(v));
      if (starts.length === 1) return starts[0];
      const has = ids.filter((k) => name(k).toLowerCase().includes(v));
      return has.length === 1 ? has[0] : null;
    };
    const go = (k) => { if (k && k !== id) { showCompany(k); document.getElementById("vc-co-find").focus({ preventScroll: true }); } };
    find.addEventListener("focus", () => find.select());
    find.addEventListener("input", () => go(lookup(find.value, false))); // picking from the list fills in a full name
    find.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); const k = lookup(find.value, true); if (k) go(k); else announce(`No single company matches "${find.value}". Keep typing or pick one from the list.`); }
      if (e.key === "Escape") { find.value = c.name || id; }
    });
    find.addEventListener("blur", () => { if (!lookup(find.value, false)) find.value = c.name || id; });
    glidedTo = id;
  }

  function drawTieTable() {
    const rows = [...V.ties].sort((a, b) => a.type.localeCompare(b.type) || name(a.from).localeCompare(name(b.from)))
      .map((t) => `<tr><td><button type="button" class="linklike" data-co="${esc(t.from)}">${esc(name(t.from))}</button></td><td>${esc(phrase(t.type))}</td><td><button type="button" class="linklike" data-co="${esc(t.to)}">${esc(name(t.to))}</button></td><td>${t.amt ? `${esc(amtText(t.amt))}. ${esc(t.amt.basis || "")}${amtSrc(t.amt)}` : t.amtNote ? `<span class="ticker">${esc(t.amtNote)}</span>` : ""}</td><td class="nowrap">${esc(t.as_of || "")}</td><td>${src(t.source_url)}${t.source_kind === "secondary" ? ' <span class="conf">· reported (secondary source)</span>' : ""}</td></tr>`).join("");
    document.getElementById("vc-ties").innerHTML = `<table><thead><tr><th scope="col">From</th><th scope="col">Tie</th><th scope="col">To</th><th scope="col">Share of revenue or deal</th><th scope="col">As of</th><th scope="col">Source</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  // Stage figures that bear on a decision (module audit, 2026-11-27): support and its trend, commitments won,
  // filing deadlines in the next 90 days and frontier labs reached. Counts of why a company is in this dataset, and
  // row counts, are left out.
  const fmtD = (iso) => (window.DATES ? window.DATES.long(iso) : iso);
  const supportText = (p) => (p.median_support_pct == null ? "no recorded votes"
    : `${p.median_support_pct}%${p.support_range ? ` (range ${p.support_range[0]}–${p.support_range[1]}%)` : ""}`);
  const supportN = (p) => ((p.median_support_base || {}).with_recorded_support ?? null);
  // Median support by meeting year as a small line; the first and last years are labelled.
  function trendSvg(p) {
    const ys = Object.entries(p.support_by_year || {}).filter(([, v]) => v && v.median != null).sort((a, b) => a[0] - b[0]);
    if (ys.length < 2) return `<span class="ticker">fewer than two years</span>`;
    const W = 120, H = 30, max = Math.max(40, ...ys.map(([, v]) => v.median));
    const x = (i) => 4 + (i * (W - 8)) / (ys.length - 1), y = (m) => H - 4 - (m / max) * (H - 8);
    const d = ys.map(([, v], i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v.median).toFixed(1)}`).join("");
    const a = ys[0], b = ys[ys.length - 1];
    const label = `Median support by year: ${ys.map(([yr, v]) => `${yr} ${v.median}% (n = ${v.n})`).join("; ")}`;
    return `<span class="vc-trend"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title><path d="${d}" fill="none" stroke="${cssVar("--blue-1")}" stroke-width="2"/>${ys.map(([, v], i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v.median).toFixed(1)}" r="2.4" fill="${cssVar("--blue-1")}"/>`).join("")}</svg><span class="ticker">${esc(a[0])} ${a[1].median}% → ${esc(b[0])} ${b[1].median}%</span></span>`;
  }

  // Engagement map: tier × engagement type. Shade by count within each column; numbers always printed.
  // Only true totals. asks_made, active_filers, coalitions and people are capped lists in the data (e.g. the
  // first 12), so they are listed in the tier panel, never counted here.
  function drawHeat() {
    const tiers = V.tiers.slice().sort((a, b) => a.order - b.order);
    const btn = (t, sec, text, label) => `<button type="button" class="linklike" data-tier="${t.id}" data-sec="${sec}" aria-label="${esc(`${t.label}: ${label}`)}">${text}</button>`;
    const rows = tiers.map((t) => {
      const p = V.per_tier[t.id] || {};
      const n = supportN(p);
      const dl = (p.deadlines_next_90 || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const com = p.commitments || [];
      const labs = (p.labs_reached_directly || []).length + (p.labs_reached_in_two_steps || []).length;
      return `<tr><th scope="row" class="sticky-col"><button type="button" class="linklike" data-tier="${t.id}">${esc(t.label)}</button></th>
        <td class="num">${p.ai_proposals ? btn(t, "vc-asks", String(p.ai_proposals_primary ?? p.ai_proposals), `${p.ai_proposals_primary ?? p.ai_proposals} AI proposals at companies whose main stage this is`) : "0"}${p.ai_proposals_primary != null && p.ai_proposals > p.ai_proposals_primary ? `<div class="ticker">${p.ai_proposals} counting companies also active here</div>` : ""}</td>
        <td>${esc(supportText(p))}${n != null ? `<div class="ticker">n = ${n} with recorded votes</div>` : ""}</td>
        <td>${trendSvg(p)}</td>
        <td>${com.length ? btn(t, "vc-commit", `${com.length}`, `${com.length} commitments won`) + `<div class="ticker">${esc([...new Set(com.map((c) => c.company))].join(", "))}</div>` : `<span class="ticker">none recorded</span>`}</td>
        <td>${dl.length ? btn(t, "vc-deadlines", esc(`${dl[0].name}, ${fmtD(dl[0].date)}`), "next filing deadlines") + (dl.length > 1 ? `<div class="ticker">and ${dl.length - 1} more</div>` : "") : `<span class="ticker">none in 90 days</span>`}</td>
        <td class="num">${labs ? btn(t, "vc-reach", String(labs), `${labs} frontier labs reached`) : "0"}</td></tr>`;
    }).join("");
    document.getElementById("vc-heat").innerHTML = `<table class="vc-heat vc-stage-t"><caption class="visually-hidden">Engagement record by value-chain stage</caption><thead><tr>
      <th scope="col" class="sticky-col">Stage</th><th scope="col" class="num">AI proposals</th><th scope="col">Median support</th><th scope="col">Support by year</th><th scope="col">Commitments won</th><th scope="col">Next filing deadline</th><th scope="col" class="num">Frontier labs tied to</th></tr></thead>
      <tbody>${rows}</tbody>${(() => { const tot = tiers.reduce((n, t) => n + ((V.per_tier[t.id] || {}).ai_proposals_primary || 0), 0); return tot ? `<tfoot><tr><th scope="row" class="sticky-col">All stages</th><td class="num">${tot}</td><td colspan="5" class="ticker">Each proposal counted once, at its company's main stage. The smaller figures count a proposal again at every stage where its company also works: Alphabet, Amazon, Microsoft and Meta sit in up to five stages.</td></tr></tfoot>` : ""; })()}</table>`;
  }

  // Owner, 2026-11-26: "why did you not include all of the frontier labs, including Google DeepMind … check all data
  // for other companies in this value chain". The map now also draws the sourced company → lab ties from Lab pathways
  // (data/pathways.json), and the labs and companies they name, matched to data/companies.json by ticker or name.
  // Pathways tie types become the map's: chip supplier → supplies chips; cloud/compute provider → provides compute
  // to; distribution partner → distributes models; equity stake, parent company, board seat → owns or invests in;
  // revenue share/commercial agreement → commercial agreement with.
  const PW_TYPE = { "chip supplier": "supplies chips", "cloud/compute provider": "provides compute to", "distribution partner": "distributes models", "equity stake": "owns or invests in", "parent company": "owns or invests in", "board seat or observer": "owns or invests in", "revenue share/commercial agreement": "commercial agreement with" };
  // Companies named only in Lab pathways, placed by this site's reading of their main role.
  const PW_ROLE = { mu: "chips", asml: "chips", tsm: "chips", intc: "chips", dell: "chips", snow: "compute" };
  function mergeLabTies() {
    const P = (typeof DATA !== "undefined" && DATA.pathways) || null;
    if (!P || !P.ties || V._merged) return;
    V._merged = true;
    const all = [...CO.values()];
    const byTicker = new Map(all.filter((c) => c.ticker).map((c) => [String(c.ticker).split(/\s*\/\s*/).pop().toUpperCase(), c.id]));
    all.filter((c) => c.ticker).forEach((c) => String(c.ticker).split(/\s*\/\s*/).forEach((t) => byTicker.set(t.toUpperCase(), c.id)));
    const byName = new Map(all.map((c) => [String(c.name).toLowerCase(), c.id]));
    const idMap = new Map();
    (P.public_companies || []).forEach((pc) => {
      const tick = String(pc.ticker || "").split(/\s*\/\s*/).map((t) => t.toUpperCase());
      const hit = tick.map((t) => byTicker.get(t)).find(Boolean) || byName.get(String(pc.name).toLowerCase());
      if (hit) idMap.set(pc.id, hit);
      else { const id = "pw-" + pc.id; CO.set(id, { id, name: pc.name, ticker: pc.ticker, tier: PW_ROLE[pc.id] || "deployers", sectors: ["enterprise AI"], from_pathways: true }); idMap.set(pc.id, id); }
    });
    (P.labs || []).forEach((l) => {
      const hit = byName.get(String(l.name).toLowerCase());
      if (hit) idMap.set(l.id, hit);
      else { const id = "lab-" + l.id; CO.set(id, { id, name: l.name, tier: "labs", from_pathways: true }); idMap.set(l.id, id); }
    });
    const seen = new Set(V.ties.map((t) => `${t.from}|${t.to}|${t.type}`));
    P.ties.forEach((t) => {
      const from = idMap.get(t.from), to = idMap.get(t.to), type = PW_TYPE[t.type] || t.type;
      if (!from || !to || from === to) return;
      const k = `${from}|${to}|${type}`;
      if (seen.has(k)) return;
      seen.add(k);
      V.ties.push({ from, to, type, as_of: t.as_of, description: t.description, source_url: t.source_url, from_pathways: true });
    });
  }

  // Size and weight (owner, 2026-11-28: circle size should show market share and line thickness the share of business,
  // said in the key). From data/graph.json: companies' size (a market share, sized only against peers measured the
  // same way) and ties' revenue_share (share of the supplier's revenue from that customer, from the supplier's own
  // filing). Deals are shown in words, never as thickness. Without a figure, a circle is hollow and a line thin.
  let SIZE = new Map(), PEER = new Map();
  const peerKey = (z) => [z.measure, z.segment, z.year, z.source_kind].join("|");
  function joinFigures(G) {
    SIZE = new Map(); PEER = new Map();
    if (!G || !G.nodes) return;
    const byTicker = new Map([...CO.values()].filter((c) => c.ticker).map((c) => [String(c.ticker), c.id]));
    const idOf = (nid) => { const n = G.nodes.find((x) => x.id === nid); if (!n) return null; const t = n.ticker || String(n.id).replace(/^(co|lab)-/, ""); return byTicker.get(String(t)) || (CO.has(t) ? t : null); };
    const groups = new Map();
    G.nodes.filter((n) => n.size && n.size.value != null).forEach((n) => {
      const id = idOf(n.id); if (!id) return;
      SIZE.set(id, n.size);
      const k = peerKey(n.size); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(id);
    });
    groups.forEach((ids, k) => { if (ids.length > 1) { const max = Math.max(...ids.map((i) => SIZE.get(i).value)); ids.forEach((i) => PEER.set(i, { k, max, n: ids.length })); } });
    G.edges.filter((e) => e.revenue_share || e.deal).forEach((e) => {
      const a = idOf(e.source), b = idOf(e.target); if (!a || !b) return;
      const t = V.ties.find((x) => x.from === a && x.to === b && x.type === e.type) || V.ties.find((x) => x.from === a && x.to === b);
      if (!t) return;
      if (e.revenue_share) t.share = e.revenue_share;
      if (e.deal) t.deal = e.deal;
    });
  }
  function joinAmounts(A) {
    if (!A || !A.ties) return;
    A.ties.forEach((a) => {
      const type = PW_TYPE[a.type] || a.type;
      const t = V.ties.find((x) => x.from === a.from && x.to === a.to && x.type === type) || V.ties.find((x) => x.from === a.from && x.to === a.to);
      if (!t) return;
      if (a.usd_bn_per_year != null && a.usd_bn_per_year > 0) t.amt = a;
      else if (a.note) t.amtNote = a.note;
    });
  }

  // Circle size = market value in US dollars on one scale (data/value_chain_values.json; owner, 2026-12-09: size should
  // show power in the market). Listed companies: market capitalization at one close, filled solid. Private labs: the
  // valuation from their latest funding round or merger, filled pale and labelled as an estimate. In-house units with
  // no separate value draw dashed; no figure draws small and hollow. Annual revenue (data/value_chain_sizes.json) is
  // shown in each company's details.
  let REV = new Map(), VAL = new Map(), VAL_MAX = 1;
  const revOf = (id) => REV.get(id);
  const valOf = (id) => VAL.get(id);
  const INHOUSE = "in-house unit, no separate figure";
  const isEst = (z) => z && z.basis !== "reported" && z.basis !== "converted";
  const valEst = (z) => z && z.usd_bn != null && z.kind !== "market capitalization";
  const rOf = (id) => { const z = valOf(id); if (!z) return 4.5; if (z.usd_bn == null) return z.kind === INHOUSE ? 4 : 3; return 3.5 + 19 * Math.sqrt(z.usd_bn / VAL_MAX); };
  const money1 = (v) => (v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 2)} trillion` : v >= 1 ? `$${v >= 100 ? Math.round(v) : v.toFixed(1)} billion` : `$${Math.round(v * 1000)} million`);
  const revText = (z) => {
    if (z.usd_bn == null) return z.kind === INHOUSE ? "no separate revenue figure; it is a unit inside its parent company" : "no revenue reported";
    const what = z.kind === "annualized run-rate" ? "annualized revenue (run-rate)" : "annual revenue";
    return `${isEst(z) ? "about " : ""}${money1(z.usd_bn)} ${what}, ${z.period}${z.original ? ` (${z.original}, converted to US dollars${z.fx_note ? ` at ${z.fx_note}` : ""})` : ""}${isEst(z) ? ". This is an estimate, not a figure the company has reported" : ""}`;
  };
  const valText = (z) => {
    if (z.usd_bn == null) return z.kind === INHOUSE ? "no separate value; it is a unit inside its parent company" : "no valuation reported";
    if (z.kind === "market capitalization") return `worth ${money1(z.usd_bn)} on the stock market (market capitalization, ${z.as_of})`;
    const how = z.kind === "merger valuation" ? "in its merger" : "in its latest funding round";
    return `valued at about ${money1(z.usd_bn)} ${how} (${z.as_of}). This is an estimate: a price agreed by a few private investors, not a market price`;
  };
  function joinRevenue(R) {
    REV = new Map(Object.entries((R && R.sizes) || {}));
  }
  // Row order inside each column (owner, 2026-12-09: "optimize for line simplicity … the biggest market share players
// kind of near the top"). Start from market value, largest first, then run barycenter sweeps: each company moves
// toward the average height of the companies it is tied to, with a light pull back toward its value rank. Keep
// whichever order has the fewest crossing lines, so value order wins ties.
function orderColumns(cols) {
  const colOf = new Map();
  cols.forEach((c, i) => c.ids.forEach((id) => colOf.set(id, i)));
  const edges = V.ties.filter((t) => colOf.has(t.from) && colOf.has(t.to) && colOf.get(t.from) !== colOf.get(t.to));
  const nbr = new Map();
  edges.forEach((t) => { (nbr.get(t.from) || nbr.set(t.from, []).get(t.from)).push(t.to); (nbr.get(t.to) || nbr.set(t.to, []).get(t.to)).push(t.from); });
  const valRank = new Map();
  cols.forEach((c) => c.ids.forEach((id, j) => valRank.set(id, c.ids.length > 1 ? j / (c.ids.length - 1) : 0.5)));
  const place = () => { const m = new Map(); cols.forEach((c) => c.ids.forEach((id, j) => m.set(id, c.ids.length > 1 ? j / (c.ids.length - 1) : 0.5))); return m; };
  const crossings = () => {
    const y = place();
    const by = new Map();
    edges.forEach((t) => { const a = colOf.get(t.from), b = colOf.get(t.to); const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      const e = a < b ? [y.get(t.from), y.get(t.to)] : [y.get(t.to), y.get(t.from)]; (by.get(k) || by.set(k, []).get(k)).push(e); });
    let n = 0;
    by.forEach((es) => { for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) if ((es[i][0] - es[j][0]) * (es[i][1] - es[j][1]) < 0) n++; });
    return n;
  };
  let best = cols.map((c) => c.ids.slice()), bestN = crossings();
  for (let pass = 0; pass < 8; pass++) {
    const order = pass % 2 ? cols.slice().reverse() : cols;
    for (const c of order) {
      const y = place();
      const key = new Map(c.ids.map((id) => { const ns = nbr.get(id) || []; const bary = ns.length ? ns.reduce((s, n) => s + y.get(n), 0) / ns.length : y.get(id); return [id, 0.8 * bary + 0.2 * valRank.get(id)]; }));
      c.ids.sort((a, b) => key.get(a) - key.get(b));
    }
    const n = crossings();
    if (n < bestN) { bestN = n; best = cols.map((c) => c.ids.slice()); }
  }
  cols.forEach((c, i) => { c.ids = best[i]; });
  window.__vcCross = bestN;
}
function joinValue(M) {
    VAL = new Map(Object.entries((M && M.values) || {}));
    VAL_MAX = Math.max(1, ...[...VAL.values()].map((z) => z.usd_bn || 0));
  }
  // Line width: estimated US dollars a year flowing through a supply tie, on one square-root scale for every line
  // (owner, 2026-11-28: "there should be a scale ... the thickness indicates how much supply each company gets from
  // where"). From data/value_chain_amounts.json: disclosed amounts, revenue share times the supplier's revenue, or a
  // contract's value over its term. No sourced amount: a hairline in the tie type's dash.
  const W_MIN = 1.2, W_K = 2.1, W_MAX = 18;
  const wBn = (bn) => Math.min(W_MAX, W_MIN + W_K * Math.sqrt(bn));
  const wOf = (t) => (t.amt ? wBn(t.amt.usd_bn_per_year) : W_MIN);
  // A rough estimate (owner, 2026-12-09: a hairline read as "small" when the size was only unknown) keeps its width
  // but draws paler, so readers can tell a guess from a figure.
  const ROUGH = (a) => a && a.method === "rough estimate";
  const opOf = (t) => (!t.amt ? 0.6 : ROUGH(t.amt) ? 0.38 : 0.8);
  // Direction (owner, 2026-11-28: "a way to indicate which way the flow of services or products goes"): every tie
  // runs from supplier to customer (for ownership, owner to company), so an arrowhead sits where the line meets the
  // customer, just outside its circle. One marker per arrow size and circle size; it takes the line's colour.
  const arrowMade = new Set();
  // `traced`: the picked company's own ties get a head well wider than the line, so the direction reads on a thick
  // orange or blue line (user feedback, 2026-12-14: "make sure the arrows are going in a correct intuitive way").
  function arrowFor(defs, t, traced) {
    const w = traced ? Math.max(wOf(t), 3.2) : wOf(t);
    const size = Math.round(traced ? Math.min(30, Math.max(14, w * 2 + 8)) : Math.min(18, Math.max(7, w * 1.1 + 4)));
    const r = Math.round(rOf(t.to) + 2);
    const id = `vc-arr-${size}-${r}`;
    if (!arrowMade.has(id)) {
      arrowMade.add(id);
      defs.append("marker").attr("id", id).attr("viewBox", "0 0 10 10").attr("markerUnits", "userSpaceOnUse")
        .attr("markerWidth", size).attr("markerHeight", size).attr("refX", 10 + (r / size) * 10).attr("refY", 5).attr("orient", "auto")
        .append("path").attr("d", "M0,0.5 L10,5 L0,9.5 Z").attr("fill", "context-stroke").attr("stroke", "none");
    }
    return `url(#${id})`;
  }
  // A tie's dash pattern grows with its width, so the type of tie still reads on a thick line.
  const dashOf = (t) => { const d = DASH[t.type]; if (!d) return null; const k = Math.max(1, wOf(t) / 2.5); return d.split(" ").map((x) => +(x * k).toFixed(1)).join(" "); };
  const money = (bn) => (bn >= 10 ? `$${Math.round(bn)} billion` : bn >= 1 ? `$${Number(bn.toFixed(1))} billion` : `$${Math.round(bn * 1000)} million`);
  const amtText = (a) => ROUGH(a) ? `roughly ${money(a.usd_bn_per_year)} a year (rough estimate)` : `about ${money(a.usd_bn_per_year)} a year${a.method === "computed from share" ? " (modelled estimate)" : a.method === "reported estimate" || a.source_kind === "secondary" ? " (reported estimate)" : ""}`;
  const amtSrc = (a) => (a.sources || []).map((x) => src(x.url)).join("");
  const sizeText = (z) => `${z.value}${z.unit === "%" ? "%" : ` ${z.unit}`} ${z.measure}${z.segment ? `, ${z.segment}` : ""}, ${z.year}${z.period ? ` (${z.period})` : ""}${z.source_kind === "research firm estimate" ? " (an estimate by a research firm)" : ""}`;
  // Company view (moved from the Visual lab to this tab, owner 2026-12-12; first asked, 2026-12-12: "what is the desired data an investor could find ... who's connected
  // and supplying to whom and who else they compete with"). One company in the middle: its suppliers on the left and
  // customers on the right, each bar sized by estimated dollars a year through the tie; owners and holdings under it;
  // its competitors at the same stage below, by market value, with the customers and suppliers they share.
  function drawCompany(pick) {
    const box = document.getElementById("vc-company");
    const M = window.VC_MODEL;
    if (!box || !M) return;
    const a = (u) => src(u).trim();
    const tied = [...new Set(M.ties.flatMap((t) => [t.from, t.to]))].filter((id) => M.co(id));
    const short = (id) => String(M.name(id)).replace(/\s*\(.*\)\s*$/, "");
    const roleLabel = (id) => (window.ROLES ? window.ROLES.label(M.roleOf(id)) : "") || "";
    const byStage = new Map();
    tied.forEach((id) => { const k = roleLabel(id) || "Other"; if (!byStage.has(k)) byStage.set(k, []); byStage.get(k).push(id); });
    const order = (window.ROLES ? window.ROLES.list.map((x) => x.label) : []).filter((k) => byStage.has(k)).concat([...byStage.keys()].filter((k) => !(window.ROLES && window.ROLES.list.some((x) => x.label === k))));
    const id = pick && tied.includes(pick) ? pick : tied.includes("microsoft") ? "microsoft" : tied[0];
    const ins = M.ties.filter((t) => t.to === id), outs = M.ties.filter((t) => t.from === id);
    const own = (t) => t.type === M.OWNS;
    const usd = (b) => (b >= 1000 ? `$${(b / 1000).toFixed(2)} trillion` : M.money(b));
    // Which side sells depends on the kind of tie: in supply ties the first company sells to the second; in "distributes
    // models" the distributor (first) buys the lab's models (second); a commercial agreement does not say who pays whom,
    // so those are listed apart rather than guessed.
    const otherOf = (t) => (t.from === id ? t.to : t.from);
    const sellerOf = (t) => (t.type === "distributes models" ? t.to : t.from);
    const mutual = (t) => t.type === M.DEAL;
    const rel = [...ins, ...outs].filter((t) => !own(t));
    const sup = rel.filter((t) => !mutual(t) && sellerOf(t) !== id), cus = rel.filter((t) => !mutual(t) && sellerOf(t) === id), deals = rel.filter(mutual);
    const owners = ins.filter(own), holds = outs.filter(own);
    const bn = (t) => (t.amt && t.amt.usd_bn_per_year) || 0;
    const top = Math.max(1, ...rel.map(bn));
    const sortT = (a, b) => bn(b) - bn(a) || short(otherOf(a)).localeCompare(short(otherOf(b)));
    const row = (t, other) => {
      const v = bn(t), w = v ? Math.max(3, Math.round((Math.sqrt(v) / Math.sqrt(top)) * 100)) : 0;
      const amt = t.amt ? esc(M.amtText(t.amt)) : "no dollar figure disclosed";
      return `<li class="vc-cv-row"><button type="button" class="linklike" data-cv-co="${esc(other)}">${esc(short(other))}</button>
        <span class="vc-cv-type">${esc(t.type)}</span>
        <span class="vc-cv-bar${t.amt && M.isRough(t.amt) ? " rough" : ""}" style="--w:${w}%"${v ? "" : ' data-none="1"'}></span>
        <span class="vc-cv-amt">${amt}${t.source_url ? ` ${a(t.source_url)}` : ""}</span></li>`;
    };
    const list = (ts, empty) => ts.length ? `<ol class="vc-cv-list">${ts.slice().sort(sortT).map((t) => row(t, otherOf(t))).join("")}</ol>` : `<p class="note">${empty}</p>`;
    const val = M.val(id), rev = M.rev(id), mc = M.mainCustomer(id);
    // Competitors: the same main stage, by market value; for each, the customers and suppliers it shares with this company.
    const stage = roleLabel(id);
    const mine = new Set(rel.map(otherOf));
    const peers = (byStage.get(stage) || []).map((p) => {
      const pt = M.ties.filter((t) => !own(t) && (t.from === p || t.to === p)).map((t) => (t.from === p ? t.to : t.from));
      return { p, v: (M.val(p) && M.val(p).usd_bn) || 0, shared: [...new Set(pt.filter((x) => mine.has(x) && x !== id))] };
    }).sort((x, y) => y.v - x.v);
    const vmax = Math.max(1, ...peers.map((x) => x.v));
    const peerRow = (x) => `<li class="vc-cv-peer${x.p === id ? " me" : ""}"><button type="button" class="linklike" data-cv-co="${esc(x.p)}">${esc(short(x.p))}</button>
      <span class="vc-cv-bar" style="--w:${x.v ? Math.max(2, Math.round((x.v / vmax) * 100)) : 0}%"${x.v ? "" : ' data-none="1"'}></span>
      <span class="vc-cv-amt">${x.v ? esc(usd(x.v)) : "no value found"}${x.p !== id && x.shared.length ? ` · shares ${x.shared.length} ${x.shared.length === 1 ? "partner" : "partners"}: ${esc(x.shared.slice(0, 3).map(short).join(", "))}${x.shared.length > 3 ? "…" : ""}` : ""}</span></li>`;
    box.innerHTML = `
      ${window.figHead("Suppliers, customers and competitors of the selected company", "Pick a company, or click one in the chart above, to see the companies that sell to it and the companies that buy from it. Bars show estimated US dollars a year through each tie, on one scale for this company (pale bars are rough estimates; no bar means no figure was disclosed). Below: the other companies at the same stage, by market value, and which of this company's suppliers and customers they also deal with. Click any name to move to it.")}
      <label class="vc-cv-pick">Company <select id="vc-cv-sel">${order.map((k) => `<optgroup label="${esc(k)}">${byStage.get(k).slice().sort((x, y) => short(x).localeCompare(short(y))).map((c) => `<option value="${esc(c)}"${c === id ? " selected" : ""}>${esc(short(c))}</option>`).join("")}</optgroup>`).join("")}</select></label>
      <div class="vc-cv">
        <section class="vc-cv-side"><h4>Sells to ${esc(short(id))} <span class="ticker">${sup.length}</span></h4>${list(sup, "No supplier recorded in this dataset yet; that is a gap in the data, not a finding that none exists.")}</section>
        <section class="vc-cv-mid" aria-live="polite">
          <p class="eyebrow">${esc(stage)}</p><h3>${esc(short(id))}</h3>
          ${val && val.usd_bn != null ? `<p class="vc-cv-big">${esc(usd(val.usd_bn))}</p>` : ""}
          ${val ? `<p class="vc-cv-fact">${esc(M.valText(val))}${val.source_url ? ` ${a(val.source_url)}` : ""}</p>` : `<p class="note">No market value found.</p>`}
          ${rev ? `<p class="vc-cv-fact">Revenue: ${esc(M.revText(rev))}${rev.source_url ? ` ${a(rev.source_url)}` : ""}</p>` : ""}
          ${mc ? `<p class="vc-cv-fact">Biggest customer: ${esc(mc.counterparty_label || "unnamed")}, ${esc(mc.share_pct)}% of ${esc(mc.measure || "revenue")} (${esc(mc.period || "")})${mc.source_url ? ` ${a(mc.source_url)}` : ""}</p>` : ""}
          ${owners.length ? `<p class="vc-cv-own"><span class="ticker">Owned or funded by</span> ${owners.map((t) => `<button type="button" class="linklike" data-cv-co="${esc(t.from)}">${esc(short(t.from))}</button>`).join(", ")}</p>` : ""}
          ${holds.length ? `<p class="vc-cv-own"><span class="ticker">Owns or funds</span> ${holds.map((t) => `<button type="button" class="linklike" data-cv-co="${esc(t.to)}">${esc(short(t.to))}</button>`).join(", ")}</p>` : ""}
        </section>
        <section class="vc-cv-side"><h4>Buys from ${esc(short(id))} <span class="ticker">${cus.length}</span></h4>${list(cus, "No customer recorded in this dataset yet; that is a gap in the data, not a finding that none exists.")}
          ${deals.length ? `<h4 class="vc-cv-deals">Partnerships <span class="ticker">${deals.length}, who pays whom not stated</span></h4>${list(deals, "")}` : ""}</section>
      </div>
      <section class="vc-cv-peers"><h4>Competes at the same stage: ${esc(stage)} <span class="ticker">${peers.length} companies, by market value</span></h4><ol class="vc-cv-list">${peers.map(peerRow).join("")}</ol>
      <p class="note">Same stage means the same main role in this site's reading; companies can compete across stages too. Shared partners are companies this one also supplies or buys from.</p></section>
      ${window.figSource("ties from company filings and announcements, linked on each row; dollar estimates, market values, revenue and customer reliance as in the chart above, each with its source.")}`;
    box.querySelector("#vc-cv-sel").addEventListener("change", (e) => drawCompany(e.target.value));
    box.querySelectorAll("[data-cv-co]").forEach((b) => b.addEventListener("click", () => { drawCompany(b.dataset.cvCo); const h = box.querySelector(".vc-cv-mid h3"); if (h && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "start" }); }));
  }

  window.renderValueChain = (data, companies, graph) => {
    const el = document.getElementById("tab-value-chain");
    if (!el) return;
    if (!data || !data.tiers || !data.ties) { el.innerHTML = `<div class="coming"><h2>AI value chain</h2><p>Being sourced now.</p></div>`; return; }
    V = data;
    CO = new Map((companies || []).map((c) => [c.id, c]));
    // Companies drawn here without a shareholder-rights record (data/value_chain_companies.json, owner 2026-12-09:
    // "make sure you include all the big players").
    const extra = (typeof DATA !== "undefined" && DATA.value_chain_companies && DATA.value_chain_companies.companies) || [];
    extra.forEach((c) => { if (!CO.has(c.id)) CO.set(c.id, { ...c, value_chain_only: true }); });
    // Ties stored under the relation registry's wording read here in the chart's wording.
    (V.ties || []).forEach((t) => { if (PW_TYPE[t.type]) t.type = PW_TYPE[t.type]; });
    mergeLabTies();
    joinFigures(graph);
    joinAmounts(typeof DATA !== "undefined" ? DATA.value_chain_amounts : null);
    joinRevenue(typeof DATA !== "undefined" ? DATA.value_chain_sizes : null);
    joinValue(typeof DATA !== "undefined" ? DATA.value_chain_values : null);
    DEP = (typeof DATA !== "undefined" && DATA.value_chain_dependence) || DEP;
    // The prepared model, read by the company view (drawCompany).
    window.VC_MODEL = { ties: V.ties, tiers: V.tiers, ids: () => [...CO.keys()], phrase, flow: FLOW, co: (id) => CO.get(id), name, roleOf: roleOfId, DEAL, val: valOf, valText, rev: revOf, revText, share: (id) => SIZE.get(id), mainCustomer, money, amtText, isRough: ROUGH, OWNS };
    document.dispatchEvent(new CustomEvent("vcmodel"));
    shell(el);
    drawPower();
    el.querySelectorAll("[data-psort]").forEach((b) => b.addEventListener("click", () => {
      psort = b.dataset.psort;
      el.querySelectorAll("[data-psort]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      drawPower();
    }));
    drawTieTable();
    drawHeat();
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tier]");
      if (b) showTier(b.dataset.tier, b.dataset.sec);
      const c = e.target.closest("[data-co]");
      if (c) showCompany(c.dataset.co);
    });
    // The flow needs a visible container to measure, so it draws the first time the tab opens.
    let drawn = false;
    const draw = () => { if (!drawn && !el.hidden) { drawn = true; drawFlow(); wireReveal(); drawCompany(); } };
    // Edge to edge and fitted to the window's height, so it is redrawn when the width changes or the height changes
    // a lot (a phone's address bar showing or hiding is ignored), not over a trace the reader has open.
    let wide = innerWidth, tall = innerHeight, later = 0;
    window.addEventListener("resize", () => { clearTimeout(later); later = setTimeout(() => { if (!drawn || el.hidden || S.traced || (innerWidth === wide && Math.abs(innerHeight - tall) < 80)) return; wide = innerWidth; tall = innerHeight; drawFlow(); }, 200); });
    // Closing or opening the key changes the chart's width, so it is drawn again to fit, and an open trace is lit again.
    document.getElementById("vc-keyfold").addEventListener("toggle", () => { if (drawn && !el.hidden) refit(); });
    new MutationObserver(draw).observe(el, { attributes: true, attributeFilter: ["hidden"] });
    draw();
  };
})();
