// Scenario modelling (Plan and test › Scenario modelling, #simulate): test a plan made in Plan an engagement.
// Plan: docs/plans/2026-12-10-scenario-modelling-rebuild.md (owner, 2026-12-10: "purely a place to test the
// likelihood of your engagement ... a list, kind of mirroring how the Prediction board looks, of the proposals or
// engagements you have planned").
//
// The view opens on the visitor's saved plans (plans.js, this browser only). Choosing one shows five questions an
// investor asks before filing, each answered from this site's records with the model and its test or limit stated:
//   1. Would the vote clear the resubmission bar (Rule 14a-8(i)(12): 5, 15, 25%)?  data/forecast.json, backtested
//   2. What did this ask get at other companies?                                    the record (8-K results)
//   3. How did the big fund families vote on this ask, and what do they hold here?  Form N-PX and 13F, arithmetic only
//   4. How likely is a company commitment or an exclusion, and are commitments kept? rates (k of n), commitments.json
//   5. If you keep filing, where does it end in three seasons; what does a coalition change? the agent-based model
// Then an agent role-play: one brief per actor, built from the same records, opened in Claude by the visitor.
// Everything here is computed by this site, not a forecast and not advice (PRODUCT.md, Never claim 1, 2 and 5).

(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const link = (url, label = "source") => (url ? ` <a class="src" href="${esc(url)}" target="_blank" rel="noopener">[${esc(label)}]</a>` : "");
  const pct = (x, d = 0) => (x == null || Number.isNaN(x) ? "–" : `${(Math.round(x * 10 ** d) / 10 ** d).toFixed(d)}%`);
  const share = (x) => pct(100 * x);
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  const DL = (v) => (window.DATES ? window.DATES.long(v) : String(v));
  const todayIso = () => (window.RULES ? window.RULES.todayISO() : new Date().toISOString().slice(0, 10));
  const median = (v) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const NOTE = "Computed by this site, not a forecast, not advice.";

  let P, F, C, Q, D, el, S;

  // ---------- Random numbers (seeded, so a run can be repeated) ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normal(r) {
    let u = 0;
    while (!u) u = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
  }
  function gamma(k, r) {
    if (k < 1) return gamma(k + 1, r) * r() ** (1 / k);
    const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x, v;
      do { x = normal(r); v = 1 + c * x; } while (v <= 0);
      v = v * v * v;
      const u = r();
      if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  }
  // A rate estimated from k of n, drawn from its posterior (Beta(k+1, n-k+1)), so thin data shows as a wide spread.
  // One stream per (run, ask, season, company): the plan with and without a coalition share every draw except the
  // ones the coalition changes, so their difference is the coalition's effect, not noise.
  const hash = (...xs) => { let h = 2166136261; for (const ch of xs.join("|")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const stream = (...xs) => rng(hash(...xs));
  const betaDraw = (e, r) => { const x = gamma(e.k + 1, r), y = gamma(e.n - e.k + 1, r); return x / (x + y); };
  const betaMean = (e) => (e.k + 1) / (e.n + 2);

  // ---------- The agent-based model (data/sim_params.json, scripts/build_sim_params.py) ----------
  // Agents each season: filers refile or file for the first time (contagion from same-role companies); the SEC rule
  // blocks a refile under Rule 14a-8(i)(12); companies exclude, or commit and end the proposal; votes carry last
  // year's figure forward with the recorded spread. "You" file every season from the first one you can reach.
  function setup() {
    const cos = P.companies;
    const asks = D.asks.map((a) => a.id);
    const role = new Map(cos.map((c) => [c.ticker, c.tier]));
    const cells = new Map();
    cos.forEach((c) => asks.forEach((a) => cells.set(`${c.ticker}|${a}`, { co: c.ticker, ask: a, votes: [], filed: new Set(), pending: [], critical: false, allCritical: false })));
    P.cells.forEach((x) => {
      const c = cells.get(`${x.company}|${x.ask}`);
      if (!c) return;
      c.allCritical = !!x.all_critical;
      Object.entries(x.seasons).forEach(([y, list]) => {
        const yr = +y;
        // A season counts as filed when a filer not critical of ESG filed (any filer, for pairs only they filed on).
        if (x.all_critical || list.some((p) => !p.critical)) c.filed.add(yr);
        list.forEach((p) => {
          if (p.status === "upcoming") c.pending.push(yr);
          if (p.support != null) c.votes.push({ year: yr, support: p.support, critical: p.critical });
          if (p.critical) c.critical = true;
        });
      });
    });
    const last = Math.max(...P.seasons_observed);
    // The first season a new filer can reach at each company: the next one, unless its filing deadline has passed.
    const firstSeason = new Map(cos.map((c) => [c.ticker, c.next_deadline && c.next_deadline < todayIso() ? last + 2 : last + 1]));
    return { E: P.estimates, cos, asks, role, cells, last, thr: P.thresholds, firstSeason };
  }
  // Rule 14a-8(i)(12), as scripts/build_sim_params.py applies it: one figure a year on the subject, the highest vote
  // on a proposal not filed from a critical stance on ESG (or, where every filing on the pair was, the highest).
  function yearly(votes, allCritical) {
    const by = new Map();
    votes.forEach((x) => { if (x.support != null && (allCritical || !x.critical)) by.set(x.year, Math.max(by.get(x.year) ?? -1, x.support)); });
    return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([year, support]) => ({ year, support }));
  }
  function locked(votes, season, thr, allCritical) {
    const v = yearly(votes, allCritical);
    if (!v.length) return false;
    const lastV = v[v.length - 1];
    if (season - lastV.year > thr.recent_years) return false;
    const count = v.filter((x) => x.year >= season - thr.lookback_years && x.year < season).length;
    if (!count) return false;
    return lastV.support < thr.values[Math.min(count, thr.values.length) - 1];
  }
  // The bar the next vote must clear for a refile to be allowed after it: 5% on the first vote in five years, 15% on
  // the second, 25% on the third or later.
  function nextBar(co, ask, season) {
    const cell = S.M.cells.get(`${co}|${ask}`);
    const v = cell ? yearly(cell.votes, cell.allCritical) : [];
    const count = v.filter((x) => x.year >= season - P.thresholds.lookback_years && x.year < season).length;
    return { count, bar: P.thresholds.values[Math.min(count, P.thresholds.values.length - 1)] };
  }

  // An ask no one has filed yet (the planner's "ask-new-*" asks) has no record: add an empty one at every company, so
  // the model plays it as a first filing everywhere instead of reporting the company as not modelled.
  function ensureAsk(ask) {
    if (!ask || !S.M || S.M.cells.has(`${S.M.cos[0].ticker}|${ask}`)) return;
    S.M.cos.forEach((c) => S.M.cells.set(`${c.ticker}|${ask}`, { co: c.ticker, ask, votes: [], filed: new Set(), pending: [], critical: false, allCritical: false }));
  }

  // The first season a refile is allowed: the next one unless the rule blocks it (then the season the block ends).
  function openSeason(co, ask) {
    const cell = S.M.cells.get(`${co}|${ask}`);
    let s = S.M.last + 1;
    while (cell && locked(cell.votes, s, P.thresholds, cell.allCritical) && s < S.M.last + 8) s += 1;
    return s;
  }

  let MAXSUP = 60;
  const clamp = (x) => Math.max(0.5, Math.min(MAXSUP, x));

  function runAsk(M, ask, plan, scen, run, seed) {
    const E = M.E;
    const r = stream(seed, run, ask, "rates");
    const draw = {
      refile: betaDraw(E.refile, r), lapsed: betaDraw(E.lapsed_refile, r),
      exposed: betaDraw(E.new_pair_exposed, r), unexposed: betaDraw(E.new_pair_unexposed, r),
      cFirst: betaDraw(E.commitment_first, r), cRefile: betaDraw(E.commitment_refile, r),
      excl: betaDraw(E.exclusion_latest || E.exclusion, r),
    };
    const prior = P.ask_support[ask] || {};
    const pool = prior.values && prior.values.length ? prior.values : Object.values(P.ask_support).flatMap((a) => a.values || []);
    const logSd = E.support_delta.log_sd || 0.5;
    const firstVote = (rr) => pool[Math.floor(rr() * pool.length)];
    const nextVote = (lastSup, rr) => lastSup * Math.exp(logSd * normal(rr));
    const st = new Map();
    M.cos.forEach((c) => {
      const base = M.cells.get(`${c.ticker}|${ask}`);
      st.set(c.ticker, { votes: base.votes.map((v) => ({ ...v })), filed: new Set(base.filed), committed: false, ever: base.filed.size > 0, allCritical: base.allCritical });
    });
    // Proposals already on a ballot that has not met yet get their vote first.
    M.cos.forEach((c) => {
      M.cells.get(`${c.ticker}|${ask}`).pending.forEach((yr) => {
        const s = st.get(c.ticker), rr = stream(seed, run, ask, "pending", c.ticker);
        const lastV = s.votes.filter((v) => !v.critical).at(-1);
        s.votes.push({ year: yr, support: clamp(lastV ? nextVote(lastV.support, rr) : firstVote(rr)) });
      });
    });
    const mine = new Set(plan.targets.filter((t) => t.ask === ask).map((t) => t.co));
    const out = {};
    for (let season = M.last + 1; season <= scen.horizon; season++) {
      const prevFiled = new Set(M.cos.filter((c) => st.get(c.ticker).filed.has(season - 1)).map((c) => c.ticker));
      const row = {};
      for (const c of M.cos) {
        const rr = stream(seed, run, ask, season, c.ticker);
        const s = st.get(c.ticker);
        if (s.committed) { row[c.ticker] = "committed"; continue; }
        const isMine = mine.has(c.ticker) && season >= (M.firstSeason.get(c.ticker) || M.last + 1);
        let p;
        if (locked(s.votes, season, M.thr, s.allCritical)) { row[c.ticker] = "blocked"; continue; }
        if (isMine) p = 1;
        else if (prevFiled.has(c.ticker)) p = draw.refile;
        else {
          const exposed = [...prevFiled].some((t) => t !== c.ticker && M.role.get(t) === c.tier);
          p = s.ever ? draw.lapsed : exposed ? draw.exposed : draw.unexposed;
        }
        if (rr() >= p) continue;
        const first = !s.ever;
        s.ever = true;
        s.filed.add(season);
        const pc = (first ? draw.cFirst : draw.cRefile) * (isMine && plan.lead ? scen.leadMult : 1);
        if (rr() < draw.excl) row[c.ticker] = "excluded";
        else if (rr() < pc) { s.committed = true; row[c.ticker] = "commit"; }
        else {
          const lastV = s.votes.filter((v) => !v.critical).at(-1);
          const sup = clamp(lastV ? nextVote(lastV.support, rr) : firstVote(rr));
          s.votes.push({ year: season, support: sup });
          row[c.ticker] = sup;
        }
      }
      out[season] = row;
    }
    return out;
  }
  // Many runs of one plan; for its target, the share of runs in each state each season.
  function simulate(plan, scen, runs = scen.runs, seed = 7) {
    const t = plan.targets[0];
    const states = {};
    for (let i = 0; i < runs; i++) {
      const o = runAsk(S.M, t.ask, plan, scen, i, seed);
      Object.entries(o).forEach(([season, row]) => {
        const v = row[t.co];
        const k = v === "commit" || v === "committed" ? "commit" : typeof v === "number" ? (v >= nextBarFor(t, +season, o) ? "voteOk" : "voteLow") : v || "none";
        states[season] = states[season] || { commit: 0, voteOk: 0, voteLow: 0, excluded: 0, blocked: 0, none: 0 };
        states[season][k] += 1;
      });
    }
    return { runs, states };
  }
  // In a run, the bar a scenario vote had to clear: counted from recorded votes plus the run's own earlier votes.
  function nextBarFor(t, season, o) {
    const base = nextBar(t.co, t.ask, season);
    let count = base.count;
    for (let y = S.M.last + 1; y < season; y++) if (typeof (o[y] || {})[t.co] === "number" && y >= season - P.thresholds.lookback_years) count += 1;
    return P.thresholds.values[Math.min(count, P.thresholds.values.length - 1)];
  }

  // ---------- Names and lookups ----------
  const allAsks = () => D.asks.concat(window.NEW_ASKS ? window.NEW_ASKS.list : []); // asks with no precedent too
  const askOf = (id) => allAsks().find((a) => a.id === id) || { id, label: id };
  const coOf = (key) => D.companies.find((c) => (c.id || c.ticker) === key || c.ticker === key) || null;
  const orgName = (id) => { if (id === window.PRIVATE_INVESTOR) return "a private investor"; const n = D.nodes.get(id); return n ? n.label : id; };
  const tickerOf = (plan) => { const c = coOf(plan.co); return c && c.ticker && !/^(private|UNVERIFIED)$/i.test(c.ticker) ? c.ticker : ""; };
  const nameOf = (plan) => (coOf(plan.co) || { name: plan.co }).name;
  // Fund families with Form N-PX records here (fund_votes.json) and the 13F filer each belongs to (holdings.json).
  const FAMILY_13F = { "BlackRock (iShares)": "blackrock", Vanguard: "vanguard", Parnassus: "parnassus-investments", "TIAA-CREF": "nuveen-tiaa", "Impax (Pax)": "impax", Domini: "domini-impact-investments", "State Street (SPDR)": "state-street", Fidelity: "fidelity" };

  // ---------- Question 1: the support range and the resubmission bars ----------
  // The support-range rule: the start, then every past miss of the same rule applied to it.
  function rangeFor(ticker, ask) {
    const last = F.latest[`${ticker}|${ask}`];
    const v = F.ask_votes[ask] || [];
    const kind = last ? "refile" : "first";
    const start = last ? last.support : v.length ? median(v) : F.all_votes_median;
    const basis = last ? `the latest vote on this ask here, ${pct(last.support, 1)} in ${last.season}` : v.length ? `the median of this ask's ${plural(v.length, "recorded vote")} at other companies, ${pct(start, 1)}` : `the median of all recorded AI votes, ${pct(start, 1)} (this ask has no recorded vote)`;
    const cap = F.max_recorded ? Math.min(100, 1.1 * F.max_recorded) : 100;
    const dots = (F.errors[kind] || []).map((e) => Math.min(cap, start * Math.exp(e))).sort((a, b) => a - b);
    return { kind, start, basis, last, cap, dots };
  }
  // Charts are drawn at the width they are shown at, so their 12px text stays 12px (not scaled with the box).
  const chartW = () => { const cw = el.clientWidth || 740; return Math.max(280, Math.min(900, cw - (cw < 600 ? 92 : 80))); };
  const allVotes = () => Object.values(F.by_season).map((v) => v.support);

  // At a dual-class company, with the controlling holders' votes all cast against, support among the other votes
  // cast at the latest vote was at least s / (1 - c) (more, since not every share votes). Moved from the planner.
  function dualFloor(t, r) {
    const ctl = (F.control || {})[t];
    if (!ctl || !r.last) return "";
    const floor = Math.min(100, r.last.support / (1 - ctl.pct / 100));
    return `<p class="ticker"><strong>Dual-class control:</strong> ${esc(ctl.who)}, ${pct(ctl.pct, ctl.pct % 1 ? 1 : 0)} of voting power${ctl.source_url ? ` <a class="src" href="${esc(ctl.source_url)}" target="_blank" rel="noopener">[company]</a>` : ""}. Using that figure from this site's current company record at the ${esc(r.last.season)} vote: if those votes were all cast against, support among all other votes cast was at least ${pct(Math.floor(floor * 10) / 10, 1)}.</p>`;
  }
  function q1(plan, t) {
    const r = rangeFor(t, plan.ask);
    const season = S.M.cells.has(`${t}|${plan.ask}`) ? openSeason(t, plan.ask) : S.M.last + 1;
    const blockedNote = season > S.M.last + 1 ? `<p class="status-note"><strong>A refile can be excluded until ${season}:</strong> the last vote here fell under the bar it needed (Rule 14a-8(i)(12)), so the company may exclude this ask in ${S.M.last + 1}${season > S.M.last + 2 ? `–${season - 1}` : ""}. The chart is for the first season it can return.</p>` : "";
    const nb = S.M.cells.has(`${t}|${plan.ask}`) ? nextBar(t, plan.ask, season) : { count: 0, bar: 5 };
    const bars = P.thresholds.values;
    const above = (b) => r.dots.filter((d) => d >= b).length;
    const naive = (b) => allVotes().filter((s) => s >= b).length / allVotes().length;
    const B = F.backtest.bars || {};
    // A quantile dot plot: each dot is one past miss of the rule applied to this plan's start, stacked in 2-point bins.
    const W = chartW(), H = 212, m = { l: 16, r: 20, t: 30, b: 34 };
    const xMax = Math.max(30, Math.ceil(Math.max(...r.dots, r.start) / 10) * 10);
    const x = (v) => m.l + (v / xMax) * (W - m.l - m.r);
    const bin = (W - m.l - m.r) / xMax >= 13 ? 1 : 2, stacks = new Map();
    const rad = Math.min(6, ((W - m.l - m.r) / (xMax / bin)) / 2 - 0.5);
    let svg = `<svg class="sim-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`${plural(r.dots.length, "dot")}, one per past miss of the rule; ${above(nb.bar)} at or above the ${nb.bar}% bar`)}">`;
    for (let g = 0; g <= xMax; g += 10) svg += `<line x1="${x(g)}" x2="${x(g)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--line)"/><text x="${x(g)}" y="${H - m.b + 16}" text-anchor="middle" font-size="12" fill="var(--ink-soft)">${g}%</text>`;
    r.dots.forEach((d) => {
      const b = Math.floor(d / bin), k = stacks.get(b) || 0;
      stacks.set(b, k + 1);
      const cx = x(b * bin + bin / 2), cy = H - m.b - rad - 1 - k * (2 * rad + 1);
      svg += `<circle cx="${cx}" cy="${Math.max(m.t + rad, cy)}" r="${rad}" fill="${d >= nb.bar ? "var(--scenario)" : "var(--surface)"}" stroke="var(--scenario)" stroke-width="1.5"><title>${pct(d, 1)}</title></circle>`;
    });
    bars.forEach((b) => {
      const on = b === nb.bar;
      // Labels sit above the lines, centred on them, so none overlaps its line.
      svg += `<line x1="${x(b)}" x2="${x(b)}" y1="${m.t - 6}" y2="${H - m.b}" stroke="${on ? "var(--ink)" : "var(--ink-soft)"}" stroke-width="${on ? 2 : 1}" stroke-dasharray="${on ? "" : "4 4"}"/><text x="${x(b)}" y="${m.t - 12}" text-anchor="middle" font-size="12" font-weight="${on ? 600 : 400}" fill="var(--ink)">${b}%${on ? " bar" : ""}</text>`;
    });
    svg += "</svg>";
    const head = window.figHead ? window.figHead(`Projected support, ${nameOf(plan)}, ${askOf(plan.ask).label}, ${season}`, `Percent of votes cast for ÷ (for + against). Start: ${r.basis}. Each dot is one past miss of the same rule (${plural(r.dots.length, r.kind === "refile" ? "refile" : "first filing")}, 2024–2026) applied to that start.`) : "";
    const key = `<div class="chart-key sim-key"><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="var(--scenario)"/></svg> At or above the ${nb.bar}% bar</span><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="var(--surface)" stroke="var(--scenario)" stroke-width="1.5"/></svg> Below it</span><span><svg width="22" height="12" aria-hidden="true"><line x1="0" x2="22" y1="6" y2="6" stroke="var(--ink-soft)" stroke-dasharray="4 4"/></svg> Rule 14a-8(i)(12) bars</span></div>`;
    const src = window.figSource ? window.figSource(`8-K vote results in data/forecast.json; ${NOTE}`) : "";
    const rows = bars.map((b) => `<tr${b === nb.bar ? ' class="sim-row-on"' : ""}><th scope="row">${b}%${b === nb.bar ? " (this vote's bar)" : ""}</th><td>${above(b)} of ${r.dots.length} (${share(above(b) / r.dots.length)})</td><td>${share(naive(b))}</td><td>${B[b] ? `${B[b].brier_rule} against ${B[b].brier_base}: ${B[b].brier_rule < B[b].brier_base ? "better" : "worse"} than the naive rule` : "–"}</td></tr>`).join("");
    return `<section class="pl-card pl-wide sim-q" aria-labelledby="sim-h-q1"><h3 id="sim-h-q1"><span class="sim-qn">1</span>Would the vote clear the bar to file again?</h3>
      ${blockedNote}<p>${nb.count ? `This ask has gone to a vote here ${plural(nb.count, "time")} in the last five years, so` : "This would be the first vote on this ask here in five years, so"} the ${season} vote must reach <strong>${nb.bar}%</strong> for the company to have to accept a refile the next season. <strong>${above(nb.bar)} of ${r.dots.length}</strong> dots reach it.</p>
      <figure class="card chart-card fig">${head}${key}<div class="chart-scroll">${svg}</div>${src}</figure>
      <div class="table-wrap"><table><caption class="visually-hidden">Chance of clearing each bar, with the naive rule and the backtest</caption><thead><tr><th scope="col">Bar</th><th scope="col">Dots at or above</th><th scope="col">Naive rule: share of all recorded AI votes at or above</th><th scope="col">Backtest (Brier score, lower is better): this rule against the naive rule</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${dualFloor(t, r)}
      <p class="ticker"><strong>Tested how:</strong> each of ${F.backtest.cases} votes in ${F.backtest.seasons.join(" and ")} was scored using only the misses from earlier seasons, against the naive rule. A Brier score is the average squared gap between the chance given and what happened (0 is perfect). ${r.kind === "first" ? "This is a first filing here, the weaker case: first filings landed in the rule's middle band " + F.backtest.by_kind.first.inside + " of " + F.backtest.by_kind.first.n + " times, refiles " + F.backtest.by_kind.refile.inside + " of " + F.backtest.by_kind.refile.n + "." : `Refiles landed in the rule's middle band ${F.backtest.by_kind.refile.inside} of ${F.backtest.by_kind.refile.n} times.`} With this few past votes, read the dots as rough. ${NOTE}</p></section>`;
  }

  // ---------- Question 2: this ask at other companies ----------
  function q2(plan, t) {
    const list = Object.entries(F.by_season).filter(([k]) => k.split("|")[1] === plan.ask).map(([k, v]) => ({ co: k.split("|")[0], ...v })).sort((a, b) => a.season - b.season || a.support - b.support);
    if (!list.length) return `<section class="pl-card pl-wide sim-q" aria-labelledby="sim-h-q2"><h3 id="sim-h-q2"><span class="sim-qn">2</span>What did this ask get at other companies?</h3><p>No recorded vote on this ask yet in this site's records. Across all recorded AI votes the median was ${pct(F.all_votes_median, 1)}.</p></section>`;
    const seasons = [...new Set(list.map((v) => v.season))];
    const W = chartW(), row = 34, m = { l: 52, r: 20, t: 8, b: 30 }, H = m.t + m.b + row * seasons.length;
    const xMax = Math.max(30, Math.ceil(Math.max(...list.map((v) => v.support)) / 10) * 10);
    const x = (v) => m.l + (v / xMax) * (W - m.l - m.r);
    let svg = `<svg class="sim-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`${plural(list.length, "recorded vote")} on ${askOf(plan.ask).label}, by season`)}">`;
    for (let g = 0; g <= xMax; g += 10) svg += `<line x1="${x(g)}" x2="${x(g)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--line)"/><text x="${x(g)}" y="${H - m.b + 16}" text-anchor="middle" font-size="12" fill="var(--ink-soft)">${g}%</text>`;
    P.thresholds.values.forEach((b) => { svg += `<line x1="${x(b)}" x2="${x(b)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink-soft)" stroke-dasharray="4 4"/>`; });
    seasons.forEach((s, i) => {
      const cy = m.t + row * i + row / 2;
      svg += `<text x="${m.l - 10}" y="${cy + 4}" text-anchor="end" font-size="12" fill="var(--ink-soft)">${s}</text>`;
      list.filter((v) => v.season === s).forEach((v) => {
        const here = v.co === t;
        svg += `<circle cx="${x(v.support)}" cy="${cy}" r="${here ? 7 : 5}" fill="${here ? "var(--accent)" : "var(--blue-mid)"}" stroke="${here ? "var(--ink)" : "none"}" stroke-width="2"><title>${esc(v.co)} ${s}: ${pct(v.support, 1)}</title></circle>`;
        if (here) svg += `<text x="${x(v.support)}" y="${cy - 10}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink)">${esc(t)}</text>`;
      });
    });
    svg += "</svg>";
    const sup = list.map((v) => v.support);
    const head = window.figHead ? window.figHead(`Recorded votes on ${askOf(plan.ask).label}, ${seasons[0]}–${seasons.at(-1)}`, `Percent of votes cast for ÷ (for + against), ${plural(list.length, "vote")} at ${plural(new Set(list.map((v) => v.co)).size, "company", "companies")}; the highest per company and season; filers critical of ESG left out.`) : "";
    const key = `<div class="chart-key sim-key"><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="var(--accent)" stroke="var(--ink)" stroke-width="1.5"/></svg> ${esc(nameOf(plan))}</span><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="var(--blue-mid)"/></svg> Other companies</span><span><svg width="22" height="12" aria-hidden="true"><line x1="0" x2="22" y1="6" y2="6" stroke="var(--ink-soft)" stroke-dasharray="4 4"/></svg> 5%, 15%, 25% bars</span></div>`;
    return `<section class="pl-card pl-wide sim-q" aria-labelledby="sim-h-q2"><h3 id="sim-h-q2"><span class="sim-qn">2</span>What did this ask get at other companies?</h3>
      <p>Lowest ${pct(Math.min(...sup), 1)}, median ${pct(median(sup), 1)}, highest ${pct(Math.max(...sup), 1)}. ${sup.filter((s) => s >= 15).length} of ${sup.length} reached 15%.${!F.latest[`${t}|${plan.ask}`] && (F.ask_votes[plan.ask] || []).length !== sup.length ? ` Question 1 starts from all ${(F.ask_votes[plan.ask] || []).length} recorded votes on this ask (median ${pct(median(F.ask_votes[plan.ask]), 1)}), as its backtest did; this chart keeps the highest vote per company and season.` : ""}</p>
      <figure class="card chart-card fig">${head}${key}<div class="chart-scroll">${svg}</div>${window.figSource ? window.figSource("8-K vote results (data/forecast.json, from data/proposals.json);") : ""}</figure>
      <details><summary>The same votes as a table</summary><div class="table-wrap"><table><thead><tr><th scope="col">Company</th><th scope="col">Season</th><th scope="col">Support</th><th scope="col">Source</th></tr></thead><tbody>${list.slice().reverse().map((v) => `<tr><td>${esc(v.co)}</td><td>${v.season}</td><td class="num">${pct(v.support, 1)}</td><td>${link(v.source_url, "8-K")}</td></tr>`).join("")}</tbody></table></div></details>
      <p class="ticker">The record, not a model.</p></section>`;
  }

  // ---------- Question 3: fund families' votes on this ask and their stakes here ----------
  function q3(plan, t) {
    const fam = Object.entries((F.family_for || {})[plan.ask] || {});
    const stake = (inv) => (D.holdings.find((h) => h.investor === inv && h.company === t) || null);
    const rows = fam.map(([f, v]) => ({ f, rate: v.n ? v.for / v.n : 0, v, h: FAMILY_13F[f] ? stake(FAMILY_13F[f]) : null }))
      .sort((a, b) => (b.h ? b.h.ownership_pct : 0) - (a.h ? a.h.ownership_pct : 0) || b.rate - a.rate);
    // Large holders here with no Form N-PX record on this site (State Street, Fidelity, ...): their stake, no votes.
    const named = new Set(Object.values(FAMILY_13F));
    const others = D.holdings.filter((h) => h.company === t && !named.has(h.investor) && (h.ownership_pct || 0) >= 1).sort((a, b) => b.ownership_pct - a.ownership_pct);
    const unrev = fam.reduce((n, [, v]) => n + (v.unreviewed || 0), 0), all = fam.reduce((n, [, v]) => n + v.n, 0);
    const always = rows.filter((r) => r.h && r.rate === 1).reduce((s, r) => s + r.h.ownership_pct, 0);
    const never = rows.filter((r) => r.h && r.rate === 0).reduce((s, r) => s + r.h.ownership_pct, 0);
    const bar = (w, cls) => `<span class="sim-bar" aria-hidden="true"><i class="${cls}" data-w="${Math.max(0, Math.min(100, w)).toFixed(1)}"></i></span>`;
    const maxStake = Math.max(1, ...rows.map((r) => (r.h ? r.h.ownership_pct : 0)), ...others.map((h) => h.ownership_pct));
    const body = rows.map((r) => `<tr><th scope="row">${esc(r.f)}</th><td>${bar(100 * r.rate, "sim-bar-for")} FOR on ${r.v.for} of ${r.v.n}</td><td>${r.h ? `${bar((100 * r.h.ownership_pct) / maxStake, "sim-bar-own")} ${pct(r.h.ownership_pct, 2)}${link(r.h.source_url, "13F")}` : "<span class=\"ticker\">no 13F stake on file</span>"}</td></tr>`).join("")
      + others.map((h) => `<tr><th scope="row">${esc(D.investors.get(h.investor) || orgName(h.investor))}</th><td><span class="ticker">no Form N-PX record on this site</span></td><td>${bar((100 * h.ownership_pct) / maxStake, "sim-bar-own")} ${pct(h.ownership_pct, 2)}${link(h.source_url, h.pct_basis && /13F/.test(h.pct_basis) ? "13F" : "holdings")}</td></tr>`).join("");
    return `<section class="pl-card pl-wide sim-q" aria-labelledby="sim-h-q3"><h3 id="sim-h-q3"><span class="sim-qn">3</span>How did the big fund families vote on this ask, and how much of ${esc(nameOf(plan))} do they hold?</h3>
      ${rows.length || others.length ? `<p>${rows.length ? `${rows.some((r) => r.h && r.rate === 1) ? `Families whose funds voted FOR this ask every time hold ${pct(always, always > 0 && always < 0.1 ? 2 : 1)} of ${esc(nameOf(plan))}'s shares` : `No family whose funds voted FOR this ask every time has a 13F stake in ${esc(nameOf(plan))} on file`}; ${rows.some((r) => r.h && r.rate === 0) ? `families that never did hold ${pct(never, never > 0 && never < 0.1 ? 2 : 1)}` : "no family that never did has one on file"}.` : "No Form N-PX record on this ask in this site's records."} Shares held are not votes cast, and support is counted over votes cast, so this is a sense of scale, not a vote count.</p>
      <figure class="card chart-card fig">${window.figHead ? window.figHead(`Fund families on ${askOf(plan.ask).label}, and their stakes in ${nameOf(plan)}`, "Left: proposals on this ask their funds voted FOR (Form N-PX, July 2023 to June 2026). Right: shares held over shares outstanding (13F, latest quarter).") : ""}
        <div class="table-wrap"><table class="sim-fam"><thead><tr><th scope="col">Family or manager</th><th scope="col">Votes on this ask</th><th scope="col">Stake in ${esc(nameOf(plan))}</th></tr></thead><tbody>${body}</tbody></table></div>
        ${window.figSource ? window.figSource("SEC Form N-PX (data/fund_votes.json) and Form 13F (data/holdings.json);") : ""}</figure>
      <p class="ticker">N-PX covers the named funds (for example iShares Core S&amp;P 500 for BlackRock, the Vanguard index trusts), while 13F covers everything the manager holds, and BlackRock and Vanguard let some fund holders vote their own shares. ${all ? `<span class="unverified">Matched automatically; ${unrev} of ${all} not yet reviewed by a person.</span>` : ""} The record of past votes, not a prediction of the next one.</p>` : `<p>No fund-family votes or stakes on file for ${esc(nameOf(plan))}.</p>`}</section>`;
  }

  // ---------- Question 4: commitment, exclusion, and whether commitments were kept ----------
  function q4(plan, t) {
    const E = P.estimates;
    const cell = S.M.cells.get(`${t}|${plan.ask}`);
    const first = !cell || cell.filed.size === 0;
    const lit = P.literature.find((l) => l.id === "lead_investor");
    const row = (label, e, on) => `<tr${on ? ' class="sim-row-on"' : ""}><th scope="row">${esc(label)}</th><td><span class="sim-bar" aria-hidden="true"><i class="sim-bar-for" data-w="${((100 * e.k) / e.n).toFixed(1)}"></i></span> ${e.k} of ${e.n}</td><td>about ${share(betaMean(e))}</td></tr>`;
    const statuses = {};
    ((C && C.commitments) || []).forEach((c) => { statuses[c.status] = (statuses[c.status] || 0) + 1; });
    const here = ((C && C.commitments) || []).filter((c) => c.company === t);
    const past = cell ? [...cell.filed].sort().map((y) => { const v = cell.votes.filter((x) => x.year === y && !x.critical).map((x) => pct(x.support, 1)); return `${y}${v.length ? ` (${v.join(", ")})` : ""}`; }) : [];
    return `<section class="pl-card pl-wide sim-q" aria-labelledby="sim-h-q4"><h3 id="sim-h-q4"><span class="sim-qn">4</span>How likely is a company commitment, or an exclusion?</h3>
      <p>${first ? "Your plan would be the first filing of this ask here" : `This ask was filed here in ${past.join("; ")}, so your plan is a refile`}. In this site's records every company commitment came on a first filing.</p>
      <div class="table-wrap"><table class="sim-fam"><caption class="visually-hidden">Outcome rates from this site's records</caption><thead><tr><th scope="col">Outcome, counted per company, ask and season</th><th scope="col">Recorded</th><th scope="col">Rate used (with so few cases, about)</th></tr></thead><tbody>
        ${row("The company commits and the proposal is withdrawn, first filing", E.commitment_first, first)}
        ${row("The company commits, refile", E.commitment_refile, !first)}
        ${E.exclusion_latest ? row(`The company excludes the proposal, ${E.exclusion_latest.season} (no SEC staff review)`, E.exclusion_latest, true) : ""}
        ${E.exclusion_before ? row(`The company excludes it, seasons with SEC staff review (to ${E.exclusion_before.until})`, E.exclusion_before, false) : ""}
      </tbody></table></div>
      <p>Commitments kept: of ${plural(Object.values(statuses).reduce((a, b) => a + b, 0), "recorded commitment")}, ${Object.entries(statuses).map(([s, n]) => `${n} ${esc(s)}`).join(", ")} (judged from the company's own documents).${here.length ? ` At ${esc(nameOf(plan))}: ${here.map((c) => `${esc(c.promised)} (${esc(c.status)})${link(c.commitment_source_url)}`).join("; ")}.` : ""}</p>
      <p class="ticker"><strong>Limit:</strong> ${E.commitment.k} commitments and ${E.exclusion.k} exclusions in all, too few to backtest. The rate used adds one success and one failure to the count (k+1 of n+2), so a zero does not read as impossible. Leading a coalition: ${esc(lit.label.toLowerCase())}${link(lit.source_url, "study")}, a study of investor-network dialogues, not filings; question 5 applies it as an assumption. ${NOTE}</p></section>`;
  }

  // ---------- Question 5: the path over three seasons, alone and leading a coalition ----------
  // Colours in styles.css (.sim-st-*): green for the scenario's outcomes, grey for the rule's block.
  const STATES = [
    ["commit", "Company committed"],
    ["voteOk", "Vote cleared the next bar"],
    ["voteLow", "Vote below the next bar"],
    ["excluded", "Excluded"],
    ["blocked", "Blocked from refiling"],
    ["none", "Not filed yet (deadline passed)"],
  ];
  function q5(plan, t) {
    if (!S.M.cells.has(`${t}|${plan.ask}`)) return `<section class="pl-card pl-wide sim-q" aria-labelledby="sim-h-q5"><h3 id="sim-h-q5"><span class="sim-qn">5</span>If you keep filing, where does it end in three seasons?</h3><p>Not modelled for ${esc(nameOf(plan))}: the model covers US-listed companies under the SEC's proposal rule only.</p></section>`;
    const scen = { horizon: S.M.last + 3, leadMult: P.literature.find((l) => l.id === "lead_investor").value, runs: 400 };
    const key = `${plan.co}|${plan.ask}`;
    if (!S.cache[key]) S.cache[key] = [false, true].map((lead) => simulate({ targets: [{ co: t, ask: plan.ask }], lead }, scen));
    const res = S.cache[key];
    const seasons = Object.keys(res[0].states).map(Number);
    const bars = (R) => seasons.map((s) => {
      const st = R.states[s];
      return `<div class="sim-path-row"><span class="sim-path-y">${s}</span><span class="sim-path-bar" role="img" aria-label="${esc(`${s}: ${STATES.filter(([k]) => st[k]).map(([k, l]) => `${l} ${share(st[k] / R.runs)}`).join(", ")}`)}">${STATES.map(([k, l]) => (st[k] ? `<i class="sim-st-${k}" data-w="${((100 * st[k]) / R.runs).toFixed(1)}" title="${esc(`${l}: ${share(st[k] / R.runs)}`)}"></i>` : "")).join("")}</span></div>`;
    }).join("");
    const last = seasons.at(-1);
    const c0 = res[0].states[last].commit / res[0].runs, c1 = res[1].states[last].commit / res[1].runs;
    const B = P.backtest;
    return `<section class="pl-card pl-wide sim-q" aria-labelledby="sim-h-q5"><h3 id="sim-h-q5"><span class="sim-qn">5</span>If you keep filing, where does it end in three seasons, and what does a coalition change?</h3>
      <p>${openSeason(t, plan.ask) > S.M.firstSeason.get(t) ? `A refile can be excluded until ${openSeason(t, plan.ask)} (Rule 14a-8(i)(12)), so ${openSeason(t, plan.ask) > last ? `every season to ${last} shows it blocked` : `filing starts in ${openSeason(t, plan.ask)}`}` : `Filing every season from ${S.M.firstSeason.get(t)}`}: the company has committed by ${last} in <strong>${share(c0)}</strong> of runs on your own, and <strong>${share(c1)}</strong> leading a coalition.</p>
      <figure class="card chart-card fig">${window.figHead ? window.figHead(`Simulated proposal outcomes by season, ${nameOf(plan)}, ${askOf(plan.ask).label}, ${seasons[0]}–${last}`, `Share of ${scen.runs} runs of this site's agent-based model in each state, on your own and leading a coalition.`) : ""}
        <div class="chart-key sim-key">${STATES.map(([k, l]) => `<span><i class="sim-swatch sim-st-${k}" aria-hidden="true"></i> ${esc(l)}</span>`).join("")}</div>
        <div class="sim-paths"><div><p class="sim-path-h">On your own</p>${bars(res[0])}</div><div><p class="sim-path-h">Leading a coalition (×${scen.leadMult} on the chance of a commitment, an assumption)</p>${bars(res[1])}</div></div>
        ${window.figSource ? window.figSource(`scenario computed by this site from data/sim_params.json, not a forecast and not advice;`) : ""}</figure>
      <p class="ticker"><strong>How it works:</strong> each run draws every rate from its own uncertainty, then plays the seasons: other filers refile or file, the company excludes (at the ${P.estimates.exclusion_latest ? P.estimates.exclusion_latest.season : "latest"} rate), commits, or lets it go to a vote, votes carry last year's figure forward with the recorded spread, and the 5/15/25% rule blocks refiles. <strong>Tested how:</strong> the filing rates were fitted on ${B.fit_seasons.join(", ")} and checked on ${B.test_season}: refiles expected ${B.refiled.expected}, recorded ${B.refiled.actual}; first filings expected ${B.new_pairs.expected}, recorded ${B.new_pairs.actual}; carrying last year's support forward missed by ${B.support_error.same_as_last_year_mae} points on average across ${B.support_error.n} refiles. Commitments are too rare to test. <strong>Not modelled:</strong> letters, meetings, exempt solicitations, lawsuits over exclusions, and the SEC's proposed rescission of Rule 14a-8.</p></section>`;
  }

  // ---------- Agent role-play: one brief per actor, from this site's records for the chosen plan ----------
  // Owner, 2026-12-10: "a set of agents that each take the persona of a different actor ... and see what they might
  // say to each other." Following Knowledge Lab's work (plan, "What to borrow"): each persona gets its own records,
  // not a label; the round table bridges actors that rarely meet; it is labelled exploratory, never data.
  function facts(plan, t) {
    const ask = askOf(plan.ask), co = nameOf(plan), r = rangeFor(t, plan.ask);
    const E = P.estimates, os = S.M.cells.has(`${t}|${plan.ask}`) ? openSeason(t, plan.ask) : S.M.last + 1, nb = S.M.cells.has(`${t}|${plan.ask}`) ? nextBar(t, plan.ask, os) : { bar: 5 };
    const cell = (P.cells || []).find((x) => x.company === t && x.ask === plan.ask);
    const hist = cell ? Object.entries(cell.seasons).map(([y, list]) => `${y}: ${list.map((x) => `${x.support != null ? `${x.support}% support` : x.status}${x.critical ? " (a proposal from a filer critical of ESG)" : ""}`).join(", ")}`).join("; ") : "no earlier filing of this ask here";
    const otherAsks = (P.cells || []).filter((x) => x.company === t && x.ask !== plan.ask).map((x) => `${askOf(x.ask).label} (${Object.entries(x.seasons).map(([y, l]) => `${y}: ${l.map((p) => (p.support != null ? `${p.support}%` : p.status)).join(", ")}`).join("; ")})`);
    const sc = (P.companies || []).find((c) => c.ticker === t) || {};
    const ctl = F.control[t];
    const fam = (f) => { const v = ((F.family_for || {})[plan.ask] || {})[f]; const h = D.holdings.find((x) => x.investor === FAMILY_13F[f] && x.company === t); const pt = (D.passThrough || {})[f]; return `${v ? `its funds voted FOR this ask on ${v.for} of ${v.n} proposals (Form N-PX, 2023-2026)` : "no Form N-PX record on this ask"}; ${h ? `it holds ${pct(h.ownership_pct, 2)} of ${co}'s shares (13F)` : "no 13F stake on file here"}${pt ? `; pass-through voting: ${pt.note}` : ""}`; };
    const filers = Object.entries(P.filers[plan.ask] || {}).sort((a, b) => b[1] - a[1]);
    const holders = new Set(P.holders[t] || []);
    const labs = ((D.pathways && D.pathways.ties) || []).filter((x) => x.from === t.toLowerCase());
    const labName = (id) => ((D.pathways.labs || []).find((l) => l.id === id) || { name: id }).name;
    const sup = (F.ask_votes[plan.ask] || []);
    return {
      date: DL(todayIso()), co, t, ask: ask.label, season: S.M.last + 1, me: plan.mine ? orgName(plan.mine) : "",
      common: [
        `The ask "${ask.label}" at ${co} (${t}), for the ${S.M.last + 1} proxy season. This ask here so far: ${hist}.`,
        `${co}'s next proposal filing deadline: ${sc.next_deadline ? DL(sc.next_deadline) : "not recorded"}.`,
        `This ask at other companies: ${sup.length ? `${sup.length} recorded votes, median ${pct(median(sup), 1)}, highest ${pct(Math.max(...sup), 1)}` : "no recorded vote"}.`,
        `SEC Rule 14a-8(i)(12): a company may exclude a refile if the last vote was under 5%, 15% or 25% (first, second, third vote in five years). ${os > S.M.last + 1 ? `The last vote here fell under its bar, so the company may exclude a refile until ${os}; then the bar is ${nb.bar}%.` : `This vote's bar: ${nb.bar}%.`}`,
        `This site's rough range for the vote: start from ${r.basis}; past misses of that rule put it between ${pct(r.dots[Math.floor(0.1 * r.dots.length)], 0)} and ${pct(r.dots[Math.floor(0.9 * r.dots.length)], 0)} in the middle 80%.`,
        `Across AI proposals at the companies this site tracks (${P.seasons_observed[0]}-${S.M.last}): companies committed and the proposal was withdrawn on ${E.commitment_first.k} of ${E.commitment_first.n} first filings and ${E.commitment_refile.k} of ${E.commitment_refile.n} refiles; proposals were excluded in ${E.exclusion_latest ? `${E.exclusion_latest.k} of ${E.exclusion_latest.n} in ${E.exclusion_latest.season}, the first season SEC staff did not review most exclusions` : `${E.exclusion.k} of ${E.exclusion.n}`}.`,
      ],
      actors: [
        { id: "proponent", label: plan.mine ? `Proponent: ${orgName(plan.mine)}` : "Proponent", role: `the investor filing the proposal${plan.mine ? ` (${orgName(plan.mine)})` : ""}`, own: [`Organizations that filed this ask before: ${filers.length ? filers.slice(0, 8).map(([id, n]) => `${orgName(id)} (${n})${holders.has(id) ? ", holds shares here" : ""}`).join("; ") : "none recorded"}.`] },
        { id: "company", label: `${co} board and management`, role: `${co}'s board and management, who decide whether to engage, exclude, or oppose the proposal`, own: [`Other AI asks voted at ${co}: ${otherAsks.length ? otherAsks.join("; ") : "none recorded"}.`, ctl ? `Dual-class control: ${ctl.who}, ${ctl.pct}% of voting power.` : `No controlling shareholder recorded.`, `Route status: ${sc.route_status || "not recorded"}.`] },
        { id: "blackrock", label: "BlackRock", role: "BlackRock's investment stewardship team, voting index fund shares", own: [`BlackRock: ${fam("BlackRock (iShares)")}.`] },
        { id: "vanguard", label: "Vanguard", role: "Vanguard's investment stewardship team, voting index fund shares", own: [`Vanguard: ${fam("Vanguard")}.`] },
        { id: "advisor", label: "Proxy advisors (ISS, Glass Lewis)", role: "a proxy advisor writing a vote recommendation for clients", own: [`${F.proxy_advisors} Anything you say about your recommendation is an assumption.`] },
        { id: "cofilers", label: "Co-filers", role: "investors deciding whether to co-file", own: [`Investors and groups that filed this ask elsewhere and hold ${co} shares: ${filers.filter(([id]) => holders.has(id)).map(([id]) => orgName(id)).join(", ") || "none recorded"}.`, `Leading a coalition: ${P.literature.find((l) => l.id === "lead_investor").label} (a study of investor-network dialogues).`] },
        { id: "lab", label: "Frontier lab reached", role: `the frontier AI lab ${co} owns, funds, hosts or sells (the place the change may be wanted)`, own: [labs.length ? `${co}'s recorded ties to frontier labs: ${labs.map((x) => `${labName(x.to)}: ${x.type}, ${x.description}`).join("; ")}.` : `No tie from ${co} to a frontier lab is recorded on this site.`] },
      ],
    };
  }
  const RULES = (f) => `Rules: use only the facts below, which end on ${f.date}; you do not know what happened after that date. Mark anything beyond them as [assumption]. Do not give investment, legal or voting advice, and do not recommend how anyone should vote. This is an exploratory role-play to surface arguments and objections, not a prediction of the outcome.`;
  const FACTS = (f, own) => `Facts from "Shareholder advocacy on AI" (https://sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape/), as of ${f.date}:\n${f.common.concat(own).map((x) => `- ${x}`).join("\n")}`;
  function actorBrief(f, a) {
    const others = f.actors.filter((x) => x.id !== a.id).map((x) => x.label).join(", ");
    return `You are ${a.role}, in an AI shareholder engagement. Speak only for your own interests.\n\n${RULES(f)}\n\n${FACTS(f, a.own)}\n\nWrite a short message from you to each of the other actors (${others}): what you would say before the ${f.season} filing deadline and during the proxy season, and what you would want to know from them first. Tag each claim [fact] or [assumption]. End with the two facts that most shape your position.`;
  }
  function roundBrief(f) {
    return `Role-play an AI shareholder engagement as separate agents, one per actor below. Keep the agents different from one another: each acts on its own interests, and none agrees just to be agreeable.\n\n${RULES(f)}\n\n${FACTS(f, f.actors.flatMap((a) => a.own))}\n\nActors:\n${f.actors.map((a) => `- ${a.label}: ${a.role}.`).join("\n")}\n\nPlay one season in four stages: (1) letters and dialogue before the filing deadline; (2) the filing and the company's response (engage and commit, exclude, or oppose); (3) the proxy season: proxy advisors and fund families state their positions; (4) the vote or a withdrawal. In each stage, show what each actor says to whom, one or two sentences, tagged [fact] or [assumption]. Include at least one exchange between actors that rarely talk: the frontier lab and the co-filers, and the proxy advisor and the company. End with the range of outcomes, the facts that drove them, and the objections the proponent heard that these facts cannot answer.`;
  }

  // ---------- The list of saved plans (mirrors the Prediction board's cards) ----------
  function currentPlannerPlan() {
    const g = window.PLANNER && window.PLANNER.get ? window.PLANNER.get() : null;
    if (g && g.S && g.S.co && g.S.ask) return { co: g.S.co, ask: g.S.ask, mine: g.S.mine || "" };
    try { const k = JSON.parse(sessionStorage.getItem("planner-plan-v1") || "{}"); if (k.co && k.ask) return { co: k.co, ask: k.ask, mine: k.mine || "" }; } catch (e) { /* none */ }
    return null;
  }
  const codeOf = (p) => (window.SAVED_PLANS ? window.SAVED_PLANS.code(p) : `${p.co}~${p.ask}`);
  // Your plans, at the top (owner, 2026-12-10: "connections to the proposal that I made or the plans I made that I then
  // posted"): saved plans (posted ones marked), the plan open in the planner, and board questions you forecast that
  // name a company and an ask. One card per company and ask, whichever way it arrived.
  const keyOf = (p) => `${tickerOf(p) || p.co}|${p.ask}`;
  function boardForecasts() {
    let mine = {};
    try { mine = JSON.parse(localStorage.getItem("board-mine-v1") || "{}") || {}; } catch (e) { /* none */ }
    return ((Q && Q.questions) || []).filter((q) => q.company && q.ask && mine[q.id]).map((q) => ({ co: q.company, ask: q.ask, mine: "", board: { id: q.id, p: mine[q.id].p, posted: mine[q.id].posted, title: q.title } }));
  }
  function plansShown() {
    const out = [], seen = new Map();
    const put = (p) => { const k = keyOf(p); if (seen.has(k)) { Object.assign(seen.get(k), { board: seen.get(k).board || p.board }); return; } seen.set(k, p); out.push(p); };
    if (S.open) put({ ...S.open, via: "open" });
    if (S.link) put({ ...S.link, via: "link" });
    const cur = currentPlannerPlan();
    if (cur) put({ ...cur, via: "planner" });
    (window.SAVED_PLANS ? window.SAVED_PLANS.list() : []).forEach((p) => put({ ...p, isSaved: true }));
    boardForecasts().forEach((p) => put({ ...p, via: "board" }));
    // Saved state wins over how a card arrived, so a saved plan shows its date even when it is also the one open.
    const saved = new Map((window.SAVED_PLANS ? window.SAVED_PLANS.list() : []).map((p) => [keyOf(p), p]));
    out.forEach((p) => { const sv = saved.get(keyOf(p)); if (sv) Object.assign(p, { isSaved: true, saved: sv.saved, posted: sv.posted, mine: p.mine || sv.mine }); });
    return out.filter((p) => coOf(p.co) && allAsks().some((a) => a.id === p.ask));
  }
  // How a plan reached the list, in words.
  function howHere(p) {
    if (window.BOARD_ON && p.isSaved && p.posted) return `Posted to the Prediction board ${DL(p.posted)}`;
    if (p.isSaved) return `Saved ${DL(p.saved)}`;
    return p.board ? "From your Prediction board forecast, not saved" : p.via === "planner" ? "Not saved yet" : "Opened from a link, not saved";
  }
  function drawList() {
    const box = el.querySelector("#sim-list");
    const list = plansShown();
    box.innerHTML = list.length ? `<div class="sim-cards">${list.map((p) => {
      ensureAsk(p.ask);
      const t = tickerOf(p), last = t ? F.latest[`${t}|${p.ask}`] : null;
      const on = S.open && keyOf(S.open) === keyOf(p);
      const has = t && S.M.cells.has(`${t}|${p.ask}`), open1 = has ? openSeason(t, p.ask) : S.M.last + 1;
      const nb = has ? nextBar(t, p.ask, open1).bar : 5;
      const r = t ? rangeFor(t, p.ask) : null;
      const n = r ? r.dots.filter((d) => d >= nb).length : 0;
      return `<article class="bd-card sim-card${on ? " sim-card-on" : ""}" aria-labelledby="sim-c-${esc(codeOf(p))}">
        <h3 id="sim-c-${esc(codeOf(p))}"><span class="sim-co">${esc(nameOf(p))}<span class="visually-hidden">: </span></span>${esc(askOf(p.ask).label)}</h3>
        <p class="note">${p.mine ? `For ${esc(orgName(p.mine))} · ` : ""}${esc(howHere(p))}</p>
        ${p.board ? `<p class="note">On the board: ${esc(p.board.title)} Your forecast ${Math.round(100 * p.board.p)}%${p.board.posted ? ", posted" : ""}. <a href="#predict">See it on the board</a></p>` : ""}
        <dl class="sim-card-facts">
          <div><dt>Last vote here</dt><dd>${last ? `${pct(last.support, 1)} (${last.season})` : "None: a first filing"}</dd></div>
          ${open1 > S.M.last + 1 ? `<div><dt>Filing again</dt><dd>Can be excluded until ${open1}<span class="fact-d">The last vote was under its bar.</span></dd></div>` : ""}
          ${r ? `<div><dt>${open1 > S.M.last + 1 ? `Vote in ${open1}, estimated` : "Next vote, estimated"}</dt><dd>${n} of ${r.dots.length} scenarios reach the ${nb}% bar for filing again<svg class="sim-meter" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="m-all" width="100" height="8"></rect><rect class="m-on" width="${((100 * n) / r.dots.length).toFixed(1)}" height="8"></rect></svg><details class="sim-how"><summary>How this is estimated</summary>This site's estimate, not a forecast of one figure. It starts from ${esc(r.basis)}, then adjusts that figure by each of ${r.dots.length} past gaps between the same kind of starting figure and the vote that followed (${r.kind === "refile" ? "refiled proposals" : "first filings"}, 2024–2026), one scenario per gap.</details></dd></div>` : ""}
        </dl>
        <p class="sim-card-do"><a class="bd-btn bd-btn-quiet" href="?plan=${esc(codeOf(p))}#planner" title="Opens this plan in Plan an engagement, where you can change it">Edit</a>
          <button type="button" class="bd-btn bd-btn-quiet sim-test-btn" data-test="${esc(codeOf(p))}" aria-expanded="${on ? "true" : "false"}" aria-controls="sim-test">${on ? "Close" : "Test"}</button>
          ${p.isSaved ? `<button type="button" class="bd-btn bd-btn-quiet" data-rm="${esc(codeOf(p))}" aria-label="Remove ${esc(nameOf(p))}, ${esc(askOf(p.ask).label)} from your plans">Remove</button>` : `<button type="button" class="bd-btn bd-btn-quiet" data-save="${esc(codeOf(p))}" title="Save in this browser">Save</button>`}</p>
      </article>`;
    }).join("")}</div>` : `<p class="pl-empty">No plans yet. Make one in <a href="#planner">Plan an engagement</a>, then choose "Test it" or "Save in this browser" there. Plans are kept in this browser only.</p>`;
    const find = (c) => list.find((p) => codeOf(p) === c);
    box.querySelectorAll("[data-test]").forEach((b) => b.addEventListener("click", () => {
      const p = find(b.dataset.test), code = b.dataset.test;
      if (!(S.open && keyOf(S.open) === keyOf(p))) { openPlan(p, true); return; }
      closePlan();
      drawList();
      const again = [...box.querySelectorAll("[data-test]")].find((x) => x.dataset.test === code);
      if (again) again.focus({ preventScroll: true });
    }));
    box.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => {
      const p = find(b.dataset.rm);
      window.SAVED_PLANS.list().filter((x) => keyOf(x) === keyOf(p)).forEach((x) => window.SAVED_PLANS.remove(x));
      if (S.open && keyOf(S.open) === keyOf(p)) closePlan();
      drawList();
      el.querySelector("#sim-h-list").focus({ preventScroll: true });
    }));
    box.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", () => { const p = find(b.dataset.save), c = coOf(p.co); window.SAVED_PLANS.add({ ...p, co: (c && (c.id || c.ticker)) || p.co }); drawList(); }));
  }

  function closePlan() {
    S.open = null;
    try { sessionStorage.removeItem("sim-open"); } catch (e) { /* not kept */ }
    el.querySelector("#sim-test").innerHTML = "";
  }
  // The escalation step chosen for this plan in Plan an engagement (planner-docs.js), and what these tests cover of it.
  function stepNote(p) {
    const id = window.WORK ? window.WORK.of(p).rung : "";
    const label = (window.ESCALATION_STEPS || {})[id];
    if (!label) return "";
    const what = id === "prop" ? "Questions 1 to 5 test that filing."
      : id === "coal" ? "Questions 1 to 5 test a filing; question 5 compares filing on your own with leading a coalition."
        : "Questions 1 to 5 test a filed proposal on this ask; this step leaves too little public record to test on its own.";
    return `<p class="ticker sim-step">Step chosen in your plan: <strong>${esc(label)}</strong>. ${what} <a href="?plan=${esc(codeOf(p))}#planner">Change it</a></p>`;
  }
  function openPlan(p, scroll) {
    if (!p) return;
    S.open = { co: p.co, ask: p.ask, mine: p.mine || "" };
    drawList();
    const t = tickerOf(p);
    ensureAsk(p.ask);
    const box = el.querySelector("#sim-test");
    const back = `?plan=${esc(codeOf(p))}#planner`;
    if (!t || !(P.companies || []).some((c) => c.ticker === t)) {
      box.innerHTML = `<section class="pl-card pl-wide"><h3 id="sim-h-test" tabindex="-1">Testing: ${esc(nameOf(p))}, ${esc(askOf(p.ask).label)}</h3><p>These tests cover US-listed companies under the SEC's proposal rule. ${esc(nameOf(p))} is not one, so there is nothing to test here. <a href="${back}">Back to the plan</a>.</p></section>`;
    } else {
      const f = facts(p, t);
      box.innerHTML = `<div class="sim-test-head"><h3 id="sim-h-test" tabindex="-1">Testing: ${esc(nameOf(p))}, ${esc(askOf(p.ask).label)}${p.mine ? ` <span class="ticker">for ${esc(orgName(p.mine))}</span>` : ""}</h3></div>${stepNote(p)}
        ${q1(p, t)}${q2(p, t)}${q3(p, t)}${q4(p, t)}${q5(p, t)}
        <section class="pl-card pl-wide sim-q" aria-labelledby="sim-h-rp"><h3 id="sim-h-rp"><span class="sim-qn">6</span>What might the actors say to each other? An agent role-play</h3>
          <p>Each actor gets a brief with only its own records from this site, for this plan. Run them in Claude: the round table plays every actor as a separate agent through one season. Opens claude.ai in a new tab with the brief filled in; you send it there. No key is stored on this site.</p>
          <p class="note"><strong>Exploratory, not a prediction.</strong> Language models playing people tend to agree too readily, sound alike, and reason in ways people don't, and they don't know what happened after their training. Use the role-play to find arguments and objections to check, never as evidence (Anthis, Kozlowski, Evans and others${link("https://arxiv.org/abs/2504.02234", "paper")}; Kozlowski and Evans${link("https://econpapers.repec.org/RePEc:sae:somere:v:54:y:2025:i:3:p:1017-1073", "paper")}).</p>
          <div class="sim-rp-round"><h4>Round table: all ${f.actors.length} actors</h4>
            <p><button type="button" class="chip" data-rp-open="round">Open the round table in Claude</button> <button type="button" class="chip" data-rp-copy="round">Copy the brief</button></p>
            <details><summary>Read the brief</summary><pre class="sim-rp-brief" id="sim-rp-brief">${esc(roundBrief(f))}</pre></details></div>
          <h4>One brief per actor</h4>
          <ul class="sim-actors">${f.actors.map((a) => `<li><strong>${esc(a.label)}</strong> <span class="ticker">${esc(a.own[0])}</span>
            <span class="sim-actor-do"><button type="button" class="linklike" data-rp-open="${esc(a.id)}">Open in Claude</button> <button type="button" class="linklike" data-rp-copy="${esc(a.id)}">Copy</button></span>
            <details><summary>Read the brief</summary><pre class="sim-rp-brief">${esc(actorBrief(f, a))}</pre></details></li>`).join("")}</ul>
          <p class="ticker" id="sim-rp-status" role="status"></p>
          <details class="sim-paste"${S.transcripts[codeOf(p)] ? " open" : ""}><summary>Paste back what Claude wrote, to keep it beside this plan</summary>
            <p class="note">Kept in this browser only; nothing is sent anywhere.</p>
            <label for="sim-rp-text">Transcript</label><textarea id="sim-rp-text" rows="6">${esc(S.transcripts[codeOf(p)] || "")}</textarea>
            <p><button type="button" class="chip" id="sim-rp-save">Keep it</button> <button type="button" class="linklike" id="sim-rp-clear">Delete it</button></p>
            <div id="sim-rp-shown"></div></details></section>
        <section class="pl-card pl-wide" aria-labelledby="sim-h-method"><h3 id="sim-h-method">How these were worked out</h3>
          <p>Each question has its own data, model and test, given under its chart. Following the forecasting work of Knowledge Lab at the University of Chicago, every chance is shown beside a naive baseline and tested on seasons it was not fitted on, the test is reported for each bar separately (including where the rule does worse), and first filings, the newer kind of case, are flagged as weaker. The role-play gives each actor its own records rather than a label, and has actors who rarely talk exchange views, because agents left alone drift into small, uniform circles (Lai, Evans and others${link("https://arxiv.org/abs/2402.12590", "paper")}). Full plan: docs/plans/2026-12-10-scenario-modelling-rebuild.md.</p></section>`;
      wireRoleplay(p, f);
    }
    // Bar widths from data-w (no inline styles in the markup; as board.js does).
    box.querySelectorAll("[data-w]").forEach((i) => { i.style.width = `${i.dataset.w}%`; });
    if (scroll) { const h = box.querySelector("#sim-h-test"); if (h) { h.focus({ preventScroll: true }); if (window.MOTION) window.MOTION.glide(h, { block: "start", offset: -96 }); } }
  }

  function wireRoleplay(p, f) {
    const box = el.querySelector("#sim-test"), st = box.querySelector("#sim-rp-status");
    const brief = (id) => (id === "round" ? roundBrief(f) : actorBrief(f, f.actors.find((a) => a.id === id)));
    box.querySelectorAll("[data-rp-open]").forEach((b) => b.addEventListener("click", () => {
      window.open(`https://claude.ai/new?q=${encodeURIComponent(brief(b.dataset.rpOpen))}`, "_blank", "noopener");
      st.textContent = "Opened in a new tab.";
    }));
    box.querySelectorAll("[data-rp-copy]").forEach((b) => b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(brief(b.dataset.rpCopy)); st.textContent = "Brief copied."; } catch (e) { st.textContent = "Copy did not work; open Read the brief and select the text."; }
    }));
    const ta = box.querySelector("#sim-rp-text"), shown = box.querySelector("#sim-rp-shown");
    const show = () => {
      const txt = S.transcripts[codeOf(p)];
      shown.innerHTML = txt ? `<div class="sim-transcript"><p class="bd-label">Written by Claude from this site's brief. Not data, and not checked by this site.</p><pre></pre></div>` : "";
      if (txt) shown.querySelector("pre").textContent = txt; // shown as text, never as markup
    };
    show();
    box.querySelector("#sim-rp-save").addEventListener("click", () => { const v = ta.value.trim(); if (v) S.transcripts[codeOf(p)] = v; else delete S.transcripts[codeOf(p)]; saveTranscripts(); show(); st.textContent = v ? "Kept in this browser." : "Nothing to keep."; });
    box.querySelector("#sim-rp-clear").addEventListener("click", () => { delete S.transcripts[codeOf(p)]; ta.value = ""; saveTranscripts(); show(); st.textContent = "Deleted."; });
  }
  const TKEY = "sim-roleplay-v1";
  const loadTranscripts = () => { try { return JSON.parse(localStorage.getItem(TKEY) || "{}") || {}; } catch (e) { return {}; } };
  const saveTranscripts = () => { try { localStorage.setItem(TKEY, JSON.stringify(S.transcripts)); } catch (e) { /* not kept */ } };

  // The view opens on the plan cards alone (owner, 2026-12-11); the tests open when a card's button is clicked.
  // The one exception is "Test it" in the planner, which asks for that plan's tests; it counts once.
  function pending() {
    let c = null;
    try { c = JSON.parse(sessionStorage.getItem("sim-open") || "null"); sessionStorage.removeItem("sim-open"); } catch (e) { /* none */ }
    return c && window.SAVED_PLANS ? window.SAVED_PLANS.parse(c) : null;
  }
  function refresh() {
    const p = pending();
    if (p && p.co) { openPlan(p, false); return; }
    closePlan();
    drawList();
  }

  function build() {
    MAXSUP = 1.1 * Math.max(...Object.values(P.ask_support).flatMap((a) => a.values || [0]));
    S = { M: setup(), open: null, cache: {}, transcripts: loadTranscripts() };
    el.innerHTML = `
      <h2>Scenario modelling</h2>
      <p class="intro">Tests a saved plan against past shareholder votes and company commitments; every figure is this site&rsquo;s estimate from its records, not advice.</p>
      <section aria-labelledby="sim-h-list"><h3 id="sim-h-list" class="visually-hidden" tabindex="-1">Your plans</h3><div id="sim-list"></div></section>
      <div id="sim-test"></div>`;
    const q = new URLSearchParams(location.search).get("plan");
    if (q && window.SAVED_PLANS) { const p = window.SAVED_PLANS.parse(q); if (p.co && p.ask) S.link = p; }
    refresh();
    document.addEventListener("savedplans", () => drawList());
    document.addEventListener("plannerdraw", () => { if (!el.hidden) drawList(); });
  }

  window.renderSimulator = (data) => {
    el = document.getElementById("tab-simulate");
    if (!el) return;
    D = { asks: (data.asks && data.asks.asks) || [], companies: data.companies || [], nodes: new Map(((data.graph && data.graph.nodes) || []).map((n) => [n.id, n])),
      holdings: (data.holdings && data.holdings.holdings) || [], investors: new Map(((data.holdings && data.holdings.investors) || []).map((i) => [i.id, i.name])), pathways: data.pathways || {}, passThrough: (data.fund_votes && data.fund_votes.pass_through_voting) || {} };
    const go = async () => {
      if (el.hidden) return;
      if (el.dataset.built) { if (S) refresh(); return; }
      el.dataset.built = "1";
      el.innerHTML = `<p class="status-note" role="status">Loading the model…</p>`;
      el.setAttribute("aria-busy", "true");
      try {
        [P, F, C] = await Promise.all(["data/sim_params.json", "data/forecast.json", "data/commitments.json"].map((u) => fetch(u).then((r) => r.json())));
      } catch (e) { el.innerHTML = `<p class="status-note">The model's data did not load.</p>`; el.removeAttribute("aria-busy"); return; }
      // Prediction board questions, for your board forecasts in Your plans; the view works without them.
      if (window.BOARD_ON) try { Q = await fetch("data/forecast-questions.json").then((r) => r.json()); } catch (e) { Q = null; }
      if (window.NEW_ASKS) await window.NEW_ASKS.load();
      el.removeAttribute("aria-busy");
      build();
    };
    new MutationObserver(go).observe(el, { attributes: true, attributeFilter: ["hidden"] });
    go();
  };
  // For tests: the model for one plan, and the state.
  window.SIM = { simulate: (plan, scen) => (S ? simulate(plan, { horizon: S.M.last + 3, leadMult: 1.33, runs: 200, ...scen }) : null), state: () => S };
})();
