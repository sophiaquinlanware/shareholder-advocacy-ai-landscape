// Visual lab, portfolio overlay: one holder's whole AI value chain exposure, the way an endowment maps a portfolio
// onto a system rather than judging each holding in or out. Plan and the questions each figure answers:
// docs/plans/2026-12-14-lab-portfolio-overlay.md. Data: data/lab_portfolio.json, built by
// scripts/build_lab_portfolio.py from the site's 13F holdings, value chain, lab ties, proposals, Risks of AI and
// fund votes. Everything here is computed by this site from those records; not a forecast, not advice.
// Figures: how much of each holder sits in the chain; one holder's positions and the labs they are tied to; three
// layers (context, what advocates ask, the holder's overlay) by Risks of AI area; its share of reported footprints;
// and what the records show about its say at each company.
(function () {
  const COMPUTED = "Computed by this site, not a forecast, not advice.";
  const HI = "#e8590c"; // the site's trace orange (DESIGN.md, Value chain interactions)
  let D = null, H = null, h = null; // data, helpers from lab.js, chosen holder

  const usd = (v) => (v >= 1e12 ? `$${(v / 1e12).toFixed(1)}T` : v >= 1e9 ? `$${(v / 1e9).toFixed(v >= 1e11 ? 0 : 1)}B` : v >= 1e6 ? `$${Math.round(v / 1e6)}M` : `$${Math.round(v / 1e3)}K`);
  const pct = (v) => `${v < 1 && v > 0 ? v.toFixed(1) : Math.round(v)}%`;
  const quarter = () => String(D.as_of_quarter || "").replace(/^(\d{4})Q(\d)$/, "Q$2 $1");
  const short = (s) => String(s).replace(/\s*\(.*\)\s*$/, "").replace(/, Inc\.$/, "").replace(/ Corp$/, "").replace(/ Group Inc$/, "");
  const tierLabel = (id) => (D.tiers.find((t) => t.id === id) || { label: id }).label;
  const tierOrder = (id) => (D.tiers.find((t) => t.id === id) || { order: 99 }).order;
  const labName = (id) => short((D.labs.find((l) => l.id === id) || { name: id }).name);
  const bar = (v, max, cls = "") => `<svg class="lab-cellbar ${cls}" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="8" class="lab-cellbar-bg"/><rect width="${max ? Math.max(0, Math.min(100, (100 * v) / max)) : 0}" height="8"/></svg>`;

  // One holder's chain positions with the derived sums every figure uses.
  function view(holder) {
    const pos = holder.positions.map(([t, v, share, own, rank]) => ({ t, v, share, own, rank, c: D.companies[t] }));
    const total = pos.reduce((s, p) => s + p.v, 0);
    const labs = D.labs.map((l) => {
      const by = [0, 0, 0, 0];
      const cos = [];
      for (const p of pos) {
        const tie = p.c.labs[l.id];
        if (!tie) continue;
        by[tie[0]] += p.v;
        cos.push({ t: p.t, s: tie[0], type: tie[1] });
      }
      return { ...l, by, sum: by.reduce((a, b) => a + b, 0), cos };
    }).filter((l) => l.sum > 0).sort((a, b) => b.by[3] - a.by[3] || b.sum - a.sum);
    const strong = pos.filter((p) => Object.values(p.c.labs).some((x) => x[0] === 3)).reduce((s, p) => s + p.v, 0);
    const tied = pos.filter((p) => Object.keys(p.c.labs).length).reduce((s, p) => s + p.v, 0);
    const inLabsTier = pos.filter((p) => p.c.tier === "labs").reduce((s, p) => s + p.v, 0);
    return { holder, pos, total, labs, strong, tied, inLabsTier, chainShare: pos.reduce((s, p) => s + (p.share || 0), 0) };
  }

  function shell(el) {
    const opts = D.holders.filter((x) => !x.not_current).sort((a, b) => a.name.localeCompare(b.name));
    el.insertAdjacentHTML("beforeend", `
      <section class="lab-port" aria-labelledby="lab-port-h">
        <h3 class="sub-h" id="lab-port-h">Portfolio overlay: one holder across the whole AI value chain</h3>
        <p class="intro">An endowment or pension rarely holds “AI” or “not AI”: its money runs through the chain at many points. These figures lay one holder’s reported US equity positions (Form 13F, ${H.esc(quarter())}) over three layers: the context (what is happening and which rules reach it), the framework (what advocates and standard-setters ask investors and companies to do) and the portfolio itself, then show what the records say about its say at each company. ${COMPUTED}</p>
        <div class="lab-port-ctl"><label for="lab-holder">Holder</label>
          <select id="lab-holder">${opts.map((x) => `<option value="${H.esc(x.id)}"${x.id === "calpers" ? " selected" : ""}>${H.esc(x.name)}</option>`).join("")}</select>
          <span class="ticker">${opts.length} holders with a current 13F or published holdings on this site</span></div>
        <figure class="fig lab-fig" id="lab-reach"></figure>
        <figure class="fig lab-fig" id="lab-chain"></figure>
        <figure class="fig lab-fig" id="lab-layers"></figure>
        <figure class="fig lab-fig" id="lab-footprint"></figure>
        <figure class="fig lab-fig" id="lab-levers"></figure>
      </section>`);
    el.querySelector("#lab-holder").addEventListener("change", (e) => pick(e.target.value));
  }

  // ---------- 7. How much of each holder sits in the AI value chain, against a threshold the reader sets ----------
  function reach() {
    const box = document.getElementById("lab-reach");
    const rows = D.holders.filter((x) => !x.not_current).map(view).sort((a, b) => b.chainShare - a.chainShare);
    const W = 960, rowH = 22, m = { t: 26, r: 60, b: 30, l: 330 };
    const Hh = m.t + rows.length * rowH + m.b;
    const x = d3.scaleLinear([0, Math.max(50, d3.max(rows, (r) => r.chainShare))], [m.l, W - m.r]).nice();
    const lo = d3.min(rows, (r) => r.chainShare), hi = d3.max(rows, (r) => r.chainShare);
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">How much of each holder’s reported US equity sits in ${Object.keys(D.companies).length} AI value chain companies, ${H.esc(quarter())}</p>
      <p class="fig-sub">Each dot is one holder: the share of its 13F’s reported value held in the AI value chain companies this site tracks under US proxy rules. Across ${rows.length} holders the share runs from ${pct(lo)} to ${pct(hi)}. The line is a threshold you set, such as a ceiling on any one trajectory; the count beside it updates.</p></div>
      <div class="lab-port-thr"><label for="lab-thr">Threshold</label><input type="range" id="lab-thr" min="0" max="50" step="1" value="5"><output for="lab-thr" id="lab-thr-o" aria-live="polite"></output></div>
      <div class="lab-scroll"><svg viewBox="0 0 ${W} ${Hh}" class="lab-svg lab-reach-svg" role="img" aria-label="Dot plot of ${rows.length} holders by the share of their reported equity in AI value chain companies"></svg></div>
      <p class="note">How to read: a dot further right means more of that holder’s reported US equity is in these companies. Limits: the ${Object.keys(D.companies).length} companies are the ones this site tracks, not the whole AI economy, so every share here is a floor. A 13F covers only US-listed equity of managers over $100 million, not bonds, private markets or cash; Norges Bank (hollow dot) reports all markets, so its share has a larger base. Holdings are the latest reported quarter; nothing here tracks change over time yet. ${COMPUTED}</p>
      ${H.src(`SEC Form 13F filings (${H.a("#pathways", "investor holdings on this site")}) and Norges Bank Investment Management’s published holdings; company list from ${H.a("#value-chain", "the AI value chain")}.`)}`;
    const svg = d3.select(box.querySelector("svg"));
    svg.append("g").attr("class", "tick").attr("transform", `translate(0,${Hh - m.b})`).call(d3.axisBottom(x).ticks(10).tickFormat((d) => d + "%"));
    svg.append("text").attr("class", "lab-axis-t").attr("x", m.l).attr("y", 12).text("Share of reported value in AI value chain companies");
    const g = svg.append("g");
    rows.forEach((r, i) => {
      const y = m.t + i * rowH + rowH / 2;
      const row = g.append("g").attr("class", "lab-reach-row").attr("data-h", r.holder.id);
      row.append("text").attr("class", "lab-direct").attr("x", m.l - 10).attr("y", y + 4).attr("text-anchor", "end").text(short(r.holder.name));
      row.append("line").attr("x1", m.l).attr("x2", x(r.chainShare)).attr("y1", y).attr("y2", y).attr("class", "lab-rule");
      row.append("circle").attr("cx", x(r.chainShare)).attr("cy", y).attr("r", 5.5).attr("class", r.holder.id === "nbim" ? "lab-reach-dot lab-reach-hollow" : "lab-reach-dot");
      row.append("text").attr("class", "lab-direct lab-soft").attr("x", x(r.chainShare) + 10).attr("y", y + 4).text(pct(r.chainShare));
    });
    const thr = svg.append("g").attr("class", "lab-thr-g");
    thr.append("line").attr("y1", m.t - 4).attr("y2", Hh - m.b).attr("class", "lab-thr-line");
    const input = box.querySelector("#lab-thr"), out = box.querySelector("#lab-thr-o");
    const set = () => {
      const v = +input.value;
      thr.attr("transform", `translate(${x(v)},0)`);
      const above = rows.filter((r) => r.chainShare > v).length;
      out.textContent = `${v}%: ${above} of ${rows.length} holders are above it`;
    };
    input.addEventListener("input", set);
    set();
  }

  // ---------- 8. One holder's positions along the chain, and the frontier labs those companies are tied to ----------
  function chain() {
    const box = document.getElementById("lab-chain");
    const V = view(h);
    const name = short(h.name);
    const groups = d3.groups(V.pos, (p) => p.c.tier).sort((a, b) => tierOrder(a[0]) - tierOrder(b[0]));
    const items = [];
    groups.forEach(([tier, ps]) => {
      items.push({ head: tier, v: d3.sum(ps, (p) => p.v) });
      ps.forEach((p) => items.push(p));
    });
    const W = 960, rowH = 19, top = 34;
    const Hh = top + items.length * rowH + 14;
    const maxV = d3.max(V.pos, (p) => p.v);
    const lx = { name: 196, bar0: 204, bar1: 300, link0: 352, link1: 590, lab: 600, lbar0: 790, lbar1: 920 };
    const labStep = Math.max(rowH, Math.min(34, (items.length * rowH) / Math.max(1, V.labs.length)));
    const labY = (i) => top + i * labStep + labStep / 2;
    const yOf = {};
    items.forEach((it, i) => { if (!it.head) yOf[it.t] = top + i * rowH + rowH / 2; });
    const shade = { 3: "var(--blue)", 2: "var(--blue-mid)", 1: "var(--blue-light)" };
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">${H.esc(name)}: its AI value chain positions by stage, and the frontier labs those companies are tied to, ${H.esc(quarter())}</p>
      <p class="fig-sub">Left: each position by market value, grouped by the company’s main stage in the chain. Right: the share of those dollars held in companies with a sourced tie to each frontier lab, by the tie’s strength. ${pct((100 * V.inLabsTier) / V.total)} of ${H.esc(name)}’s ${usd(V.total)} here is in companies whose main role is a frontier lab, but ${pct((100 * V.strong) / V.total)} is in companies with a strong tie (owner, parent, main cloud or chip supplier) to at least one. Select a company or lab to trace its ties in orange.</p></div>
      <div class="chart-key"><span><span class="lab-dot lab-s3"></span>Strong tie (3)</span><span><span class="lab-dot lab-s2"></span>Moderate (2)</span><span><span class="lab-dot lab-s1"></span>Minor (1)</span><span>Strength is this site’s 1–3 rating in Routes to labs</span></div>
      <div class="lab-scroll"><svg viewBox="0 0 ${W} ${Hh}" class="lab-svg lab-flow" role="img" aria-label="${H.esc(name)}'s positions by value chain stage, joined to the frontier labs they are tied to"></svg></div>
      <p class="lab-scroll-hint">Scroll the figure sideways to see the labs.</p>
      <p class="lab-flow-status status-note" aria-live="polite">Select a company or a lab.</p>
      <p class="note">How to read: one company can be tied to several labs, so the lab bars overlap and add up to more than 100%: they show reach, not a split of the money. A tie means a sourced equity stake, parent company, compute, chip or distribution agreement in Routes to labs; it does not mean the holder has any say at the lab. Limits: positions are listed US equity only, and labs’ own shares (Anthropic’s listing, SpaceX for xAI) count only where the holder reports them. ${COMPUTED}</p>
      ${H.src(`SEC Form 13F (${H.esc(h.name)}, period ${H.esc(h.period || "")}${h.source_url ? `, ${H.a(h.source_url, "filing")}` : ""}); stages from ${H.a("#value-chain", "the AI value chain")}; ties and strengths from ${H.a("#pathways", "Routes to labs")}.`)}`;
    const svg = d3.select(box.querySelector("svg"));
    svg.append("text").attr("class", "lab-axis-t").attr("x", 0).attr("y", 14).text("Position by stage, market value");
    svg.append("text").attr("class", "lab-axis-t").attr("x", lx.lbar0).attr("y", 14).text(`Share of ${usd(V.total)} in tied companies`);
    const links = svg.append("g").attr("class", "lab-links");
    const linkSel = [];
    V.labs.forEach((l, j) => l.cos.forEach((c) => {
      const y0 = yOf[c.t], y1 = labY(j);
      const path = links.append("path").attr("d", `M${lx.link0},${y0} C${(lx.link0 + lx.link1) / 2},${y0} ${(lx.link0 + lx.link1) / 2},${y1} ${lx.link1},${y1}`)
        .attr("class", "lab-link").attr("stroke", shade[c.s]).attr("stroke-width", c.s === 3 ? 2 : c.s === 2 ? 1.4 : 1);
      linkSel.push({ path, t: c.t, lab: l.id, s: c.s });
    }));
    const left = svg.append("g");
    items.forEach((it, i) => {
      const y = top + i * rowH + rowH / 2;
      if (it.head) {
        left.append("text").attr("class", "lab-tierhead").attr("x", 0).attr("y", y + 4).text(`${tierLabel(it.head)} · ${pct((100 * it.v) / V.total)}`);
        return;
      }
      const g = left.append("g").attr("class", "lab-node").attr("data-t", it.t).attr("tabindex", 0).attr("role", "button")
        .attr("aria-label", `${it.c.name}: ${usd(it.v)}, tied to ${Object.keys(it.c.labs).length} labs`);
      g.append("text").attr("class", "lab-direct").attr("x", lx.name).attr("y", y + 4).attr("text-anchor", "end").text(short(it.c.name));
      g.append("rect").attr("x", lx.bar0).attr("y", y - 5).attr("height", 10).attr("width", Math.max(1, ((lx.bar1 - lx.bar0) * it.v) / maxV)).attr("class", "lab-flow-bar");
      g.append("text").attr("class", "lab-direct lab-soft").attr("x", lx.bar0 + Math.max(1, ((lx.bar1 - lx.bar0) * it.v) / maxV) + 5).attr("y", y + 4).text(usd(it.v));
    });
    const right = svg.append("g");
    V.labs.forEach((l, j) => {
      const y = labY(j);
      const g = right.append("g").attr("class", "lab-node").attr("data-lab", l.id).attr("tabindex", 0).attr("role", "button")
        .attr("aria-label", `${l.name}: ${pct((100 * l.sum) / V.total)} of the holder's chain dollars are in companies tied to it`);
      g.append("text").attr("class", "lab-direct").attr("x", lx.lab).attr("y", y + 4).text(labName(l.id));
      let x0 = lx.lbar0;
      [3, 2, 1].forEach((s) => {
        const w = ((lx.lbar1 - lx.lbar0) * l.by[s]) / V.total;
        if (w > 0) g.append("rect").attr("x", x0).attr("y", y - 6).attr("height", 12).attr("width", w).attr("fill", shade[s]);
        x0 += w;
      });
      g.append("text").attr("class", "lab-direct lab-soft").attr("x", x0 + 5).attr("y", y + 4).text(pct((100 * l.sum) / V.total));
    });
    const status = box.querySelector(".lab-flow-status");
    let picked = null;
    const trace = (key) => {
      picked = picked === key ? null : key;
      const on = (k) => picked && (k.t === picked || k.lab === picked);
      linkSel.forEach((k) => k.path.classed("on", !!on(k)).classed("off", !!picked && !on(k)));
      svg.selectAll(".lab-node").classed("on", function () { return !!picked && (this.dataset.t === picked || this.dataset.lab === picked || linkSel.some((k) => on(k) && (k.t === this.dataset.t || k.lab === this.dataset.lab))); });
      if (!picked) { status.textContent = "Select a company or a lab."; return; }
      const lab = V.labs.find((l) => l.id === picked);
      if (lab) {
        status.textContent = `${pct((100 * lab.sum) / V.total)} of ${name}'s ${usd(V.total)} in these companies is in ${lab.cos.length} tied to ${lab.name}: ${lab.cos.sort((a, b) => b.s - a.s).map((c) => `${short(D.companies[c.t].name)} (${c.type}, strength ${c.s})`).join("; ")}.`;
      } else {
        const p = V.pos.find((x) => x.t === picked);
        const ls = Object.entries(p.c.labs).sort((a, b) => b[1][0] - a[1][0]);
        status.textContent = `${short(p.c.name)}, ${usd(p.v)} (${pct((100 * p.v) / V.total)} of ${name}'s chain dollars): ${ls.length ? `tied to ${ls.map(([id, x]) => `${labName(id)} (${x[1]}, strength ${x[0]})`).join("; ")}` : "no sourced tie to a frontier lab on this site"}.`;
      }
    };
    svg.selectAll(".lab-node").on("click", function () { trace(this.dataset.t || this.dataset.lab); })
      .on("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); trace(this.dataset.t || this.dataset.lab); } });
  }

  // ---------- 9. Three layers by Risks of AI area: context, framework, and this holder's overlay ----------
  function layers() {
    const box = document.getElementById("lab-layers");
    const V = view(h);
    const name = short(h.name);
    const rows = D.areas.map((ar) => {
      const cos = V.pos.filter((p) => p.c.areas[ar.id]);
      const v = d3.sum(cos, (p) => p.v);
      return { ...ar, asks: ar.formal_asks + ar.recurring_asks + ar.lab_asks, cos, v, share: (100 * v) / V.total };
    });
    const maxCtx = d3.max(rows, (r) => Math.max(r.evidence, r.rules_binding));
    const maxAsk = d3.max(rows, (r) => r.asks);
    const gaps = rows.filter((r) => r.asks > 0 && r.share === 0);
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">Three layers for ${H.esc(name)} by Risks of AI area: the context, what advocates ask, and where its money sits, ${H.esc(quarter())}</p>
      <p class="fig-sub">One row per Risks of AI area. Context: dated evidence and binding rules on record. Framework: formal asks and targets from laws, standards, company pledges and advocates, the recurring shareholder asks, and the AI safety asks for labs. Overlay: the share of ${H.esc(name)}’s ${usd(V.total)} in AI value chain companies that sits where investors have filed at least one AI proposal in that area since 2023.${gaps.length ? ` ${gaps.length === 1 ? "One area has" : `${gaps.length} areas have`} asks on record but no proposal at any company it holds: ${gaps.map((g) => H.esc(g.label)).join("; ")}.` : ""}</p></div>
      <div class="table-wrap"><table class="lab-layers-t as-cards"><caption class="visually-hidden">Context, framework and portfolio overlay by Risks of AI area for ${H.esc(h.name)}</caption>
        <thead><tr><th scope="col">Risks of AI area</th><th scope="col">Context: evidence · binding rules</th><th scope="col">Framework: asks on record</th><th scope="col">Overlay: its chain dollars where proposals were filed</th></tr></thead>
        <tbody>${rows.map((r) => `<tr>
          <th scope="row">${H.esc(r.label)}</th>
          <td data-col="Context"><span class="lab-cell"><span class="num">${r.evidence} evidence</span>${bar(r.evidence, maxCtx, "lab-cb-soft")}</span><span class="lab-cell"><span class="num">${r.rules_binding} binding rules</span>${bar(r.rules_binding, maxCtx, "lab-cb-soft")}</span></td>
          <td data-col="Framework"><span class="lab-cell"><span class="num">${r.asks} asks</span>${bar(r.asks, maxAsk, "lab-cb-mid")}</span><span class="ticker">${[r.formal_asks && `${r.formal_asks} formal`, r.recurring_asks && `${r.recurring_asks} recurring shareholder`, r.lab_asks && `${r.lab_asks} lab safety`].filter(Boolean).join(" · ") || "none on record"}</span></td>
          <td data-col="Overlay"><span class="lab-cell"><span class="num">${pct(r.share)}</span>${bar(r.share, 100)}</span><span class="ticker">${r.cos.length ? `${r.cos.length} compan${r.cos.length === 1 ? "y" : "ies"}: ${r.cos.slice(0, 5).map((p) => H.esc(short(p.c.name))).join(", ")}${r.cos.length > 5 ? ` and ${r.cos.length - 5} more` : ""}` : r.id === "frontier-safety" ? `no AI safety proposal at its holdings; ${pct((100 * V.tied) / V.total)} of its chain dollars are in companies tied to a frontier lab` : "no proposal at its holdings"}</span></td>
        </tr>`).join("")}</tbody></table></div>
      <p class="note">How to read: read across a row. A long framework bar beside a short overlay bar is an area where asks exist but no investor has yet filed at the companies this holder owns. Limits: counts of evidence, rules and asks are what this site has recorded, not a measure of how serious an effect is or how well it is governed; a proposal filed is not a proposal won; ESG-critical filings are left out, as elsewhere on the site. The overlay counts a company once in each area it has a proposal in. ${COMPUTED}</p>
      ${H.src(`this site’s ${H.a("#topics", "Risks of AI")} (evidence, rules and asks), ${H.a("#feed", "AI shareholder proposals")} and SEC Form 13F holdings.`)}`;
  }

  // ---------- 10. Owned share of reported energy, water and emissions ----------
  function footprint() {
    const box = document.getElementById("lab-footprint");
    const V = view(h);
    const name = short(h.name);
    const num = (v) => (v >= 100 ? d3.format(",.0f")(v) : d3.format(",.2~r")(v));
    const M = [
      { k: "electricity", label: "Electricity used", unit: "MWh" },
      { k: "water", label: "Water", unit: "megalitres" },
      { k: "ghg", label: "Scope 1 and 2 emissions (market-based)", unit: "t CO₂e" },
    ];
    const rows = V.pos.filter((p) => p.c.footprint && p.own != null);
    const reported = Object.values(D.companies).filter((c) => c.footprint).length;
    if (!reported) { box.innerHTML = ""; box.hidden = true; return; }
    const val = (fp, k) => (k === "ghg" ? (fp.scope1 && fp.scope2_market ? { value: fp.scope1.value + fp.scope2_market.value, scope: "scope 1 plus market-based scope 2" } : null) : fp[k]);
    const att = M.map((m) => {
      const parts = rows.map((p) => { const x = val(p.c.footprint, m.k); return x ? { p, x, total: x.value, owned: (x.value * p.own) / 100 } : null; }).filter(Boolean);
      return { ...m, parts: parts.sort((a, b) => b.owned - a.owned) };
    });
    box.hidden = false;
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">${H.esc(name)}’s ownership share of the energy, water and emissions its AI value chain companies report</p>
      <p class="fig-sub">For each company that reports the figure, its own total times the share of the company ${H.esc(name)} held (${H.esc(quarter())}). This is equity-share attribution: owning 1% of a company is counted as 1% of its reported footprint. ${reported} of ${Object.keys(D.companies).length} companies have a reported figure on this site; quotes were checked against each source by this site’s research and are not yet reviewed by a person.</p></div>
      <div class="lab-fp">${att.map((m) => {
        const max = d3.max(m.parts, (x) => x.owned) || 1;
        return `<figure><figcaption><strong>${m.label}</strong>${H.esc(m.unit)}, ${m.parts.length} compan${m.parts.length === 1 ? "y" : "ies"} reporting</figcaption>
          <ol class="lab-fp-list">${m.parts.map((x) => `<li><span>${H.esc(short(x.p.c.name))}: ${num(x.owned)}</span>${bar(x.owned, max)}<span class="ticker">${pct(x.p.own)} of ${num(x.total)} ${H.esc(m.unit)}${x.x.measure ? `, ${H.esc(String(x.x.measure).split(" (")[0])}` : ""}; ${H.esc(String(x.p.c.footprint.period || "").split(" (")[0])}; ${H.a(x.x.url || x.p.c.footprint.report_url, "source")}</span></li>`).join("") || `<li>No company ${H.esc(name)} holds reports this on this site.</li>`}</ol></figure>`;
      }).join("")}</div>
      <p class="note">How to read: each row is the slice of one company’s own reported total that matches ${H.esc(name)}’s share of its stock. Limits: companies define and count these differently (whole company or data centers only; water consumed or withdrawn; reporting years differ), so rows are not summed across companies. Ownership is shares held over shares outstanding, not the enterprise value used by the PCAF standard for financed emissions, and it leaves out supply-chain (scope 3) emissions, where most of an AI company’s footprint can sit. ${COMPUTED}</p>
      ${H.src(`each company’s own sustainability report or data table, linked on each row (collected 14 December 2026; units converted to MWh, megalitres and tonnes); ownership from SEC Form 13F and 10-K/10-Q cover pages.`)}`;
  }

  // ---------- 11. What the records show about the holder's say at each company it holds ----------
  function levers() {
    const box = document.getElementById("lab-levers");
    const V = view(h);
    const name = short(h.name);
    const today = new Date().toISOString().slice(0, 10);
    const fam = h.family;
    const top3 = V.pos.filter((p) => p.rank && p.rank[0] <= 3).length;
    const open = V.pos.filter((p) => p.c.deadline && p.c.deadline >= today).length;
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">What the records show about ${H.esc(name)}’s say at each AI value chain company it holds, ${H.esc(quarter())}</p>
      <p class="fig-sub">One row per position, largest first. Its stake as a share of the company and its rank among the ${D.holders.length} holders this site tracks; whether shareholders can still put a proposal to the meeting and who controls the vote; the AI proposals investors have filed there; the frontier labs it is tied to; and${fam ? ` how ${H.esc(fam)} funds voted on those proposals (Form N-PX)` : " the next filing deadline"}. ${H.esc(name)} is a top-three tracked holder at ${top3} of ${V.pos.length}; ${open} have a filing deadline still open.</p></div>
      <div class="table-wrap"><table class="lab-levers-t as-cards"><caption class="visually-hidden">${H.esc(h.name)}: stake, route, control, proposals, labs and votes at each company</caption>
        <thead><tr><th scope="col">Company</th><th scope="col">Stake</th><th scope="col">Route and control</th><th scope="col">AI proposals since 2023</th><th scope="col">Frontier labs tied (strength 1–3)</th><th scope="col">Next filing deadline</th>${fam ? `<th scope="col">${H.esc(fam)} votes</th>` : ""}</tr></thead>
        <tbody>${V.pos.map((p) => {
          const c = p.c, ls = Object.entries(c.labs).sort((a, b) => b[1][0] - a[1][0]);
          const vt = fam ? h.votes[p.t] : null;
          return `<tr>
            <th scope="row">${H.esc(short(c.name))}<span class="ticker">${H.esc(tierLabel(c.tier))}</span></th>
            <td data-col="Stake">${usd(p.v)}<span class="ticker">${p.own != null ? `${pct(p.own)} of the company${p.rank ? `, ${ordinal(p.rank[0])} of ${p.rank[1]}` : ""}` : "share of company not found"}</span></td>
            <td data-col="Route and control">${H.esc(c.route === "open" ? "Open" : c.route === "narrowing" ? "Narrowing" : "Not tracked")}<span class="ticker">${H.esc(c.control || "")}</span></td>
            <td data-col="AI proposals since 2023">${c.proposals ? `${c.proposals}${c.support_mean != null ? `, average support ${c.support_mean}% (${c.voted} voted)` : ""}` : "none"}</td>
            <td data-col="Frontier labs tied">${ls.length ? ls.slice(0, 3).map(([id, x]) => `${H.esc(labName(id))} (${x[0]})`).join(", ") + (ls.length > 3 ? ` and ${ls.length - 3} more` : "") : "none on record"}</td>
            <td data-col="Next filing deadline">${c.deadline ? `${c.deadline >= today ? "Open" : "Passed"}<span class="ticker">${H.esc(c.deadline)}</span>` : "not found"}</td>
            ${fam ? `<td data-col="${H.esc(fam)} votes">${vt ? `${vt.for} for of ${vt.n}` : "none recorded"}</td>` : ""}
          </tr>`;
        }).join("")}</tbody></table></div>
      <p class="note">How to read: a larger stake and a higher rank mean a louder voice in a vote or a meeting; “Narrowing” and founder control mean outside votes can signal but not decide. This lists the record; it does not rank where to engage. Limits: a 13F shows the manager’s holdings, not who can file a proposal or how it votes; ${fam ? `${H.esc(fam)} votes cover the funds this site reads from Form N-PX, not every account the manager runs; ` : "this holder’s own votes are not in this site’s N-PX records; "}deadlines are for the next annual meeting and are recomputed from today’s date. ${COMPUTED}</p>
      ${H.src(`SEC Form 13F and 10-K/10-Q cover pages; proxy rights and deadlines from ${H.a("#planner", "Plan an engagement")}; ties from ${H.a("#pathways", "Routes to labs")}; votes from ${H.a("#votes", "fund family N-PX records")}.`)}`;
  }
  const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;

  function pick(id) {
    h = D.holders.find((x) => x.id === id) || D.holders[0];
    document.querySelectorAll("#lab-reach .lab-reach-row").forEach((r) => r.classList.toggle("on", r.dataset.h === h.id));
    [chain, layers, footprint, levers].forEach((f) => { try { f(); } catch (e) { console.error("Visual lab portfolio:", f.name, e); } });
  }

  async function draw(el, helpers) {
    H = helpers;
    try { D = await fetch("data/lab_portfolio.json").then((r) => r.json()); } catch (e) { return; }
    shell(el);
    try { reach(); } catch (e) { console.error("Visual lab portfolio: reach", e); }
    pick(el.querySelector("#lab-holder").value);
  }
  window.LABPORT = { draw };
})();
