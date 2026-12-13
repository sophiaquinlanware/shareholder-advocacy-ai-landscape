// Visual lab (owner, 2026-12-03: "make a new tab where you just run different visuals"). Experimental figures on how
// the AI landscape is changing, where power sits and where oversight is missing. Data: data/lab.json, built by
// scripts/build_lab.py from FRED, Epoch AI and this site's own records; data/pathways.json for lab owners.
// Every figure carries its own title, count, dates, key and source, so a screenshot stands alone.
(function () {
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const SITE = "© 2026 Sophia Ware, Shareholder advocacy towards responsible AI, sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape";
  const src = (t) => `<p class="fig-src">Source: ${t} Figure: ${esc(SITE)}.</p>`;
  const a = (url, label) => `<a class="src" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#1f4e98";
  const fmtMonth = (d) => new Date(d + (d.length === 7 ? "-15" : "")).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const fmtDay = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
  let L = null, P = null, drawn = false;

  function tip() {
    let t = document.getElementById("lab-tip");
    if (!t) { t = document.createElement("div"); t.id = "lab-tip"; t.className = "lab-tip"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    return {
      show(html, ev) { t.innerHTML = html; t.hidden = false; const x = Math.min(ev.clientX + 14, innerWidth - t.offsetWidth - 8); t.style.left = x + "px"; t.style.top = (ev.clientY + 14) + "px"; },
      hide() { t.hidden = true; },
    };
  }

  function shell(el) {
    el.innerHTML = `
      <p class="intro">These are drafts, not findings I stand behind yet. Each figure has its own title, dates, key and source, so you can read any one on its own.</p>
      <nav class="lab-toc" aria-label="Figures in the Visual lab"><ol>
        <li><a href="#lab-company">One company in the value chain: who it depends on, who depends on it, who it competes with</a></li>
        <li><a href="#lab-terrain">Layers of oversight by Risks of AI area, 2016–2026</a></li>
        <li><a href="#lab-credit">Credit and insurance signals</a></li>
        <li><a href="#lab-horizon">The AI build-out in the real economy</a></li>
        <li><a href="#lab-frontier">Who trains the largest models</a></li>
        <li><a href="#lab-chord">Where the sourced ties run</a></li>
        <li><a href="#lab-waffle">The Big Three's stake and the vote</a></li>
      </ol></nav>
      <figure class="fig lab-fig" id="lab-company"></figure>
      <figure class="fig lab-fig" id="lab-terrain"></figure>
      <figure class="fig lab-fig" id="lab-credit"></figure>
      <figure class="fig lab-fig" id="lab-horizon"></figure>
      <figure class="fig lab-fig" id="lab-frontier"></figure>
      <figure class="fig lab-fig" id="lab-chord"></figure>
      <figure class="fig lab-fig" id="lab-waffle"></figure>`;
  }

  // ---------- 1. Exploded terrain: four stakeholder layers over one grid (Risks of AI area x year) ----------
  const LAYER = {
    investor_action: ["Investor actions", "AI shareholder proposals filed"],
    voluntary_commitment: ["Company commitments", "voluntary commitments by companies and labs"],
    soft_law: ["Guidance and standards", "soft law: guidance, frameworks, standards"],
    binding_law: ["Binding law", "laws and rules in force or adopted"],
  };
  function terrain() {
    const box = document.getElementById("lab-terrain");
    const T = L.terrain;
    const years = T.years, areas = T.areas, types = T.types;
    const max = d3.max(types, (t) => d3.max(areas, (ar) => d3.max(T.grid[t][ar.id])));
    const shade = d3.scaleSequential([0, max], d3.interpolateRgb(css("--accent-soft"), css("--blue")));
    const cw = 40, ch = 34, W = years.length * cw, H = areas.length * ch;
    const gapCells = [];
    areas.forEach((ar, r) => years.forEach((y, c) => {
      const other = ["investor_action", "voluntary_commitment", "soft_law"].reduce((s, t) => s + T.grid[t][ar.id][c], 0);
      if (other > 0 && T.grid.binding_law[ar.id][c] === 0) gapCells.push({ r, c, other });
    }));
    const axes = `<g class="lab-plane-axes">${areas.map((ar, r) => `<text x="-8" y="${r * ch + ch / 2 + 4}" text-anchor="end">${esc(ar.label)}</text>`).join("")}
      ${years.map((y, c) => (c % 2 === 0 || c === years.length - 1 ? `<text x="${c * cw + cw / 2}" y="${H + 16}" text-anchor="middle">${y}</text>` : "")).join("")}</g>`;
    const layerSvg = (t, labels) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" overflow="visible">
      <rect width="${W}" height="${H}" class="lab-plane"/>${labels ? axes : ""}
      ${areas.map((ar, r) => years.map((y, c) => {
        const v = T.grid[t][ar.id][c];
        return v ? `<rect x="${c * cw + 1}" y="${r * ch + 1}" width="${cw - 2}" height="${ch - 2}" fill="${shade(v)}"/>` : "";
      }).join("")).join("")}
    </svg>`;
    // Each copy of the gap plane carries its own pattern id: a pattern inside a hidden copy would not paint.
    let hatchN = 0;
    const gapSvg = () => { const id = `lab-hatch-${++hatchN}`; return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
      <defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="${css("--ink")}" stroke-width="2"/></pattern></defs>
      <rect width="${W}" height="${H}" class="lab-plane lab-plane-top"/>
      ${gapCells.map((g) => `<rect x="${g.c * cw + 1}" y="${g.r * ch + 1}" width="${cw - 2}" height="${ch - 2}" fill="url(#${id})" opacity=".75"/>`).join("")}
    </svg>`; };
    // Key glyph: five stacked lines, with this layer's position in the stack drawn in blue (0 = top plane).
    const level = (k) => `<svg class="lab-sw" viewBox="0 0 14 14" aria-hidden="true">${[0, 1, 2, 3, 4].map((j) => `<line x1="1" x2="13" y1="${1.5 + j * 2.75}" y2="${1.5 + j * 2.75}" stroke="${j === k ? css("--blue") : css("--line")}" stroke-width="${j === k ? 2.2 : 1.2}"/>`).join("")}</svg>`;
    const total = (t) => (T.totals ? T.totals[t][years.length - 1] : d3.sum(areas, (ar) => T.grid[t][ar.id][years.length - 1]));
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">Layers of oversight over each Risks of AI area, 2016–${years[years.length - 1]}</p>
      <p class="fig-sub">Each plane is one kind of actor, over the same grid: the ${areas.length} Risks of AI areas (rows) by year (columns). Darker cells hold more instruments on record by the end of that year. The top plane marks cells where investors, companies or standard-setters have acted but no binding law yet applies: ${gapCells.length} of ${areas.length * years.length} cells.</p></div>
      <div class="lab-terrain-ctl" role="group" aria-label="Terrain view">
        <button type="button" class="chip" data-tv="explode" aria-pressed="false">Separate the layers</button>
        <button type="button" class="chip" data-tv="flat" aria-pressed="false">Flatten to side by side</button>
      </div>
      <div class="lab-terrain-wrap">
        <ol class="lab-layer-key">
          <li data-layer="gap">${level(0)}<strong>Acted on, no binding law</strong><span class="ticker">top plane</span></li>
          ${[...types].reverse().map((t, k) => `<li data-layer="${t}">${level(k + 1)}<strong>${esc(LAYER[t][0])}</strong><span class="ticker">${total(t)} on record by ${years[years.length - 1]}: ${esc(LAYER[t][1])}</span></li>`).join("")}
        </ol>
        <div class="lab-scene" tabindex="0" aria-label="Exploded view of the four layers; the table below the figure gives the same values">
          <div class="lab-stack" style="--w:${W}px;--h:${H}px">
            ${types.map((t, i) => `<div class="lab-layer" data-layer="${t}" style="--i:${i}"><span class="lab-layer-name">${esc(LAYER[t][0])}</span>${layerSvg(t, i === 0)}</div>`).join("")}
            <div class="lab-layer lab-layer-gap" data-layer="gap" style="--i:${types.length}"><span class="lab-layer-name">Acted on, no binding law</span>${gapSvg()}</div>
          </div>
        </div>
      </div>
      <div class="lab-flat" hidden>
        ${[...types, "gap"].map((t) => `<figure><figcaption>${esc(t === "gap" ? "Acted on, no binding law" : LAYER[t][0])}</figcaption>
          <div class="lab-flat-grid">${t === "gap" ? gapSvg() : layerSvg(t)}</div></figure>`).join("")}
        <p class="lab-flat-axes">Rows, top to bottom: ${areas.map((x) => esc(x.label)).join(" · ")}. Columns: ${years[0]} to ${years[years.length - 1]}.</p>
      </div>
      <div class="chart-key"><span>Shade: instruments on record, 0 to ${max}</span><span class="lab-ramp" style="background:linear-gradient(90deg,${shade(0)},${shade(max)})"></span><span>Hatched: action without binding law</span></div>
      <details class="lab-table"><summary>The same values as a table (${years[years.length - 1]})</summary>
        <div class="table-wrap"><table><thead><tr><th scope="col">Area</th>${types.map((t) => `<th scope="col" class="num">${esc(LAYER[t][0])}</th>`).join("")}</tr></thead>
        <tbody>${areas.map((ar) => `<tr><th scope="row">${esc(ar.label)}</th>${types.map((t) => `<td class="num">${T.grid[t][ar.id][years.length - 1]}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      </details>
      <p class="note">How to read: hover over the stack, or use Separate the layers, to pull the planes apart; select a layer in the key to lift it. ${esc(T.note)} A count of instruments is not a measure of protection: one enforced statute can outweigh many voluntary codes.</p>
      ${src(`this site's governance inventory (${a("#topics", "Risks of AI › Gaps")}), built from researched laws, guidance and commitments and the site's AI proposal records.`)}`;
    const stack = box.querySelector(".lab-stack");
    const scene = box.querySelector(".lab-scene");
    const flat = box.querySelector(".lab-flat");
    const wrap = box.querySelector(".lab-terrain-wrap");
    const setView = (v) => {
      box.querySelectorAll("[data-tv]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tv === v || (v === "explode" && b.dataset.tv === "explode" && stack.classList.contains("on")))));
      if (v === "flat") { const f = !flat.hidden; flat.hidden = f; scene.hidden = !f; box.querySelector('[data-tv="flat"]').setAttribute("aria-pressed", String(!f)); return; }
      stack.classList.toggle("on");
      box.querySelector('[data-tv="explode"]').setAttribute("aria-pressed", String(stack.classList.contains("on")));
    };
    box.querySelectorAll("[data-tv]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.tv)));
    if (matchMedia("(max-width: 640px)").matches) { flat.hidden = false; scene.hidden = true; box.querySelector('[data-tv="flat"]').setAttribute("aria-pressed", "true"); }
    box.querySelectorAll(".lab-layer-key li").forEach((li) => {
      li.tabIndex = 0;
      const pick = () => {
        const on = !li.classList.contains("on");
        box.querySelectorAll(".lab-layer-key li").forEach((x) => x.classList.toggle("on", on && x === li));
        box.querySelectorAll(".lab-layer").forEach((x) => { x.classList.toggle("lift", on && x.dataset.layer === li.dataset.layer); x.classList.toggle("dim", on && x.dataset.layer !== li.dataset.layer); });
        if (on) stack.classList.add("on");
      };
      li.addEventListener("click", pick);
      li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    });
    void wrap;
  }

  // ---------- 2. Credit and insurance signals: spreads with dated, sourced events ----------
  function credit() {
    const box = document.getElementById("lab-credit");
    const series = L.fred.filter((s) => s.group === "credit");
    const ev = [...L.events].sort((x, y) => x.date.localeCompare(y.date));
    const W = 960, H = 380, m = { t: 64, r: 150, b: 34, l: 44 };
    const parse = (s) => new Date(s.length === 7 ? s + "-15" : s);
    const start = d3.min([...series.map((s) => parse(s.points[0][0])), ...ev.map((e) => parse(e.date))]);
    const x = d3.scaleUtc([d3.timeMonth.offset(start, -1), new Date(L.built)], [m.l, W - m.r]);
    const y = d3.scaleLinear([0, d3.max(series, (s) => d3.max(s.points, (p) => p[1])) * 1.08], [H - m.b, m.t]).nice();
    const tint = { BAMLH0A3HYC: css("--blue"), BAMLH0A0HYM2: css("--blue-mid"), BAMLC0A4CBBB: css("--blue-light") };
    const line = d3.line().x((p) => x(parse(p[0]))).y((p) => y(p[1])).curve(d3.curveMonotoneX);
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">Credit and insurance signals around the AI build-out, ${fmtMonth(series[0].points[0][0])} to ${fmtMonth(series[0].points[series[0].points.length - 1][0])}</p>
      <p class="fig-sub">Spreads are the extra yield investors demand over US Treasuries: they widen when lenders see more risk. Numbered markers are ${ev.length} dated events in AI debt and insurance; the list below gives each one with its source. Monthly averages.</p></div>
      <div class="lab-scroll"><svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="Line chart of three US corporate bond spreads with ${ev.length} numbered events"></svg></div>
      <ol class="lab-events">${ev.map((e, i) => `<li><span class="lab-evn">${i + 1}</span><span class="lab-evk">${esc(e.who)}</span> ${esc(e.date_precision === "month" ? fmtMonth(e.date.slice(0, 7)) : fmtDay(e.date))}: ${esc(e.title)}. ${a(e.url, e.source)}</li>`).join("")}</ol>
      <p class="note">How to read: the lines are market-wide, not AI-only; the events show where AI debt and insurance sit inside that market. Events next to a line are co-occurrence, not cause.</p>
      ${src(`ICE BofA US corporate option-adjusted spreads via FRED, Federal Reserve Bank of St. Louis (${series.map((s) => a(s.url, s.id)).join(", ")}; ICE Data Indices, used with attribution). Events: the press and official reports linked in the list, collected 3 December 2026.`)}`;
    const svg = d3.select(box.querySelector("svg"));
    svg.append("g").attr("class", "tick").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(8).tickFormat(d3.utcFormat("%b %Y")));
    svg.append("g").attr("class", "tick").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat((d) => d + " pp"));
    series.forEach((s) => {
      svg.append("path").attr("d", line(s.points)).attr("fill", "none").attr("stroke", tint[s.id]).attr("stroke-width", s.id === "BAMLH0A3HYC" ? 2.5 : 2);
      const last = s.points[s.points.length - 1];
      svg.append("text").attr("class", "lab-direct").attr("x", x(parse(last[0])) + 6).attr("y", y(last[1]) + 4).text(`${s.label.replace(" bond spread", "").replace(" (junk)", "")} ${last[1].toFixed(2)}`);
    });
    const T = tip();
    const g = svg.append("g");
    // Markers sit on a strip above the plot, nudged apart where dates are close.
    let prevX = -99, row = 0;
    ev.forEach((e, i) => {
      const ex = x(parse(e.date));
      row = ex - prevX < 22 ? (row + 1) % 2 : 0;
      prevX = ex;
      const ey = 20 + row * 22;
      g.append("line").attr("x1", ex).attr("x2", ex).attr("y1", ey + 9).attr("y2", H - m.b).attr("class", "lab-evline");
      const mk = g.append("g").attr("class", "lab-evmark").attr("transform", `translate(${ex},${ey})`).attr("tabindex", 0).attr("role", "img").attr("aria-label", `${i + 1}: ${e.title}`);
      mk.append("circle").attr("r", 9);
      mk.append("text").attr("dy", 4).attr("text-anchor", "middle").text(i + 1);
      mk.on("mouseenter focus", (event) => T.show(`<strong>${i + 1}. ${esc(e.who)}</strong><br>${esc(e.title)}<br><span class="ticker">${esc(e.source)}</span>`, event.type === "focus" ? { clientX: mk.node().getBoundingClientRect().x, clientY: mk.node().getBoundingClientRect().y } : event))
        .on("mouseleave blur", () => T.hide());
    });
  }

  // ---------- 3. Horizon chart: the real-economy build-out, change against the 2019 average ----------
  function horizon() {
    const box = document.getElementById("lab-horizon");
    const series = L.fred.filter((s) => s.group === "build");
    const rows = series.map((s) => {
      const base = d3.mean(s.points.filter((p) => p[0].startsWith("2019")), (p) => p[1]);
      return { ...s, base, pts: s.points.map((p) => [new Date(p[0] + "-15"), 100 * (p[1] / base - 1)]) };
    });
    // Each row's name and latest value sit above its band, so nothing is cut off at the right edge or on a phone.
    const W = 960, rowH = 58, m = { t: 4, r: 16, b: 74, l: 18 };
    const H = m.t + rows.length * rowH + m.b;
    const x = d3.scaleUtc([new Date("2016-01-01"), new Date(L.built)], [m.l, W - m.r]);
    const band = 50; // each band is 50 percentage points of change
    const tints = [css("--blue-light"), css("--blue-mid"), css("--blue")];
    const laws = L.law_dates.filter((e) => e.date >= "2016");
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">The AI build-out in the real economy: change since 2019, Jan 2016 to ${fmtMonth(rows[0].points[rows[0].points.length - 1][0])}</p>
      <p class="fig-sub">A horizon chart: each row folds a line into bands so ${rows.length} series fit on one time axis. Blue is above the row's 2019 average, darker for each further ${band} percentage points; grey is below it. Ticks under the rows are the ${laws.length} binding AI rules on this site's governance timeline, by the date they were adopted.</p></div>
      <div class="lab-scroll"><svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="Horizon chart of ${rows.length} US economic series with AI rule dates"></svg></div>
      <p class="note">How to read: a row that turns dark blue has grown far above its 2019 level; compare when each row darkens with when rules arrive below. The series are national totals, not AI-only, and a rule next to a rise is co-occurrence, not cause. The value at the end of each row is the latest month against the 2019 average.</p>
      ${src(`FRED, Federal Reserve Bank of St. Louis: ${rows.map((r) => a(r.url, r.label)).join("; ")}. Rule dates: this site's ${a("#causality", "AI governance timeline")}.`)}`;
    const svg = d3.select(box.querySelector("svg"));
    const defs = svg.append("defs");
    rows.forEach((r, i) => {
      const y0 = m.t + i * rowH + 18, h = rowH - 24;
      const gy = d3.scaleLinear([0, band], [h, 0]);
      const cid = `lab-hz-${i}`;
      defs.append("clipPath").attr("id", cid).append("rect").attr("x", m.l).attr("y", 0).attr("width", W - m.l - m.r).attr("height", h);
      const g = svg.append("g").attr("transform", `translate(0,${y0})`);
      const inner = g.append("g").attr("clip-path", `url(#${cid})`);
      for (let b = 0; b < 3; b++) {
        inner.append("path").attr("fill", tints[b]).attr("d", d3.area().x((p) => x(p[0])).y0(h).y1((p) => gy(Math.max(0, p[1]) - b * band)).curve(d3.curveStep)(r.pts));
      }
      inner.append("path").attr("fill", css("--ink-soft")).attr("opacity", 0.35).attr("d", d3.area().x((p) => x(p[0])).y0(h).y1((p) => gy(Math.max(0, -p[1]))).curve(d3.curveStep)(r.pts));
      g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", h + 0.5).attr("y2", h + 0.5).attr("class", "lab-rule");
      const last = r.pts[r.pts.length - 1];
      const t = g.append("text").attr("class", "lab-direct").attr("x", m.l).attr("y", -5).text(r.label);
      t.append("tspan").attr("class", "lab-soft").attr("dx", 10).text(`${last[1] >= 0 ? "+" : ""}${Math.round(last[1])}% vs 2019`);
    });
    const yr = m.t + rows.length * rowH + 22;
    const T = tip();
    svg.append("g").attr("class", "tick").attr("transform", `translate(0,${yr + 20})`).call(d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat("%Y")));
    svg.append("g").selectAll("line").data(laws).join("line")
      .attr("x1", (e) => x(new Date(e.date))).attr("x2", (e) => x(new Date(e.date))).attr("y1", yr).attr("y2", yr + 16).attr("class", "lab-lawtick")
      .on("mouseenter", (ev, e) => T.show(`<strong>${esc(fmtDay(e.date))}</strong><br>${esc(e.title)}`, ev)).on("mouseleave", () => T.hide());
    svg.append("text").attr("class", "lab-direct").attr("x", m.l).attr("y", yr - 5).text(`Binding AI rules adopted (${laws.length})`);
  }

  // ---------- 4. Who trains the largest models: every model over 10^23 FLOP, by country, with open-weights share ----------
  function frontier() {
    const box = document.getElementById("lab-frontier");
    const E = L.epoch;
    const pts = E.points.filter((p) => p.c !== "Not recorded");
    const W = 960, H = 410, m = { t: 30, r: 20, b: 34, l: 56 };
    // Dots keep clear of both axes (owner, 2026-12-09: no data on or below the axis): the plot area is inset by
    // PAD from each axis line, and every dot is clamped inside it.
    const PAD = 9;
    const x = d3.scaleUtc([new Date(`${E.years[0]}-01-01`), new Date(L.built)], [m.l + PAD, W - m.r - PAD]).clamp(true);
    const y = d3.scaleLog([1e23, d3.max(pts, (p) => p.f) * 1.6], [H - m.b - PAD, m.t + PAD]).clamp(true);
    const col = { "United States": css("--blue"), China: css("--blue-mid"), Elsewhere: css("--ink-soft") };
    const yrs = E.years;
    const lastYr = yrs[yrs.length - 1];
    const recent = pts.filter((p) => p.d >= "2024");
    const top = [...pts].sort((p, q) => q.f - p.f).slice(0, 6);
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">Who trains the largest AI models, ${yrs[0]}–${lastYr}, and how many release their weights</p>
      <p class="fig-sub">Each dot is one model trained with more than 10<sup>23</sup> operations (FLOP), placed by release date and training compute; ${pts.length} of the ${E.n} models in the dataset report their compute. Filled dots: weights released openly, which no lab, regulator or investor can later recall. Hollow dots: weights kept closed or not stated.</p></div>
      <div class="chart-key">${Object.entries(col).map(([k, c]) => `<span><span class="lab-dot" style="background:${c}"></span>${esc(k)}</span>`).join("")}<span><span class="lab-dot lab-dot-hollow"></span>Closed or not stated</span></div>
      <div class="lab-scroll"><svg viewBox="0 0 ${W} ${H}" class="lab-svg" role="img" aria-label="Scatter of ${pts.length} large AI models by date and training compute"></svg></div>
      <div class="lab-pair">
        <figure><figcaption>Share of large models released with open weights</figcaption><svg class="lab-svg lab-small" id="lab-open" viewBox="0 0 460 180"></svg></figure>
        <figure><figcaption>Large models released each year, by country of the developer</figcaption><svg class="lab-svg lab-small" id="lab-ctry" viewBox="0 0 460 180"></svg></figure>
      </div>
      <p class="note">How to read: the upper edge of the cloud is the frontier, and the labels name the ${top.length} largest runs. Since 2024, ${recent.filter((p) => p.c === "China").length} of ${recent.length} dated models with known compute came from developers in China. ${lastYr} is a part year. Open weights matter for oversight: once released, a model can be run and changed outside any company's control, so investor and regulatory levers reach it only at release.</p>
      ${src(`${a(E.url, "Epoch AI, Large-Scale AI Models")} (CC BY), downloaded ${esc(fmtDay(E.fetched))}.`)}`;
    const svg = d3.select(box.querySelector("svg"));
    svg.append("g").attr("class", "tick").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat("%Y")));
    // Powers of ten written as 10 with a raised exponent, not "10^27".
    const pows = d3.range(23, 30).map((e) => 10 ** e).filter((v) => v <= y.domain()[1]);
    svg.append("g").attr("class", "tick").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues(pows).tickFormat(() => "10"))
      .selectAll(".tick text").append("tspan").attr("dy", "-0.55em").attr("font-size", "8px").text((d) => Math.round(Math.log10(d)));
    svg.append("text").attr("class", "lab-axis-t").attr("x", m.l).attr("y", m.t - 4).text("Training compute (FLOP, log scale)");
    const T = tip();
    svg.append("g").selectAll("circle").data(pts).join("circle")
      .attr("cx", (p) => x(new Date(p.d))).attr("cy", (p) => y(p.f)).attr("r", 4.2)
      .attr("fill", (p) => (p.w === "open" ? col[p.c] : "none")).attr("stroke", (p) => col[p.c]).attr("stroke-width", 1.4).attr("opacity", 0.85)
      .on("mouseenter", (ev, p) => T.show(`<strong>${esc(p.m)}</strong><br>${esc(p.o)} · ${esc(p.c)}<br>${esc(fmtDay(p.d))} · ${p.f.toExponential(1)} FLOP · ${p.w === "open" ? "open weights" : p.w === "closed" ? "closed" : "access not stated"}`, ev))
      .on("mouseleave", () => T.hide());
    // Labels for the largest runs (owner, 2026-12-09: "clean this up"): each label tries spots around its own dot,
    // nearest first, and takes the first that covers no other label, no dot and stays inside the plot. A thin
    // leader line joins a label that had to move away from its dot.
    const dots = pts.map((p) => ({ x: x(new Date(p.d)), y: y(p.f) }));
    const boxes = [];
    const hits = (b) => boxes.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0)
      || dots.some((d) => d.x > b.x0 - 5 && d.x < b.x1 + 5 && d.y > b.y0 - 5 && d.y < b.y1 + 5)
      || b.x0 < m.l + 2 || b.x1 > W - 2 || b.y0 < m.t + 2 || b.y1 > H - m.b - 2;
    top.forEach((p) => {
      const px = x(new Date(p.d)), py = y(p.f), w = p.m.length * 6.4 + 4, h = 13;
      const spots = [];
      for (const r of [0, 14, 28, 42, 56]) for (const [dx, dy, anchor] of [[-8, 0, "end"], [8, 0, "start"], [-8, -r, "end"], [8, -r, "start"], [-8, r, "end"], [8, r, "start"], [0, -r - 10, "middle"], [0, r + 14, "middle"]]) spots.push([dx, dy, anchor]);
      let pick = null;
      for (const [dx, dy, anchor] of spots) {
        const lx = px + dx, ly = py + dy;
        const x0 = anchor === "end" ? lx - w : anchor === "middle" ? lx - w / 2 : lx;
        const b = { x0, x1: x0 + w, y0: ly - h / 2 - 1, y1: ly + h / 2 + 1 };
        if (!hits(b)) { pick = { lx, ly, anchor, b, far: Math.abs(dy) > 8 }; break; }
      }
      if (!pick) return; // no clean spot: the tooltip still names it
      boxes.push(pick.b);
      if (pick.far) svg.append("line").attr("class", "lab-leader").attr("x1", px).attr("y1", py).attr("x2", pick.anchor === "end" ? pick.b.x1 : pick.anchor === "start" ? pick.b.x0 : pick.lx).attr("y2", pick.ly + (pick.ly < py ? 5 : -5)).attr("stroke", css("--ink-soft")).attr("stroke-width", 0.8);
      svg.append("text").attr("class", "lab-direct lab-halo").attr("x", pick.lx).attr("y", pick.ly + 4).attr("text-anchor", pick.anchor).text(p.m);
    });
    // Open-weights share by year.
    const so = d3.select("#lab-open"), sw = 460, sh = 180, sm = { t: 12, r: 14, b: 26, l: 36 };
    const ox = d3.scaleBand(yrs, [sm.l, sw - sm.r]).padding(0.25), oy = d3.scaleLinear([0, 100], [sh - sm.b, sm.t]);
    so.append("g").attr("class", "tick").attr("transform", `translate(0,${sh - sm.b})`).call(d3.axisBottom(ox));
    so.append("g").attr("class", "tick").attr("transform", `translate(${sm.l},0)`).call(d3.axisLeft(oy).ticks(4).tickFormat((d) => d + "%"));
    yrs.forEach((yv, i) => {
      const v = E.open_share[i], n = E.open_n[i];
      if (v == null) return;
      const cx = ox(yv) + ox.bandwidth() / 2;
      // Too few models for a share to mean much: give the count instead of a bar.
      if (n < 20) { so.append("text").attr("class", "lab-direct lab-soft").attr("x", cx).attr("y", oy(0) - 6).attr("text-anchor", "middle").text(`${Math.round((v * n) / 100)} of ${n}`); return; }
      so.append("rect").attr("x", ox(yv)).attr("width", ox.bandwidth()).attr("y", oy(v)).attr("height", oy(0) - oy(v)).attr("fill", css("--blue"));
      so.append("text").attr("class", "lab-direct lab-soft").attr("x", cx).attr("y", oy(v) - 4).attr("text-anchor", "middle").text(`${Math.round(v)}%`);
    });
    // Models per year by country (stacked bars).
    const sc = d3.select("#lab-ctry");
    const keys = ["United States", "China", "Elsewhere"];
    const rowsC = yrs.map((yv, i) => ({ y: yv, ...Object.fromEntries(keys.map((k) => [k, E.country[k][i]])) }));
    const st = d3.stack().keys(keys)(rowsC);
    const cy = d3.scaleLinear([0, d3.max(rowsC, (r) => keys.reduce((s, k) => s + r[k], 0))], [sh - sm.b, sm.t]).nice();
    sc.append("g").attr("class", "tick").attr("transform", `translate(0,${sh - sm.b})`).call(d3.axisBottom(ox));
    sc.append("g").attr("class", "tick").attr("transform", `translate(${sm.l},0)`).call(d3.axisLeft(cy).ticks(4));
    st.forEach((s) => s.forEach((d) => sc.append("rect").attr("x", ox(d.data.y)).attr("width", ox.bandwidth()).attr("y", cy(d[1])).attr("height", Math.max(0, cy(d[0]) - cy(d[1]))).attr("fill", col[s.key])));
    box.querySelector(".lab-pair").insertAdjacentHTML("beforeend", `<p class="note lab-pair-note">Years with fewer than 20 models that state their access show a count, not a share. Colours in the country chart follow the key above; models with developers in several countries count in part for each.</p>`);
  }

  // ---------- 5. Chord: where the site's sourced ties run between kinds of stakeholder ----------
  function chord() {
    const box = document.getElementById("lab-chord");
    const C = L.chord;
    const n = C.groups.length;
    const M = C.matrix.map((r, i) => r.map((v, j) => (i === j ? 0 : v)));
    const within = C.matrix.reduce((s, r, i) => s + r[i], 0);
    const between = d3.sum(M.flat());
    const S = 620;
    let R = S / 2 - 120;
    const chords = d3.chordDirected().padAngle(0.03).sortSubgroups(d3.descending)(M);
    const shade = d3.scaleOrdinal(C.groups, [css("--blue"), css("--blue-mid"), css("--blue-light"), css("--blue"), css("--blue-mid"), css("--blue-light"), css("--blue"), css("--blue-mid")]);
    const govIdx = C.groups.indexOf("Government");
    const govOut = d3.sum(M[govIdx]), govIn = d3.sum(M.map((r) => r[govIdx]));
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">Where the site's sourced ties run between kinds of stakeholder</p>
      <p class="fig-sub">${between.toLocaleString()} ties between ${n} kinds of stakeholder, from the site's network (a further ${within.toLocaleString()} ties within one kind, such as a law issued by a regulator, are left out). Each ribbon runs from the kind that holds, files, issues or works at to the kind it reaches; its width is the number of ties. Select a kind to trace its ribbons in orange.</p></div>
      <div class="lab-chord-wrap"><svg viewBox="${-S / 2} ${-S / 2 + 40} ${S} ${S - 80}" class="lab-svg lab-chord" role="img" aria-label="Chord diagram of ties between ${n} kinds of stakeholder"></svg>
      <div class="lab-chord-side" aria-live="polite"><p class="status-note">Government bodies send ${govOut} ties to other kinds and receive ${govIn}: most of what they connect to is their own laws and rules. Select a kind to list its largest connections.</p></div></div>
      ${src(`this site's ${a("#network", "stakeholder network")} (data/graph.json): shareholdings from Form 13F, coalition memberships, filings, employment, company and lab ownership and supply ties, and government bodies with the rules they issued.`)}`;
    const svg = d3.select(box.querySelector("svg"));
    // On a phone the SVG shrinks to about half size, so labels get larger units and the ring a smaller radius.
    const narrow = box.querySelector(".lab-chord-wrap").clientWidth < 560;
    if (narrow) R = S / 2 - 130;
    const arc = d3.arc().innerRadius(R).outerRadius(R + 14);
    const ribbon = d3.ribbonArrow().radius(R - 2).padAngle(1 / R);
    const rib = svg.append("g").selectAll("path").data(chords).join("path").attr("d", ribbon).attr("fill", (d) => shade(C.groups[d.source.index])).attr("opacity", 0.55).attr("class", "lab-rib");
    const grp = svg.append("g").selectAll("g").data(chords.groups).join("g").attr("class", "lab-cgrp").attr("tabindex", 0).attr("role", "button");
    grp.append("path").attr("d", arc).attr("fill", (d) => shade(C.groups[d.index])).attr("stroke", css("--bg"));
    // Labels stay horizontal, set outside the ring on the side they belong to; long names break after "and".
    grp.append("text").attr("class", "lab-direct").style("font-size", narrow ? "20px" : "12px")
      .each(function (d) {
        const mid = (d.startAngle + d.endAngle) / 2, sx = Math.sin(mid), sy = -Math.cos(mid), r = R + 22;
        const name = C.groups[d.index];
        const lines = name.length > 14 && name.includes(" and ") ? [name.slice(0, name.indexOf(" and ") + 4), name.slice(name.indexOf(" and ") + 5)] : [name];
        const t = d3.select(this).attr("transform", `translate(${sx * r},${sy * r})`)
          .attr("text-anchor", Math.abs(sx) < 0.25 ? "middle" : sx > 0 ? "start" : "end");
        const first = sy < -0.3 ? -(lines.length - 1) * 1.1 : sy > 0.3 ? 0.8 : 0.35 - (lines.length - 1) * 0.55;
        lines.forEach((s, k) => t.append("tspan").attr("x", 0).attr("dy", `${k ? 1.1 : first}em`).text(s));
      });
    grp.attr("aria-label", (d) => `${C.groups[d.index]}: select to trace its ties`);
    const side = box.querySelector(".lab-chord-side");
    let picked = null;
    const pick = (d) => {
      picked = picked === d.index ? null : d.index;
      rib.attr("fill", (r) => (picked != null && (r.source.index === picked || r.target.index === picked) ? "#e8590c" : shade(C.groups[r.source.index])))
        .attr("opacity", (r) => (picked == null ? 0.55 : r.source.index === picked || r.target.index === picked ? 0.85 : 0.08));
      if (picked == null) { side.innerHTML = `<p class="status-note">Select a kind to list its largest connections.</p>`; return; }
      const g = C.groups[picked];
      const rowsOut = C.groups.map((h, j) => ({ h, out: M[picked][j], inn: M[j][picked] })).filter((r) => r.out + r.inn).sort((p, q) => q.out + q.inn - (p.out + p.inn));
      side.innerHTML = `<p><strong>${esc(g)}</strong></p><ul class="lab-chord-list">${rowsOut.map((r) => {
        const k1 = (C.top_kinds[`${g}|${r.h}`] || []).map((k) => `${k[0]} (${k[1]})`).join(", ");
        const k2 = (C.top_kinds[`${r.h}|${g}`] || []).map((k) => `${k[0]} (${k[1]})`).join(", ");
        return `<li>${esc(r.h)}: ${r.out ? `${r.out} out${k1 ? ` <span class="ticker">${esc(k1)}</span>` : ""}` : ""}${r.out && r.inn ? "; " : ""}${r.inn ? `${r.inn} in${k2 ? ` <span class="ticker">${esc(k2)}</span>` : ""}` : ""}</li>`;
      }).join("")}</ul>`;
    };
    grp.on("click", (ev, d) => pick(d)).on("keydown", (ev, d) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(d); } });
  }

  // ---------- 0. Company view (owner, 2026-12-12: "what is the desired data an investor could find ... who's connected
  // and supplying to whom and who else they compete with"). One company in the middle: its suppliers on the left and
  // customers on the right, each bar sized by estimated dollars a year through the tie; owners and holdings under it;
  // its competitors at the same stage below, by market value, with the customers and suppliers they share.
  function company(pick) {
    const box = document.getElementById("lab-company");
    const M = window.VC_MODEL;
    if (!box) return;
    if (!M) { box.innerHTML = `<p class="status-note">Loading the value chain…</p>`; document.addEventListener("vcmodel", () => company(pick), { once: true }); return; }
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
    const sup = ins.filter((t) => !own(t)), cus = outs.filter((t) => !own(t)), owners = ins.filter(own), holds = outs.filter(own);
    const bn = (t) => (t.amt && t.amt.usd_bn_per_year) || 0;
    const top = Math.max(1, ...[...sup, ...cus].map(bn));
    const sortT = (a, b) => bn(b) - bn(a) || short(a.from === id ? a.to : a.from).localeCompare(short(b.from === id ? b.to : b.from));
    const row = (t, other) => {
      const v = bn(t), w = v ? Math.max(3, Math.round((Math.sqrt(v) / Math.sqrt(top)) * 100)) : 0;
      const amt = t.amt ? esc(M.amtText(t.amt)) : "no dollar figure disclosed";
      return `<li class="lab-cv-row"><button type="button" class="linklike" data-cv-co="${esc(other)}">${esc(short(other))}</button>
        <span class="lab-cv-type">${esc(t.type)}</span>
        <span class="lab-cv-bar${t.amt && M.isRough(t.amt) ? " rough" : ""}" style="--w:${w}%"${v ? "" : ' data-none="1"'}></span>
        <span class="lab-cv-amt">${amt}${t.source_url ? ` ${a(t.source_url, "source")}` : ""}</span></li>`;
    };
    const list = (ts, side, empty) => ts.length ? `<ol class="lab-cv-list">${ts.slice().sort(sortT).map((t) => row(t, side === "in" ? t.from : t.to)).join("")}</ol>` : `<p class="note">${empty}</p>`;
    const val = M.val(id), rev = M.rev(id), mc = M.mainCustomer(id);
    // Competitors: the same main stage, by market value; for each, the customers and suppliers it shares with this company.
    const stage = roleLabel(id);
    const mine = new Set([...sup.map((t) => t.from), ...cus.map((t) => t.to)]);
    const peers = (byStage.get(stage) || []).map((p) => {
      const pt = M.ties.filter((t) => !own(t) && (t.from === p || t.to === p)).map((t) => (t.from === p ? t.to : t.from));
      return { p, v: (M.val(p) && M.val(p).usd_bn) || 0, shared: [...new Set(pt.filter((x) => mine.has(x) && x !== id))] };
    }).sort((x, y) => y.v - x.v);
    const vmax = Math.max(1, ...peers.map((x) => x.v));
    const peerRow = (x) => `<li class="lab-cv-peer${x.p === id ? " me" : ""}"><button type="button" class="linklike" data-cv-co="${esc(x.p)}">${esc(short(x.p))}</button>
      <span class="lab-cv-bar" style="--w:${x.v ? Math.max(2, Math.round((x.v / vmax) * 100)) : 0}%"${x.v ? "" : ' data-none="1"'}></span>
      <span class="lab-cv-amt">${x.v ? esc(usd(x.v)) : "no value found"}${x.p !== id && x.shared.length ? ` · shares ${x.shared.length} ${x.shared.length === 1 ? "partner" : "partners"}: ${esc(x.shared.slice(0, 3).map(short).join(", "))}${x.shared.length > 3 ? "…" : ""}` : ""}</span></li>`;
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">One company in the AI value chain: who it depends on, who depends on it, and who it competes with</p>
      <p class="fig-sub">Pick a company to see the companies that sell to it and the companies that buy from it. Bars show estimated US dollars a year through each tie, on one scale for this company (pale bars are rough estimates; no bar means no figure was disclosed). Below: the other companies at the same stage, by market value, and which of this company's suppliers and customers they also deal with. Click any name to move to it.</p></div>
      <label class="lab-cv-pick">Company <select id="lab-cv-sel">${order.map((k) => `<optgroup label="${esc(k)}">${byStage.get(k).slice().sort((x, y) => short(x).localeCompare(short(y))).map((c) => `<option value="${esc(c)}"${c === id ? " selected" : ""}>${esc(short(c))}</option>`).join("")}</optgroup>`).join("")}</select></label>
      <div class="lab-cv">
        <section class="lab-cv-side"><h4>Sells to ${esc(short(id))} <span class="ticker">${sup.length}</span></h4>${list(sup, "in", "No supplier recorded in this dataset yet; that is a gap in the data, not a finding that none exists.")}</section>
        <section class="lab-cv-mid" aria-live="polite">
          <p class="eyebrow">${esc(stage)}</p><h3>${esc(short(id))}</h3>
          ${val && val.usd_bn != null ? `<p class="lab-cv-big">${esc(usd(val.usd_bn))}</p>` : ""}
          ${val ? `<p class="lab-cv-fact">${esc(M.valText(val))}${val.source_url ? ` ${a(val.source_url, "source")}` : ""}</p>` : `<p class="note">No market value found.</p>`}
          ${rev ? `<p class="lab-cv-fact">Revenue: ${esc(M.revText(rev))}${rev.source_url ? ` ${a(rev.source_url, "source")}` : ""}</p>` : ""}
          ${mc ? `<p class="lab-cv-fact">Biggest customer: ${esc(mc.counterparty_label || "unnamed")}, ${esc(mc.share_pct)}% of ${esc(mc.measure || "revenue")} (${esc(mc.period || "")})${mc.source_url ? ` ${a(mc.source_url, "source")}` : ""}</p>` : ""}
          ${owners.length ? `<p class="lab-cv-own"><span class="ticker">Owned or funded by</span> ${owners.map((t) => `<button type="button" class="linklike" data-cv-co="${esc(t.from)}">${esc(short(t.from))}</button>`).join(", ")}</p>` : ""}
          ${holds.length ? `<p class="lab-cv-own"><span class="ticker">Owns or funds</span> ${holds.map((t) => `<button type="button" class="linklike" data-cv-co="${esc(t.to)}">${esc(short(t.to))}</button>`).join(", ")}</p>` : ""}
        </section>
        <section class="lab-cv-side"><h4>Buys from ${esc(short(id))} <span class="ticker">${cus.length}</span></h4>${list(cus, "out", "No customer recorded in this dataset yet; that is a gap in the data, not a finding that none exists.")}</section>
      </div>
      <section class="lab-cv-peers"><h4>Competes at the same stage: ${esc(stage)} <span class="ticker">${peers.length} companies, by market value</span></h4><ol class="lab-cv-list">${peers.map(peerRow).join("")}</ol>
      <p class="note">Same stage means the same main role in this site's reading; companies can compete across stages too. Shared partners are companies this one also supplies or buys from.</p></section>
      ${src(`this site's ${a("#value-chain", "value chain")}: ties from company filings and announcements, dollar estimates from data/value_chain_amounts.json, market values from data/value_chain_values.json, revenue and customer reliance from company filings.`)}`;
    box.querySelector("#lab-cv-sel").addEventListener("change", (e) => company(e.target.value));
    box.querySelectorAll("[data-cv-co]").forEach((b) => b.addEventListener("click", () => { company(b.dataset.cvCo); const h = box.querySelector(".lab-cv-mid h3"); if (h && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "start" }); }));
  }

  // ---------- 6. Waffle: the Big Three's combined stake in a lab owner, beside average AI proposal support ----------
  function waffle() {
    const box = document.getElementById("lab-waffle");
    const S = L.stakes;
    const owners = [...new Set((P.ties || []).filter((t) => t.type === "equity stake" || t.type === "parent company").map((t) => t.from))];
    // Short names for buttons and captions: "SpaceX", not "SpaceX (Space Exploration Technologies Corp.)".
    const cos = (P.public_companies || []).filter((c) => owners.includes(c.id)).map((c) => ({ c: { ...c, name: String(c.name).replace(/\s*\(.*\)\s*$/, "") }, t: String(c.ticker || "").split(/\s*\/\s*/)[0] }))
      .filter((x) => S.big3[x.t] != null).sort((p, q) => S.big3[q.t] - S.big3[p.t]);
    const first = cos.find((x) => (S.by_company || {})[x.t]) || cos[0];
    if (!cos.length) { box.innerHTML = ""; return; }
    const latest = S.support[S.support.length - 1];
    const grid = (pct, cls) => `<div class="lab-waffle-g" role="img" aria-label="${pct}% of 100 squares">${Array.from({ length: 100 }, (_, i) => `<span class="${i < Math.round(pct) ? cls : ""}"></span>`).join("")}</div>`;
    const draw = (x) => {
      const pct = S.big3[x.t];
      const own = (S.by_company || {})[x.t];
      const right = own
        ? `<figure><figcaption><strong>${own.mean}%</strong>average support for the ${own.n} AI shareholder proposal${own.n === 1 ? "" : "s"} voted at ${esc(x.c.name)}, ${own.from === own.to ? own.from : `${own.from}–${own.to}`}</figcaption>${grid(own.mean, "on lab-w2")}</figure>`
        : `<figure><figcaption><strong>${latest.mean}%</strong>average support across all US companies in ${latest.year} (${latest.n} votes); no AI proposal has gone to a vote at ${esc(x.c.name)} in this site's records</figcaption>${grid(latest.mean, "on lab-w2")}</figure>`;
      box.querySelector(".lab-waffle-pair").innerHTML = `
        <figure><figcaption><strong>${pct}%</strong> of ${esc(x.c.name)} is held by BlackRock, Vanguard and State Street</figcaption>${grid(pct, "on")}</figure>
        ${right}`;
    };
    box.innerHTML = `
      <div class="fig-head"><p class="fig-title">The three largest index managers' stake in each lab owner, beside the vote on AI proposals</p>
      <p class="fig-sub">One square is 1%. Left: the combined share of the company held by BlackRock, Vanguard and State Street (Form 13F, ${esc(String(S.as_of || "latest quarter").replace(/^(\d{4})Q(\d)$/, "Q$2 $1"))}). Right: the average share of votes cast for AI shareholder proposals at that company, or across US companies where none has gone to a vote.</p></div>
      <p class="pw-label" id="lab-w-h">Lab owner</p>
      <div class="chips" role="group" aria-labelledby="lab-w-h">${cos.map((x, i) => `<button type="button" class="chip" data-t="${esc(x.t)}" aria-pressed="${x === first}">${esc(x.c.name)}</button>`).join("")}</div>
      <div class="lab-waffle-pair"></div>
      <div class="lab-support"><p class="pw-label">Average support for AI proposals by year</p><ol>${S.support.map((s) => `<li><span>${s.year}</span><span class="lab-sbar" style="--w:${s.mean * 4}px"></span><span>${s.mean}% <span class="ticker">${s.n} votes</span></span></li>`).join("")}</ol></div>
      <p class="note">How to read: compare the two grids. Where the left is larger, the three managers together hold more of the company than AI proposals there have won in votes. This sets a stake beside a result; it does not show how any manager voted; the fund family vote records under ${a("#votes", "Advocacy proposals")} show that. Support is votes for over votes for and against; proposals lead-filed by filers critical of ESG are left out, as elsewhere on the site.</p>
      ${src(`SEC Form 13F filings and company 10-K/10-Q cover pages (holdings); this site's AI proposal records (support); lab ownership from ${a("#pathways", "Routes to labs")}.`)}`;
    draw(first);
    box.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => {
      box.querySelectorAll("[data-t]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      draw(cos.find((x) => x.t === b.dataset.t));
    }));
  }

  async function draw() {
    if (drawn) return;
    const el = document.getElementById("tab-lab");
    if (!el || el.hidden || !window.d3) return;
    drawn = true;
    try {
      [L, P] = await Promise.all([fetch("data/lab.json").then((r) => r.json()), fetch("data/pathways.json").then((r) => r.json())]);
    } catch (e) { el.innerHTML = `<p class="status-note">The Visual lab's data could not be loaded.</p>`; return; }
    shell(el);
    [company, terrain, credit, horizon, frontier, chord, waffle].forEach((f) => { try { f(); } catch (e) { console.error("Visual lab:", f.name, e); } });
  }
  document.addEventListener("tabshown", (e) => { if (e.detail && e.detail.panel && e.detail.panel.id === "tab-lab") (window.d3 ? draw() : document.getElementById("d3js").addEventListener("load", draw, { once: true })); });
  document.addEventListener("siteready", () => { if (location.hash === "#lab") draw(); });
  window.LAB = { draw };
})();
