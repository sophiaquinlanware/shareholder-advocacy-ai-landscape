// Causal map (a causal timeline): sourced causal links between events, across government, investors, companies, labs and the public.
// Time runs left to right; each actor type has its own lane. Arrows show sourced causal links.
// Click an event to trace its causes (upstream) and its effects (downstream).

(() => {
  const LANES = [
    { key: "government", label: "Government and regulators" },
    { key: "investors", label: "Investors and advocates" },
    { key: "companies", label: "Public companies" },
    { key: "labs", label: "Frontier labs" },
    { key: "public", label: "The public" },
  ];
  // All links are blue; the link type is told apart by dash pattern (and named in the legend and table).
  const LINK_VAR = { "led to": "--cz-link", "responded to": "--cz-link", restricts: "--cz-link", enables: "--cz-link", "cited by": "--cz-link" };
  // Owner, 2026-11-26: name the causal relations as the field does (causal mapping / process tracing).
  const LINK_LABEL = { "led to": "causes", "responded to": "prompts a response", restricts: "constrains", enables: "enables", "cited by": "is cited by" };
  const rel = (k) => LINK_LABEL[k] || k;
  const LINK_DASH = { "led to": null, "responded to": "6 3", restricts: "2 3", enables: "8 3 2 3", "cited by": "1 4" };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const link = (url, label = "source") => url ? `<a class="src" href="${esc(url)}" target="_blank" rel="noopener">[${esc(label)}]</a>` : `<span class="unverified">source pending</span>`;
  // Colours are read from the figure, which sets the dark figure palette (user feedback, 2026-12-14).
  const cssVar = (n) => getComputedStyle(document.querySelector(".cz-fig") || document.documentElement).getPropertyValue(n).trim() || "#888";
  const fmt = (iso) => window.DATES.long(iso);
  // An event known only to the year (date_precision "year") shows the year, never a made-up day.
  const evDate = (e) => (e.date_precision === "year" ? String(e.date).slice(0, 4) : e.date_precision === "month" ? window.DATES.long(String(e.date).slice(0, 7)) : fmt(e.date));

  // Legal status, grouped from the data's free-text "status" (one shared vocabulary). Each group has its own node
  // mark, so a screenshot still shows which rules bind. Events with no status are plain events (an SEC statement, a
  // company action, a vote).
  const STATUS = [
    { key: "inforce", label: "In force", test: (s) => /^in force/.test(s) },
    { key: "pending", label: "Not yet in force (proposed, bill, signed)", test: (s) => /proposed|bill|not in force|not yet in force|enacted/.test(s) },
    { key: "nonbinding", label: "Nonbinding or voluntary", test: (s) => /nonbinding|voluntary/.test(s) },
    { key: "ended", label: "Revoked, superseded or suspended", test: (s) => /revoked|superseded|suspended/.test(s) },
    { key: "probe", label: "Investigation or preliminary finding", test: (s) => /investigation|preliminary/.test(s) },
  ];
  const statusOf = (e) => {
    const s = String(e.status || "").toLowerCase();
    if (!s) return "event";
    // "ended" is checked before "in force", so "superseded (… resumed …)" reads as ended.
    for (const k of ["ended", "inforce", "pending", "nonbinding", "probe"]) if (STATUS.find((x) => x.key === k).test(s)) return k;
    return "event";
  };
  const STATUS_LABEL = { ...Object.fromEntries(STATUS.map((x) => [x.key, x.label])), event: "Event (no legal status)" };
  // Short chip names so the status key fits on one line (owner, 2026-12-12); the full wording is the chip's tooltip.
  const STATUS_SHORT = { pending: "Not yet in force", nonbinding: "Nonbinding", ended: "Revoked or suspended", probe: "Investigation", event: "Event, no legal status" };
  const REGION_ORDER = ["United States", "European Union", "United Kingdom", "China", "Asia-Pacific", "Americas (other)", "Global"];
  const isSecondary = (e) => /^secondary/i.test(e.source_kind || "");

  let C = null;
  // Layers (user feedback, 2026-12-14: "select not only jurisdictions but also company responses … the connections of
  // the companies that publish things as a result of policies"): one actor group, or one group's actions with every
  // event that led to them, or only events with a cited cause or effect.
  const LAYERS = [
    ["", "All actors"],
    ["chain:companies", "What led to company responses"],
    ["chain:labs", "What led to frontier lab actions"],
    ["chain:investors", "What led to investor campaigns"],
    ["lane:companies", "Company responses and disclosures only"],
    ["lane:labs", "Frontier lab actions only"],
    ["lane:investors", "Investor actions only"],
    ["lane:government", "Government actions only"],
    ["linked", "Only events with a cited cause or effect"],
  ];
  const layerSets = new Map();
  function layerSet(v) {
    if (!layerSets.has(v)) {
      let set;
      if (v.startsWith("chain:")) {
        set = new Set();
        C.events.filter((e) => e.lane === v.slice(6)).forEach((e) => walk(e.id, "up").forEach((id) => set.add(id)));
      } else if (v === "linked") set = new Set(C.links.flatMap((l) => [l.from, l.to]));
      else set = new Set(C.events.filter((e) => e.lane === v.slice(5)).map((e) => e.id));
      layerSets.set(v, set);
    }
    return layerSets.get(v);
  }
  const inLayer = (e) => !C.layer || layerSet(C.layer).has(e.id);
  const inView = (e) => e.date && inLayer(e) && (!C.region || e.region === C.region) && (!C.juris || e.jurisdiction === C.juris) && (!C.status || statusOf(e) === C.status);

  // Walk the arrows backwards (causes) or forwards (effects) from one event.
  function walk(id, dir) {
    const seen = new Set([id]), stack = [id];
    while (stack.length) {
      const cur = stack.pop();
      for (const l of C.links) {
        const next = dir === "up" ? (l.to === cur ? l.from : null) : (l.from === cur ? l.to : null);
        if (next && !seen.has(next)) { seen.add(next); stack.push(next); }
      }
    }
    return seen;
  }

  // Time navigation for the sideways-scrolling chart: the dates in view, Earlier / Later, and an overview strip
  // of the years with the visible window marked (click to jump).
  function timeNav(xr, t0, t1, W) {
    const sc = document.querySelector("#tab-causality .cz-scroll");
    const cap = document.getElementById("cz-window"), ov = document.getElementById("cz-overview");
    const back = document.getElementById("cz-earlier"), fwd = document.getElementById("cz-later");
    if (!sc || !cap || !ov) return;
    // The strip of years describes the full timeline, so it steps aside while a chain is fitted.
    ov.hidden = !!C.fitIds;
    const dateAt = (px) => {
      let lo = +t0, hi = +t1;
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (xr(new Date(mid)) < px) lo = mid; else hi = mid; }
      return new Date((lo + hi) / 2);
    };
    const ym = (d) => d.toISOString().slice(0, 7);
    const day = (d) => d.toISOString().slice(0, 10);
    const D = (v) => (window.DATES ? window.DATES.long(v) : v);
    const years = d3.timeYear.range(d3.timeYear.ceil(t0), t1);
    const gap = (100 * 38) / Math.max(200, ov.clientWidth || 600); // at least 38 px between year labels
    let lastX = -1e9;
    ov.innerHTML = `<div class="cz-ov-track">${years.map((y) => {
      const f = (100 * xr(y)) / W;
      if (f - lastX < gap || f > 100 - gap / 2) return "";
      lastX = f;
      return `<span class="cz-ov-year" style="left:${f}%">${y.getFullYear()}</span>`;
    }).join("")}<span class="cz-ov-window"></span></div>`;
    const win = ov.querySelector(".cz-ov-window");
    let settle;
    const update = () => {
      const a = sc.scrollLeft, b = a + sc.clientWidth;
      clearTimeout(settle);
      settle = setTimeout(() => { cap.textContent = text(a, b); }, 250);
      win.style.left = `${(100 * a) / W}%`;
      win.style.width = `${(100 * Math.min(W, sc.clientWidth)) / W}%`;
      // aria-disabled, not disabled, so keyboard focus stays on the button at either end.
      if (back) back.setAttribute("aria-disabled", String(a <= 1));
      if (fwd) fwd.setAttribute("aria-disabled", String(b >= W - 1));
    };
    const text = (a, b) => C.fitIds
      ? `Showing only the selected chain: ${C.fitIds.size} events from ${D(day(t0))} to ${D(day(t1))}, with months that have none of its events left out, so every link fits in view. Months are evenly spaced, not to scale.`
      : `Showing ${D(ym(dateAt(Math.max(a, xr(t0)))))} to ${D(ym(dateAt(Math.min(b, xr(t1)))))}, of events from ${D(day(t0))} to ${D(day(t1))}. Each band is a group of actors; each arrow is a cause and effect named in a cited source; heights only keep arrows apart. Use Earlier and Later, or drag along the years below; recent years get more room.`;
    const smooth = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (back) back.onclick = () => back.getAttribute("aria-disabled") !== "true" && sc.scrollBy({ left: -0.8 * sc.clientWidth, behavior: smooth });
    if (fwd) fwd.onclick = () => fwd.getAttribute("aria-disabled") !== "true" && sc.scrollBy({ left: 0.8 * sc.clientWidth, behavior: smooth });
    // Click the strip to jump, or hold and drag along it to move through the years: the timeline has no scroll bar of
    // its own (design review, 2026-12-16), so this is the mouse's way to move it freely.
    const toPointer = (e, behavior) => {
      const r = ov.querySelector(".cz-ov-track").getBoundingClientRect();
      sc.scrollTo({ left: ((e.clientX - r.left) / r.width) * W - sc.clientWidth / 2, behavior });
    };
    ov.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); ov.setPointerCapture(e.pointerId); toPointer(e, smooth); };
    ov.onpointermove = (e) => { if (ov.hasPointerCapture(e.pointerId)) toPointer(e, "auto"); };
    sc.onscroll = update;
    requestAnimationFrame(() => { update(); cap.textContent = text(sc.scrollLeft, sc.scrollLeft + sc.clientWidth); });
  }

  // Who sets off whom (user feedback, 2026-12-11: "who are the most effective instigators today for change?"):
  // the sourced arrows that start at each group's events, split into arrows into another group and within its own.
  // Counts of what is recorded here, under the current filters; not a measure of influence.
  function instigators(evs) {
    const out = document.getElementById("cz-instig");
    if (!out) return;
    const lane = new Map(evs.map((e) => [e.id, e.lane]));
    const lk = C.links.filter((l) => lane.has(l.from) && lane.has(l.to));
    const rows = LANES.map((L) => {
      const mine = lk.filter((l) => lane.get(l.from) === L.key);
      const across = mine.filter((l) => lane.get(l.to) !== L.key);
      const to = LANES.filter((M) => M.key !== L.key).map((M) => [M.label, across.filter((l) => lane.get(l.to) === M.key).length]).filter(([, n]) => n);
      return { L, across: across.length, within: mine.length - across.length, to };
    }).filter((r) => r.across || r.within).sort((a, b) => b.across - a.across || b.within - a.within);
    out.innerHTML = rows.length ? `<p class="status-note">Each row counts the sourced arrows on this map that start at that group's events, under the filters above. Arrows into another group show one kind of actor prompting another; arrows within a group are mostly chains of rules and rulings. These are counts of what has been recorded here, not a measure of which group has the most effect.</p>
      <div class="table-wrap"><table class="cz-instig-t"><thead><tr><th scope="col">Group</th><th scope="col">Arrows into another group</th><th scope="col">Into which groups</th><th scope="col">Arrows within its own group</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.L.label)}</th><td>${r.across}</td><td>${r.to.map(([l, n]) => `${esc(l)} ${n}`).join("; ") || "none"}</td><td>${r.within}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="status-note">No arrows under these filters.</p>`;
  }

  function draw() {
    const box = document.getElementById("cz-graph");
    box.innerHTML = "";
    const top = 30, left = 10;
    // Fitted chain (owner, 2026-12-09: "compress the months ... so that when you choose [an event] you can see clearly
    // what's mapped to what"): only the selected chain's events, on a scale that keeps just the months they fall in.
    const ev = C.events.filter((e) => inView(e) && (!C.fitIds || C.fitIds.has(e.id)));
    instigators(C.events.filter(inView));
    if (!ev.length) { box.innerHTML = `<p class="status-note cz-empty">No events match these filters.</p>`; C.nodeSel = C.labelSel = C.linkSel = null; return; }
    const ymOf = (d) => d.toISOString().slice(0, 7);
    const fitMonths = C.fitIds ? [...new Set(ev.map((e) => String(e.date).slice(0, 7)))].sort() : null;
    // The timeline ends just after its last event (owner, 2026-12-17: "it can just end where the data ends"); a label
    // near the edge goes to the event's other side. A fitted chain shows every label, so it keeps room at both ends.
    const RPAD = fitMonths ? 280 : 10;
    const LPAD = fitMonths ? 150 : 0;
    const STEP = fitMonths ? Math.max(84, ((box.clientWidth || 900) - RPAD - LPAD - 40) / fitMonths.length) : 0;
    const W = fitMonths ? Math.max(box.clientWidth || 900, fitMonths.length * STEP + RPAD + LPAD + 40) : Math.max(box.clientWidth || 900, 720, ev.length * 10); // 10px per event (owner, 2026-12-10: "more smushed", then "condense even more")
    // Only lanes that hold events in the current view take space.
    const lanes = LANES.filter((l) => ev.some((e) => e.lane === l.key));
    const dates = ev.map((e) => new Date(e.date));
    // Time runs on a power scale (exponent 1.8) so the crowded recent months get more room than quiet years.
    const [t0, t1] = d3.extent(dates);
    const span = t1 - t0 || 1;
    const xr = fitMonths
      ? (d) => {
        // Each chain month gets an equal slot; a date falls in its month's slot by day, so order is kept.
        const k = ymOf(d), i = d3.bisectLeft(fitMonths, k);
        const frac = fitMonths[i] === k ? (d.getUTCDate() - 1) / 31 : 0;
        return left + 20 + LPAD + STEP * (i + 0.15 + 0.7 * frac);
      }
      : (d) => left + 20 + (W - left - 40 - RPAD) * ((d - t0) / span) ** 1.8;
    // Spread events that land close together in the same lane so they don't overlap (offsets from the lane's
    // middle), then size each lane to its tallest stack, so a busy lane grows instead of spilling into the next.
    // The labs' lane is as short as the public's (owner, 2026-12-10: "as small as the other smaller sections like the
    // public"): its events sit in three close rows, each taking the row with the most room.
    const tight = (lane) => lane === "labs" && !C.fitIds;
    const placed = [];
    ev.sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((e) => {
      const x0 = xr(new Date(e.date));
      if (tight(e.lane)) {
        const room = (off) => Math.min(1e6, ...placed.filter((p) => p.lane === e.lane && p.off === off).map((p) => Math.abs(p.x - x0)));
        const rows = [0, 17, -17], off = rows.find((o) => room(o) >= 17) ?? rows.slice().sort((a, b) => room(b) - room(a))[0];
        e._x = x0; e._off = off; placed.push({ lane: e.lane, x: x0, off });
        return;
      }
      const gap = 36;
      let off = 0, k = 0;
      while (placed.some((p) => p.lane === e.lane && Math.abs(p.x - x0) < 22 && Math.abs(p.off - off) < gap - 2)) { k++; off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * gap; }
      e._x = x0; e._off = off; placed.push({ lane: e.lane, x: x0, off });
    });
    // Owner, 2026-11-28/29: spread the lines further apart (36px between stacked events, roomier lanes).
    // The public's lane, the last and sparsest, is squeezed (owner, 2026-12-10: "squish the public section a little").
    const offs = (lane) => placed.filter((p) => p.lane === lane).map((p) => p.off);
    const laneHs0 = lanes.map((l) => tight(l.key) ? 68 : Math.max(l.key === lanes.at(-1).key && !C.fitIds ? 62 : 110, 2 * Math.max(0, ...offs(l.key).map(Math.abs)) + 64));
    // The whole map fits the window below the tab bar and the Earlier/Later row (user feedback, 2026-12-15: "make it
    // smaller ... so that the whole figure is visible on one page"): lanes and stacking gaps shrink together, to no
    // less than half so stacked events stay apart (18 px, as in the tight lanes); dots and labels keep their size.
    // innerHeight is in screen pixels.
    const zoom = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    // The room left once the figure's other rows are counted: the Earlier/Later bar above, the overview strip and
    // the source line below (user feedback, 2026-12-15: the whole dark panel, not only the map, on one screen).
    // Measured as the figure's height less the map's, once there is a map; before the first draw, 200 px and the key.
    const fig = box.closest(".cz-fig"), frame = box.closest(".cz-frame") || box;
    const rows = Math.max(200, fig && frame.offsetHeight > 100 ? fig.offsetHeight - frame.offsetHeight + 8 : 160 + (document.getElementById("cz-keyfold")?.offsetHeight || 0));
    const room = (window.innerHeight || 900) / zoom - (document.querySelector(".tabs")?.offsetHeight || 60) - rows;
    const squeeze = Math.max(0.5, Math.min(1, (room - top - 10) / laneHs0.reduce((a, b) => a + b, 0)));
    const laneHs = laneHs0.map((h) => h * squeeze);
    ev.forEach((e) => { e._off *= squeeze; });
    const laneTop = (i) => top + laneHs.slice(0, i).reduce((a, b) => a + b, 0);
    const H = laneTop(lanes.length) + 10;
    const laneY = (k) => { const i = Math.max(0, lanes.findIndex((l) => l.key === k)); return laneTop(i) + laneHs[i] / 2; };
    ev.forEach((e) => { e._y = laneY(e.lane) + e._off; });
    const byId = new Map(ev.map((e) => [e.id, e]));

    const svg = d3.select(box).append("svg").attr("viewBox", [0, 0, W, H]).attr("width", W).attr("height", H);
    // Clicking empty space clears the selected event and its trace (owner, 2026-12-12).
    svg.on("click", (evt) => { if (!evt.target.closest(".cz-node")) clearSelection(); });
    const defs = svg.append("defs");
    Object.entries(LINK_VAR).forEach(([k, v]) => defs.append("marker").attr("id", "arr-" + k.replace(/\W/g, ""))
      .attr("viewBox", "0 -4 8 8").attr("refX", 12).attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto")
      .append("path").attr("d", "M0,-4L8,0L0,4").attr("fill", cssVar(v)));
    defs.append("marker").attr("id", "arr-pick").attr("viewBox", "0 -4 8 8").attr("refX", 12).attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto")
      .append("path").attr("d", "M0,-4L8,0L0,4").attr("fill", PICK);

    lanes.forEach((l, i) => {
      svg.append("rect").attr("x", 0).attr("y", laneTop(i)).attr("width", W).attr("height", laneHs[i])
        .attr("fill", i % 2 ? cssVar("--bg") : cssVar("--surface"));
    });
    // Lane names stay pinned at the left edge while the chart scrolls sideways (it opens on the latest events).
    // Owner, 2026-11-26: lane names outside the chart box (a fixed column to its left, lined up with the lanes),
    // and a clear sense of time: Earlier / Later buttons, the dates in view, and an overview strip of the years.
    const laneLabels = () => {
      const col = document.getElementById("cz-lanes");
      if (col) {
        col.style.height = `${H}px`;
        col.innerHTML = lanes.map((l, i) => `<span style="top:${laneTop(i) + 14}px">${esc(l.label)}</span>`).join("");
      }
      timeNav(xr, t0, t1, W);
    };
    // Month labels along the top, placed with the same stretched scale.
    if (fitMonths) {
      // One label per chain month; a dashed line marks where months without chain events were left out.
      fitMonths.forEach((k, i) => {
        const m = new Date(k + "-01T00:00:00Z"), x0 = left + 20 + LPAD + STEP * i;
        svg.append("text").text(d3.utcFormat("%b ’%y")(m)).attr("x", x0 + STEP / 2).attr("y", top - 10)
          .attr("font-size", 10.5).attr("fill", cssVar("--ink-soft")).attr("text-anchor", "middle");
        const prev = i ? new Date(fitMonths[i - 1] + "-01T00:00:00Z") : null;
        const skipped = prev && d3.utcMonth.count(prev, m) > 1;
        svg.append("line").attr("x1", x0).attr("x2", x0).attr("y1", top).attr("y2", H - 30).attr("stroke", cssVar(skipped ? "--ink-soft" : "--line"))
          .attr("stroke-width", skipped ? 0.8 : 0.6).attr("stroke-dasharray", skipped ? "3 4" : null);
      });
    }
    const months = fitMonths ? [] : d3.timeMonth.range(d3.timeMonth.ceil(t0), t1, 1).filter((m, i, all) => i === 0 || xr(m) - xr(all[i - 1]) > 0);
    // Every label carries its year ("Jun ’25"), so any part of the chart, scrolled or screenshotted, is dated
    // (owner, 2026-11-26).
    let lastX = -1e9;
    months.forEach((m) => {
      const mx = xr(m);
      if (mx - lastX < 64) return;
      lastX = mx;
      svg.append("text").text(d3.timeFormat("%b ’%y")(m)).attr("x", mx).attr("y", top - 10)
        .attr("font-size", 10.5).attr("fill", cssVar("--ink-soft")).attr("text-anchor", "middle");
      svg.append("line").attr("x1", mx).attr("x2", mx).attr("y1", top).attr("y2", H - 30).attr("stroke", cssVar("--line")).attr("stroke-width", 0.6);
    });

    const lk = C.links.filter((l) => byId.has(l.from) && byId.has(l.to));
    C.linkSel = svg.append("g").attr("fill", "none").selectAll("path").data(lk).join("path")
      .attr("d", (l) => {
        const a = byId.get(l.from), b = byId.get(l.to);
        const dx = b._x - a._x, bend = Math.max(30, Math.abs(dx) * 0.3);
        return `M${a._x},${a._y} C${a._x + bend},${a._y} ${b._x - bend},${b._y} ${b._x},${b._y}`;
      })
      .attr("stroke", (l) => cssVar(LINK_VAR[l.type] || "--cz-link")).attr("stroke-width", 1.3)
      .attr("stroke-dasharray", (l) => LINK_DASH[l.type] || null)
      .attr("marker-end", (l) => `url(#arr-${(LINK_VAR[l.type] ? l.type : "cited by").replace(/\W/g, "")})`);
    C.linkSel.append("title").text((l) => `${rel(l.type)}: ${l.explanation || ""}`);

    C.nodeSel = svg.append("g").selectAll("g").data(ev).join("g").attr("transform", (e) => `translate(${e._x},${e._y})`)
      .attr("class", "cz-node").style("cursor", "pointer").on("click", (evt, e) => select(e.id));
    const rOf = (e) => 5 + Math.min(tight(e.lane) ? 2 : 5, C.links.filter((l) => l.from === e.id || l.to === e.id).length);
    C.nodeSel.each(function (e) { mark(d3.select(this), statusOf(e), rOf(e)); });
    C.nodeSel.append("title").text((e) => `${evDate(e)}: ${e.title}`);
    C.labelSel = C.nodeSel.append("text").text((e) => (e.title.length > 34 ? e.title.slice(0, 33) + "…" : e.title))
      .attr("x", 9).attr("y", 4).attr("font-size", 10.5).attr("fill", cssVar("--ink")).attr("opacity", 0)
      // A white outline keeps each label readable over lines and other marks.
      .attr("stroke", cssVar("--surface")).attr("stroke-width", 4).attr("stroke-linejoin", "round").attr("paint-order", "stroke");
    laneLabels();
    apply();
  }

  // Clicking a key item lights its events or arrows in orange (owner, 2026-11-29: "when you click on these labels it
  // turns the correlating parts ... orange"); clicking it again, or another item, changes or clears it.
  function keyPaint() {
    if (!C.nodeSel) return;
    C.nodeSel.selectAll(".cz-keyhi").remove();
    C.linkSel.attr("stroke", (l) => cssVar(LINK_VAR[l.type] || "--cz-link")).attr("stroke-width", 1.3)
      .attr("marker-end", (l) => `url(#arr-${(LINK_VAR[l.type] ? l.type : "cited by").replace(/\W/g, "")})`);
    const k = C.keyHi;
    // The highlight stays when the Key is closed, so the chart says what the orange marks are and how to clear them
    // (design review, 2026-12-16: "some nodes appear circled in orange ... cause is unknown").
    const note = document.getElementById("cz-keynote");
    if (note) {
      note.hidden = !k;
      const n = !k ? 0 : k.kind === "status" ? C.nodeSel.filter((e) => statusOf(e) === k.key).size() : C.linkSel.filter((l) => l.type === k.key).size();
      note.innerHTML = !k ? "" : `${k.kind === "status" ? `Circled in orange: ${n} event${n === 1 ? "" : "s"} with the status “${esc(STATUS_LABEL[k.key] || k.key)}”` : `In orange: ${n} “${esc(k.key)}” arrow${n === 1 ? "" : "s"}`}, chosen in the Key. <button type="button" class="linklike" id="cz-keyclear">Clear highlight</button>`;
    }
    document.querySelectorAll(".cz-keybtn").forEach((b) => { const on = !!k && b.dataset.keyKind === k.kind && b.dataset.key === k.key; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    if (!k) return;
    if (k.kind === "status") {
      const hit = (e) => statusOf(e) === k.key;
      if (!C.highlight) C.nodeSel.attr("opacity", (e) => (hit(e) ? 1 : 0.2));
      C.nodeSel.filter(hit).insert("circle", ":first-child").attr("class", "cz-keyhi").attr("r", 12).attr("fill", "none").attr("stroke", PICK).attr("stroke-width", 2.5);
      C.nodeSel.filter(hit).raise();
    } else {
      const hit = (l) => l.type === k.key;
      C.linkSel.attr("stroke", (l) => (hit(l) ? PICK : cssVar(LINK_VAR[l.type] || "--cz-link"))).attr("stroke-opacity", (l) => (hit(l) ? 1 : 0.08)).attr("stroke-width", (l) => (hit(l) ? 2 : 1.3));
      C.linkSel.filter(hit).raise();
    }
  }
  // Node mark by legal status (also drawn in the status key).
  function mark(g, st, r) {
    const blue = cssVar("--cz-node"), white = cssVar("--surface"), grey = "#9a9a9a";
    if (st === "inforce") {
      g.append("circle").attr("r", r + 3).attr("fill", "none").attr("stroke", blue).attr("stroke-width", 1.2);
      g.append("circle").attr("r", r).attr("fill", blue).attr("stroke", white).attr("stroke-width", 1.5);
    } else if (st === "pending") g.append("circle").attr("r", r).attr("fill", white).attr("stroke", blue).attr("stroke-width", 2);
    else if (st === "nonbinding") g.append("circle").attr("r", r).attr("fill", cssVar("--blue-light")).attr("stroke", blue).attr("stroke-width", 1.2);
    else if (st === "ended") {
      g.append("circle").attr("r", r).attr("fill", grey).attr("stroke", white).attr("stroke-width", 1.5);
      g.append("line").attr("x1", -r).attr("y1", r).attr("x2", r).attr("y2", -r).attr("stroke", "#4a4a4a").attr("stroke-width", 1.5);
    } else if (st === "probe") g.append("circle").attr("r", r).attr("fill", white).attr("stroke", blue).attr("stroke-width", 1.6).attr("stroke-dasharray", "2 2");
    else g.append("circle").attr("r", r).attr("fill", blue).attr("stroke", white).attr("stroke-width", 1.5);
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("#cz-keyclear")) { C.keyHi = null; apply(); return; }
    const b = e.target.closest(".cz-keybtn");
    if (!b) return;
    const same = C.keyHi && C.keyHi.kind === b.dataset.keyKind && C.keyHi.key === b.dataset.key;
    C.keyHi = same ? null : { kind: b.dataset.keyKind, key: b.dataset.key };
    apply();
  });
  function statusKey() {
    const shown = new Set(C.events.filter(inView).map(statusOf));
    const keys = [...STATUS.map((x) => x.key), "event"].filter((k) => shown.has(k));
    document.getElementById("cz-status-key").innerHTML = `<span class="status-note">Status:</span> ${keys.map((k) => {
      const svg = d3.create("svg").attr("class", "mark").attr("viewBox", "-9 -9 18 18").attr("aria-hidden", "true");
      mark(svg.append("g"), k, 5);
      const on = C.keyHi && C.keyHi.kind === "status" && C.keyHi.key === k;
      return `<button type="button" class="leg cz-keybtn${on ? " on" : ""}" data-key-kind="status" data-key="${esc(k)}" aria-pressed="${on}" title="${esc(STATUS_LABEL[k])}">${svg.node().outerHTML}${esc(STATUS_SHORT[k] || STATUS_LABEL[k])}</button>`;
    }).join("")}`;
  }
  // Selected chain (owner, 2026-11-27: "make sure … you can read all text when you select certain causal chains …
  // the selected event orange and the connection points to it blue"): the chosen event gets an orange ring and an
  // orange, bold label; its chain's events stay blue and the lines between them turn orange. Labels are placed in order (chosen event, then direct links, then the
  // rest) and any label that would overlap one already placed is left to its tooltip, so no two labels collide.
  const PICK = "#e8590c";
  function apply() {
    if (!C.nodeSel) return;
    const hi = C.highlight, sel = C.selected;
    C.nodeSel.attr("opacity", (e) => (!hi || hi.has(e.id) ? 1 : 0.15));
    C.linkSel.attr("stroke-opacity", (l) => (!hi ? 0.55 : hi.has(l.from) && hi.has(l.to) ? 1 : 0.5))
      .attr("opacity", (l) => (!hi || (hi.has(l.from) && hi.has(l.to)) ? 1 : 0.08)); // opacity, so arrowheads fade with their lines
    C.nodeSel.selectAll(".cz-pick").remove();
    keyPaint();
    // The chain's lines light up in orange, arrows too (owner, 2026-12-09: "so it's more obvious where the lines go and
    // what connects to what, even when you scroll beyond the node you clicked"); the events themselves stay blue.
    if (hi) C.linkSel.filter((l) => hi.has(l.from) && hi.has(l.to)).attr("stroke", PICK).attr("stroke-width", 2.2).attr("marker-end", "url(#arr-pick)").raise();
    C.labelSel.attr("fill", cssVar("--ink")).attr("font-weight", 400).attr("font-size", 10.5);
    if (!hi) { C.labelSel.attr("opacity", 0); d3.select(C.nodeSel.node().ownerSVGElement).selectAll("g.cz-top").remove(); return; }
    if (sel) {
      const g = C.nodeSel.filter((e) => e.id === sel);
      g.insert("circle", ":first-child").attr("class", "cz-pick").attr("r", 14).attr("fill", "none").attr("stroke", PICK).attr("stroke-width", 3);
      g.select("text").attr("fill", PICK).attr("font-weight", 600).attr("font-size", 12);
      C.nodeSel.filter((e) => hi.has(e.id)).raise();
      g.raise();
    }
    const direct = new Set(C.links.filter((l) => l.from === sel || l.to === sel).flatMap((l) => [l.from, l.to]));
    const rank = (e) => (e.id === sel ? 0 : direct.has(e.id) ? 1 : 2);
    // Labels go on a layer above every event (owner, 2026-12-10: "make sure it's all legible when you click on
    // things"): full titles, wrapped, on a white panel. Each takes the nearest spot that covers no other label, no event
    // of the chain and as little of its lines as possible, inside the part of the chart on screen; a label that has to
    // sit further away gets a thin line back to its event.
    C.labelSel.attr("opacity", 0);
    const svgN = C.nodeSel.node().ownerSVGElement, svg = d3.select(svgN);
    svg.selectAll("g.cz-top").remove();
    const top = svg.append("g").attr("class", "cz-top").style("pointer-events", "none");
    const lit = C.nodeSel.filter((e) => hi.has(e.id)).data();
    const H = Number(svgN.getAttribute("height")), W = Number(svgN.getAttribute("width"));
    const sc = document.querySelector("#tab-causality .cz-scroll"), vx0 = sc ? sc.scrollLeft : 0, vx1 = sc ? vx0 + sc.clientWidth : W;
    const hit = (p, q) => p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1;
    const marks = lit.map((e) => ({ id: e.id, x0: e._x - 13, x1: e._x + 11, y0: e._y - 11, y1: e._y + 11 }));
    // Points along the chain's lines, so a label can keep clear of them.
    const pts = [];
    C.linkSel.filter((l) => hi.has(l.from) && hi.has(l.to)).each(function () {
      const n = this.getTotalLength();
      for (let d = 0; d <= n; d += 9) { const p = this.getPointAtLength(d); pts.push([p.x, p.y]); }
    });
    const probe = top.append("text").attr("visibility", "hidden");
    const wrap = (t, size, weight, max) => {
      probe.attr("font-size", size).attr("font-weight", weight);
      const wide = (x) => probe.text(x).node().getComputedTextLength();
      const lines = [""];
      t.split(" ").forEach((w) => { const x = lines.at(-1) ? `${lines.at(-1)} ${w}` : w; if (lines.at(-1) && wide(x) > max) lines.push(w); else lines[lines.length - 1] = x; });
      return { lines, w: Math.max(...lines.map(wide)) };
    };
    // How far a box is from a point, and whether the line from an event to its label would cross something.
    const gapTo = (b, x, y) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
    const edge = (b, e) => [Math.max(b.x0, Math.min(e._x, b.x1)), Math.max(b.y0, Math.min(e._y, b.y1))];
    const crosses = (b, e, boxes) => { const [x, y] = edge(b, e); return boxes.some((q) => [0.25, 0.5, 0.75, 0.95].some((t) => hit(q, { x0: e._x + t * (x - e._x) - 1, x1: e._x + t * (x - e._x) + 1, y0: e._y + t * (y - e._y) - 1, y1: e._y + t * (y - e._y) + 1 }))); };
    const placed = [];
    for (const e of lit.slice().sort((a, b) => rank(a) - rank(b) || a._x - b._x)) {
      const isSel = e.id === sel, size = isSel ? 14 : 13, lh = size + 6, weight = isSel ? 600 : 400;
      const onScreen = e._x > vx0 && e._x < vx1, lo = (onScreen ? vx0 : 0) + 4, up = (onScreen ? vx1 : W) - 4;
      const reach = rank(e) < 2 ? 260 : 120; // how far a label may sit from its event
      let best = null;
      for (const max of [210, 150]) {
        const t = wrap(e.title, size, weight, max), w = t.w + 10, h = t.lines.length * lh + 6;
        for (let d = 0; d <= reach && !(best && best.cost < d); d += 14) {
          const spots = [[e._x + 15 + d, e._y - h / 2], [e._x - 17 - d - w, e._y - h / 2], [e._x - w / 2, e._y - 15 - h - d], [e._x - w / 2, e._y + 15 + d],
            [e._x + 12, e._y - 12 - h - d], [e._x + 12, e._y + 12 + d], [e._x - 12 - w, e._y - 12 - h - d], [e._x - 12 - w, e._y + 12 + d]];
          for (const [x, y] of spots) {
            const b = { x0: x, x1: x + w, y0: y, y1: y + h };
            if (b.x0 < lo || b.x1 > up || b.y0 < 24 || b.y1 > H - 2) continue;
            if (placed.some((p) => hit(p, b)) || marks.some((m) => m.id !== e.id && hit(m, b))) continue;
            // A label nearer to another event than to its own would be read as that event's.
            const own = gapTo(b, e._x, e._y), other = Math.min(1e6, ...lit.filter((m) => m !== e).map((m) => gapTo(b, m._x, m._y)));
            const cost = d + ((own > 20 ? other < 16 : other < own + 8) ? 500 : 0) + (crosses(b, e, placed.concat(marks.filter((m) => m.id !== e.id))) ? 60 : 0) + 9 * pts.filter(([px, py]) => px > b.x0 && px < b.x1 && py > b.y0 && py < b.y1).length + (max < 210 ? 6 : 0);
            if (!best || cost < best.cost) best = { cost, d, b, t };
          }
        }
      }
      if (!best) continue; // left to its tooltip and the list beside the chart
      const { b, t } = best, [lx, ly] = edge(b, e);
      placed.push({ x0: b.x0 - 3, x1: b.x1 + 3, y0: b.y0 - 3, y1: b.y1 + 3 });
      if (gapTo(b, e._x, e._y) > 20) top.insert("line", ":first-child").attr("x1", e._x).attr("y1", e._y).attr("x2", lx).attr("y2", ly)
        .attr("stroke", cssVar("--ink-soft")).attr("stroke-width", 0.8);
      top.append("rect").attr("x", b.x0).attr("y", b.y0).attr("width", b.x1 - b.x0).attr("height", b.y1 - b.y0).attr("rx", 3)
        .attr("fill", cssVar("--surface")).attr("fill-opacity", 0.94).attr("stroke", isSel ? PICK : cssVar("--line")).attr("stroke-width", isSel ? 1.2 : 0.8);
      const text = top.append("text").attr("class", "cz-label").attr("font-size", size).attr("font-weight", weight).attr("fill", isSel ? PICK : cssVar("--ink"));
      t.lines.forEach((x, i) => text.append("tspan").attr("x", b.x0 + 5).attr("y", b.y0 + 3 + lh * (i + 0.78)).text(x));
    }
    probe.remove();
  }

  // The trace buttons work at any time (user feedback, 2026-12-15: "why does this section ... not work", and no
  // "Pick an event on the map first" hint). With no event picked, a click traces the most connected event shown.
  function syncTrace() {}
  function hubEvent() {
    const shown = C.nodeSel ? C.nodeSel.data() : C.events;
    const deg = new Map();
    C.links.forEach((l) => { deg.set(l.from, (deg.get(l.from) || 0) + 1); deg.set(l.to, (deg.get(l.to) || 0) + 1); });
    return shown.reduce((best, e) => ((deg.get(e.id) || 0) > (deg.get(best?.id) || 0) ? e : best), null)?.id || null;
  }
  function clearSelection() {
    if (!C.selected) return;
    C.selected = null; C.highlight = null; C.fitIds = null;
    const fit = document.getElementById("cz-fit");
    if (fit) { fit.hidden = true; fit.setAttribute("aria-pressed", "false"); }
    document.getElementById("cz-panel").innerHTML = "";
    draw();
    syncTrace();
  }
  function select(id) {
    const e = C.events.find((x) => x.id === id);
    const up = walk(id, "up"), down = walk(id, "down");
    C.highlight = C.mode === "causes" ? up : C.mode === "effects" ? down : new Set([...up, ...down]);
    C.selected = id;
    const fit = document.getElementById("cz-fit");
    if (C.fitOn && C.highlight.size > 1) {
      const same = C.fitIds && C.fitIds.size === C.highlight.size && [...C.highlight].every((x) => C.fitIds.has(x));
      if (!same) {
        C.fitIds = C.highlight;
        draw();
        const sc = document.querySelector("#tab-causality .cz-scroll");
        if (sc) sc.scrollLeft = 0;
      }
    } else if (C.fitIds) { C.fitIds = null; draw(); }
    // The chain lights up on the full timeline; the chain-only view and its button stay off (code kept: set fitOn).
    if (fit) { fit.hidden = !C.fitOn || C.highlight.size <= 1; fit.textContent = C.fitIds ? "Show the full timeline" : "Fit this chain on screen"; fit.setAttribute("aria-pressed", String(!!C.fitIds)); }
    // An event opened from the list, or near an edge, is brought into view so its label and neighbours can be read.
    const at = C.nodeSel && C.nodeSel.data().find((x) => x.id === id), win = document.querySelector("#tab-causality .cz-scroll");
    if (at && win && (at._x < win.scrollLeft + 60 || at._x > win.scrollLeft + win.clientWidth - 60)) win.scrollLeft = at._x - win.clientWidth / 2;
    apply();
    const name = (i) => (C.events.find((x) => x.id === i) || {}).title || i;
    const ins = C.links.filter((l) => l.to === id).map((l) => `<li><button class="linklike" data-ev="${esc(l.from)}">${esc(name(l.from))}</button> <span class="ticker">${esc(rel(l.type))}</span><br>${esc(l.explanation || "")} ${link(l.source_url)}</li>`).join("");
    const outs = C.links.filter((l) => l.from === id).map((l) => `<li><button class="linklike" data-ev="${esc(l.to)}">${esc(name(l.to))}</button> <span class="ticker">${esc(rel(l.type))}</span><br>${esc(l.explanation || "")} ${link(l.source_url)}</li>`).join("");
    document.getElementById("cz-panel").innerHTML = `
      <p class="eyebrow tight">${esc(evDate(e))} · ${esc(e.actor || "")}${e.region ? ` · ${esc(e.region)}` : ""}</p>
      <h3>${esc(e.title)}</h3>
      ${e.status ? `<p><strong>Status:</strong> ${esc(e.status)}</p>` : ""}
      <p>${esc(e.summary || "")} ${link(e.source_url)}${isSecondary(e) ? ` <span class="unverified">secondary source</span>` : ""}${e.suspension_source_url ? ` ${link(e.suspension_source_url, "suspension")}` : ""}</p>
      <h4 class="pw-h4">Antecedents (${up.size - 1} ${up.size - 1 === 1 ? "step" : "steps"} upstream)</h4><ul class="conn">${ins || "<li>No sourced antecedents yet.</li>"}</ul>
      <h4 class="pw-h4">Consequences (${down.size - 1} ${down.size - 1 === 1 ? "step" : "steps"} downstream)</h4><ul class="conn">${outs || "<li>No sourced consequences yet.</li>"}</ul>`;
    document.querySelectorAll("#cz-panel [data-ev]").forEach((b) => b.addEventListener("click", () => select(b.dataset.ev)));
    C.selected = id;
    syncTrace();
  }

  const d3min = (ev) => ev.reduce((m, e) => (e.date < m ? e.date : m), ev[0].date);
  const d3max = (ev) => ev.reduce((m, e) => (e.date > m ? e.date : m), ev[0].date);

  // Always-visible text equivalent of the map: every event in date order, with its links in and out.
  function eventTable() {
    const name = (i) => (C.events.find((x) => x.id === i) || {}).title || i;
    const laneName = (k) => (LANES.find((l) => l.key === k) || {}).label || k;
    const rows = [...C.events].sort((a, b) => (a.date < b.date ? -1 : 1)).map((e) => {
      const ins = C.links.filter((l) => l.to === e.id).map((l) => `${esc(rel(l.type))}: ${esc(name(l.from))}`).join("<br>");
      const outs = C.links.filter((l) => l.from === e.id).map((l) => `${esc(rel(l.type))}: ${esc(name(l.to))}`).join("<br>");
      return `<tr><td class="nowrap">${esc(evDate(e))}</td><td>${esc(e.region || "")}</td><td>${esc(e.status || "")}</td><td>${esc(laneName(e.lane))}</td><td>${esc(e.title)}<div class="ticker">${esc(e.actor || "")}</div> ${link(e.source_url)}</td><td>${ins}</td><td>${outs}</td><td><button type="button" class="linklike" data-show-ev="${esc(e.id)}">Show on map</button></td></tr>`;
    }).join("");
    return `<table><thead><tr><th scope="col">Date</th><th scope="col">Region</th><th scope="col">Status</th><th scope="col">Lane</th><th scope="col">Event</th><th scope="col">From</th><th scope="col">Led to</th><th scope="col"><span class="visually-hidden">Map</span></th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  window.renderCausality = (data) => {
    const el = document.getElementById("tab-causality");
    if (!data || !data.events || !data.events.length) { el.innerHTML = `<div class="coming"><h2>Policy and causality</h2><p>Being sourced now.</p></div>`; return; }
    layerSets.clear();
    C = { events: data.events, links: data.links || [], mode: "both", highlight: null, juris: "", region: "", status: "", layer: "", fitOn: false, fitIds: null }; // chain-only view off (owner, 2026-12-10: "don't do this narrow screen for any of them")
    const count = (f) => C.events.filter(f).length;
    const regions = [...new Set(C.events.map((e) => e.region).filter(Boolean))].sort((a, b) => (REGION_ORDER.indexOf(a) + 99) % 99 - (REGION_ORDER.indexOf(b) + 99) % 99 || a.localeCompare(b));
    const statuses = [...STATUS.map((x) => x.key), "event"].filter((k) => C.events.some((e) => statusOf(e) === k));
    const jurisOptions = () => [...new Set(C.events.filter((e) => !C.region || e.region === C.region).map((e) => e.jurisdiction).filter(Boolean))].sort();
    const legend = Object.keys(LINK_VAR).map((k) => `<button type="button" class="leg cz-keybtn" data-key-kind="link" data-key="${esc(k)}" aria-pressed="false"><svg class="mark cz-kline" viewBox="0 0 56 12" aria-hidden="true"><line x1="1" y1="6" x2="55" y2="6"${LINK_DASH[k] ? ` stroke-dasharray="${LINK_DASH[k].split(" ").map((n) => n * 1.6).join(" ")}"` : ""}></line></svg>${esc(rel(k))}</button>`).join("");
    el.innerHTML = `
      <h2>Causal map of AI policy and governance</h2>
      <p class="intro">AI laws, regulations and SEC rules, and how companies, investors and labs responded. Select an event to trace its causes and effects; click empty space to clear.</p>
      <div class="net-controls cz-controls">
        <div class="seg" role="group" aria-label="Trace">
          <button type="button" data-mode="both" aria-pressed="true" aria-label="Both antecedents and consequences">Both</button>
          <button type="button" data-mode="causes" aria-pressed="false" aria-label="Antecedents only">Antecedents</button>
          <button type="button" data-mode="effects" aria-pressed="false" aria-label="Consequences only">Consequences</button>
        </div>
        ${regions.length ? `<select id="cz-region" aria-label="Region"><option value="">All regions (${C.events.length})</option>${regions.map((r) => `<option value="${esc(r)}">${esc(r)} (${count((e) => e.region === r)})</option>`).join("")}</select>` : ""}
        <select id="cz-layer" aria-label="Actors shown">${LAYERS.map(([v, l]) => `<option value="${v}">${esc(l)}${v ? ` (${layerSet(v).size})` : ""}</option>`).join("")}</select>
        <select id="cz-juris" aria-label="Jurisdiction"></select>
        <select id="cz-status" aria-label="Legal status"><option value="">Any status</option>${statuses.map((k) => `<option value="${k}">${esc(STATUS_LABEL[k])} (${count((e) => statusOf(e) === k)})</option>`).join("")}</select>
        <button type="button" class="chip" id="cz-reset">Reset filters</button>
      </div>
      <figure class="fig cz-fig">
      <!-- The key sits above the map, not in a pop-up over it, with samples long enough to tell the lines apart (owner,
           2026-12-17: "not legible ... make it bigger or have the key above the visual"). Folded on phones. -->
      <details class="cz-keyfold" id="cz-keyfold"${matchMedia("(max-width: 700px)").matches ? "" : " open"}><summary><h3 id="cz-keyh">Key</h3><span class="vc-keyact vc-keyact-close" aria-hidden="true">Close ×</span><span class="vc-keyact vc-keyact-show" aria-hidden="true">Show</span></summary>
        <div class="net-legend" role="group" aria-label="Arrows"><span class="status-note">Arrow:</span>${legend}</div>
        <div class="net-legend" role="group" aria-label="Status of each event" id="cz-status-key"></div></details>
      <p class="visually-hidden" id="cz-count" aria-live="polite"></p>
      <div class="cz-timebar"><button type="button" class="chip" id="cz-earlier">← Earlier</button> <span id="cz-window" class="ticker" aria-live="polite"></span> <button type="button" class="chip" id="cz-fit" aria-pressed="false" hidden>Fit this chain on screen</button> <button type="button" class="chip" id="cz-later">Later →</button></div>
      <p class="cz-keynote" id="cz-keynote" role="status" hidden></p>
      <div class="cz-frame"><div class="cz-lanes" id="cz-lanes" aria-hidden="true"></div><div class="cz-scroll"><div id="cz-graph" class="cz-graph"></div></div></div>
      <div class="cz-overview" id="cz-overview" aria-hidden="true" title="Years covered; the box is the part in view. Click to jump, or drag."></div>
      ${window.figSource("official texts, court and agency records, and filings, cited for each event in the list view.")}
      </figure>
      <aside id="cz-panel" class="net-panel cz-panel" aria-live="polite"></aside>
      <details class="fold cz-instig" id="cz-instig-fold">
        <summary>Which groups set off responses in other groups</summary>
        <div id="cz-instig"></div>
      </details>
      <details class="cz-list">
        <summary>List view: the same ${C.events.length} events as text</summary>
        <div class="table-wrap">${eventTable()}</div>
      </details>`;
    el.querySelectorAll("[data-show-ev]").forEach((b) => b.addEventListener("click", () => {
      select(b.dataset.showEv);
      document.getElementById("cz-graph").scrollIntoView({ block: "center" });
    }));
    el.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => {
      C.mode = b.dataset.mode;
      el.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      const id = C.selected || hubEvent();
      if (!id) return;
      const first = !C.selected;
      select(id);
      if (first) document.getElementById("cz-graph").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }));
    syncTrace();
    const fillJuris = () => {
      const js = jurisOptions();
      if (C.juris && !js.includes(C.juris)) C.juris = "";
      document.getElementById("cz-juris").innerHTML = `<option value="">All jurisdictions</option>${js.map((j) => `<option${j === C.juris ? " selected" : ""}>${esc(j)}</option>`).join("")}`;
    };
    const redraw = () => {
      C.highlight = null;
      // A selected event that the filters now hide (or "Show everything") clears the side panel and the trace.
      const cur = C.selected && C.events.find((x) => x.id === C.selected);
      if (!cur || !inView(cur)) { C.selected = null; C.fitIds = null; const f = document.getElementById("cz-fit"); if (f) f.hidden = true; document.getElementById("cz-panel").innerHTML = ""; }
      draw();
      if (C.selected) select(C.selected); // an event still in view keeps its trace on the map
      else syncTrace();
      statusKey();
      const n = C.events.filter(inView).length;
      document.getElementById("cz-count").textContent = `${n} of ${C.events.length} events shown.`;
      const sc = el.querySelector(".cz-scroll");
      if (sc) sc.scrollLeft = sc.scrollWidth;
    };
    fillJuris();
    statusKey();
    document.getElementById("cz-count").textContent = `${C.events.length} of ${C.events.length} events shown.`;
    const reg = document.getElementById("cz-region");
    if (reg) reg.addEventListener("change", (e) => { C.region = e.target.value; fillJuris(); redraw(); });
    document.getElementById("cz-juris").addEventListener("change", (e) => { C.juris = e.target.value; redraw(); });
    document.getElementById("cz-status").addEventListener("change", (e) => { C.status = e.target.value; redraw(); });
    document.getElementById("cz-layer").addEventListener("change", (e) => { C.layer = e.target.value; redraw(); });
    // Switches between the fitted chain and the full timeline, keeping the selection.
    document.getElementById("cz-fit").addEventListener("click", () => {
      if (!C.selected) return;
      C.fitOn = !C.fitIds;
      select(C.selected);
      const e = C.events.find((x) => x.id === C.selected), sc = el.querySelector(".cz-scroll");
      if (!C.fitIds && sc && e && e._x != null) sc.scrollLeft = Math.max(0, e._x - sc.clientWidth / 2);
    });
    // "Show everything" clears the trace and every filter.
    document.getElementById("cz-reset").addEventListener("click", () => {
      C.selected = null; C.region = ""; C.juris = ""; C.status = ""; C.layer = ""; C.keyHi = null;
      ["cz-region", "cz-status", "cz-layer"].forEach((id) => { const x = document.getElementById(id); if (x) x.value = ""; });
      fillJuris();
      redraw();
    });
    // Opened from another page (Risks of AI rules, owner 2026-11-30): show this tab, select the event, scroll the
    // chart to it and bring its record into view.
    window.czOpen = (id) => {
      location.hash = "#causality";
      requestAnimationFrame(() => {
        go();
        const e = C.events.find((x) => x.id === id);
        if (!e) return;
        if (!inView(e)) { C.region = ""; C.juris = ""; C.status = ""; C.layer = ""; ["cz-region", "cz-status", "cz-layer"].forEach((k) => { const x = document.getElementById(k); if (x) x.value = ""; }); redraw(); }
        select(id);
        const sc = el.querySelector(".cz-scroll");
        if (sc && e._x != null) sc.scrollLeft = Math.max(0, e._x - sc.clientWidth / 2);
        const panel = document.getElementById("cz-panel");
        if (panel) window.MOTION.glide(panel, { block: "start" });
      });
    };
    // Open scrolled to the latest events, so the current season is in view.
    const go = () => { if (!el.hidden && !C.drawn) { C.drawn = true; draw(); const sc = el.querySelector(".cz-scroll"); if (sc) sc.scrollLeft = sc.scrollWidth; } };
    new MutationObserver(go).observe(el, { attributes: true, attributeFilter: ["hidden"] });
    go();
  };
})();
