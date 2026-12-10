// Planner tools (Plan and test › Plan an engagement), built only from this site's records:
//   - How likely is this to pass?: the latest vote here and a link to Scenario modelling, where the support range,
//     its backtest, the dual-class floor and the fund-family record are worked out (moved 2026-12-10);
//   - Check your wording (was "Ask designer"): where a draft "resolved" clause's main request sits, from disclosure request to operational
//     mandate, next to past proposals and their results. It describes the wording; it does not judge the draft.
// The planner draws .pltools-slot elements; window.PLANNER_TOOLS.fill(root, ctx) fills them.
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const link = (url, label = "source") => (url ? ` <a class="src" href="${esc(url)}" target="_blank" rel="noopener">[${esc(label)}]</a>` : "");
  const pct = (x, d = 1) => (x == null || Number.isNaN(x) ? "–" : `${(Math.round(x * 10 ** d) / 10 ** d).toFixed(d)}%`);
  // The same median as scripts/build_forecast.py (the mean of the two middle values when the count is even).
  const median = (v) => { const s = v.slice().sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  let F = null, loading = null;
  const load = () => {
    if (!loading) loading = fetch("data/forecast.json").then((r) => r.json()).then((d) => { F = d; return d; }).catch(() => null);
    return loading;
  };

  // ---------- Support range ----------
  function rangeFor(co, ask) {
    const last = F.latest[`${co}|${ask}`];
    let start, kind, basis;
    if (last) { start = last.support; kind = "refile"; basis = `the latest vote on this ask here, ${pct(last.support)} in ${last.season}`; }
    else {
      const v = F.ask_votes[ask] || [];
      start = v.length ? median(v) : F.all_votes_median; kind = "first";
      basis = v.length ? `the median of this ask's ${v.length} recorded vote${v.length === 1 ? "" : "s"} at other companies (${pct(start)})` : `the median of all recorded AI votes (${pct(start)}); this ask has none`;
    }
    const b = F.bands[kind];
    // Capped a little above the highest AI-proposal vote recorded here, as the simulator is.
    const cap = F.max_recorded ? Math.min(100, 1.1 * F.max_recorded) : 100;
    const at = (x) => Math.min(cap, start * Math.exp(x));
    return { kind, basis, last, cap, lo: at(b.lo), mid: at(b.mid), hi: at(b.hi), min: at(b.min), max: at(b.max) };
  }

  // The support range, its backtest, the dual-class floor and the fund-family record now live in Scenario
  // modelling (question 1 and 3), next to the rest of the plan's testing (owner, 2026-12-10). The plan keeps a pointer.
  function forecastHtml(co, ask, coName, upcoming) {
    const r = rangeFor(co, ask);
    const href = `?plan=${encodeURIComponent(co)}~${encodeURIComponent(ask)}#simulate`;
    return `<section class="pl-card" aria-labelledby="pt-h-fc"><h3 id="pt-h-fc">How likely is this to pass?</h3>
      ${upcoming ? `<p class="status-note">On the ballot already: ${esc(upcoming)}.</p>` : ""}
      <p>${r.last ? `Latest vote on this ask at ${esc(coName)}: <strong>${pct(r.last.support)}</strong> in ${esc(r.last.season)}${link(r.last.source_url, "8-K")}.` : `This ask has not gone to a vote at ${esc(coName)}.`} The rough support range, whether it would clear the bar to file again, how the big fund families voted and how likely a commitment is are worked out in Scenario modelling, from past results.</p>
      <p><a class="chip pt-model" href="${esc(href)}">Test this plan in Scenario modelling →</a></p>
    </section>`;
  }

  // ---------- Ask designer ----------
  // Levels from asking for information to requiring an operational change. The main request is the first listed
  // word or phrase after "request" (or after "resolved"); other levels the text mentions are listed too.
  const LEVELS = [
    { n: 1, label: "Asks for a report", words: ["report", "reports", "reported", "issue reports", "reporting", "disclose", "disclosing", "disclosure", "publish", "issue a report", "transparency report", "describe", "explain"] },
    { n: 2, label: "Asks for an assessment or a policy", words: ["assess", "assessment", "audit", "due diligence", "evaluate", "conduct a", "adopt a policy", "adopt policies", "establish a framework", "set targets"] },
    { n: 3, label: "Asks for board oversight", words: ["audit committee", "committee oversee", "board committee", "committee of the board", "new committee", "nominate a director", "director with", "amend the charter", "amend the bylaws", "amend its charter", "amend its bylaws", "create a committee", "create an ai committee", "board-level committee", "board oversight", "governance structure"] },
    { n: 4, label: "Asks the company to stop or limit something", words: ["cease", "stop", "halt", "suspend", "terminate", "prohibit", "discontinue", "phase out", "end the", "refrain", "shall not", "must not", "require that", "only use", "ban", "limit sales", "not sell"] },
  ];
  const rx = (w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  function level(text) {
    const t = ` ${String(text || "").toLowerCase()} `;
    const req = t.search(/\b(request(s|ed)?|ask(s|ed)?|urge(s|d)?)\b/);
    const anchor = req >= 0 ? req : Math.max(0, t.search(/\bresolved\b/));
    let main = null;
    const mentioned = [];
    LEVELS.forEach((L) => L.words.forEach((w) => {
      const m = rx(w).exec(t.slice(anchor));
      if (!m) return;
      if (!mentioned.some((x) => x.n === L.n)) mentioned.push({ n: L.n, label: L.label, word: w });
      // The earliest match is the main request; at the same place the longer phrase wins ("audit committee" over "audit").
      if (!main || m.index < main.at || (m.index === main.at && w.length > main.word.length)) main = { ...L, at: m.index, word: w };
    }));
    return main ? { ...main, mentioned: mentioned.filter((x) => x.n !== main.n).sort((a, b) => a.n - b.n) } : null;
  }
  function designerHtml(ask) {
    return `<section class="pl-card" aria-labelledby="pt-h-ask"><h3 id="pt-h-ask">Check your wording</h3>
      <p>Paste the request you want shareholders to vote on. You will see:</p>
      <ul class="steps tight"><li>how much it asks of the company, from 1 (a report) to 4 (stop or limit something)</li><li>similar past proposals and how much support they got</li></ul>
      <p class="ticker">It only looks at which words you use. It does not say whether the draft is good or legally valid.</p>
      <label class="pt-ask-label" for="pt-ask-text">Your request (the "Resolved" paragraph)</label>
      <textarea id="pt-ask-text" rows="4" placeholder="Resolved: shareholders request that the board publish a report…"></textarea>
      <p><button type="button" class="chip" id="pt-ask-go" data-ask="${esc(ask)}">Check my wording</button></p>
      <div id="pt-ask-out" aria-live="polite"></div>
      <details><summary>How it decides</summary><p class="ticker">It finds the first of these words after "request". Past proposals are placed from their titles and this site's summaries, not their full resolved clauses.</p><ul class="steps tight">${LEVELS.map((L) => `<li><strong>${L.n}. ${esc(L.label)}</strong>: ${L.words.map(esc).join(", ")}</li>`).join("")}</ul></details></section>`;
  }
  function placeAsk(text, ask, proposals, askOf, critical) {
    if (!String(text).trim()) return `<p class="status-note">Write or paste your request first.</p>`;
    const L = level(text);
    const spec = `<ol class="pt-spectrum" aria-label="${L ? `Your request is at level ${L.n} of 4: ${esc(L.label)}` : "No level"}">${LEVELS.map((x) => `<li class="${L && x.n === L.n ? "on" : ""}">${x.n}. ${esc(x.label)}</li>`).join("")}</ol>`;
    const words = new Set(String(text).toLowerCase().match(/[a-z]{5,}/g) || []);
    const comp = proposals.filter((p) => p.ask_id).map((p) => {
      const body = `${p.title} ${p.plain_summary || ""}`;
      const overlap = (body.toLowerCase().match(/[a-z]{5,}/g) || []).filter((w) => words.has(w)).length;
      return { p, lv: level(`request ${body}`), crit: critical.has(p.id), score: (p.ask_id === ask ? 5 : 0) + overlap };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);
    const sameLevel = L ? comp.filter((x) => x.lv && x.lv.n === L.n && x.p.support_pct != null && !x.crit) : [];
    return `${spec}<p>${L ? `Your request is at <strong>level ${L.n} of 4: ${esc(window.lowFirst(L.label))}</strong>, because it says "${esc(L.word)}".${L.mentioned.length ? ` It also ${L.mentioned.map((m) => `${esc(window.lowFirst(m.label))} ("${esc(m.word)}")`).join("; ")}.` : ""}` : "This wording uses none of the words it looks for, so it has no level."}</p>
      ${comp.length ? `<h4>Similar past proposals</h4><ul class="steps tight">${comp.map(({ p, lv, crit }) => `<li><strong>${esc(p.company)} ${esc(p.year)}</strong>: ${esc(p.title)} <span class="ticker">${lv ? esc(lv.label) : "No level"}; ${esc(p.status)}${p.support_pct != null ? `, ${pct(p.support_pct)}` : ""}${crit ? "; filed by a filer critical of ESG" : ""}; ${esc((askOf(p.ask_id) || {}).label || "")}</span>${link(p.results_url || p.proxy_url || p.source_url, p.results_url ? "results" : "source")}</li>`).join("")}</ul>
        ${sameLevel.length ? `<p class="ticker">Of these, ${sameLevel.length} at the same level went to a vote (leaving out filers critical of ESG)${sameLevel.length === 1 ? `, with ${pct(sameLevel[0].p.support_pct)} support` : `, with support from ${pct(Math.min(...sameLevel.map((x) => x.p.support_pct)))} to ${pct(Math.max(...sameLevel.map((x) => x.p.support_pct)))}`}.</p>` : ""}
        ${comp.filter((x) => x.crit).length > comp.length / 2 ? `<p class="ticker">Most of these came from filers critical of ESG, so few comparable proposals remain.</p>` : ""}` : `<p class="status-note">No past proposal shares this ask or these words.</p>`}`;
  }

  async function fill(root, ctx) {
    const slots = [...(root || document).querySelectorAll(".pltools-slot")];
    if (!slots.length) return;
    const d = await load();
    slots.forEach((s) => {
      if (!d) { s.innerHTML = `<p class="status-note">The support range did not load.</p>`; return; }
      s.innerHTML = s.dataset.kind === "designer" ? designerHtml(s.dataset.ask) : forecastHtml(s.dataset.co, s.dataset.ask, s.dataset.name, s.dataset.upcoming);
    });
    wire(root || document, ctx);
  }
  function wire(r, ctx) {
    const go = r.querySelector("#pt-ask-go");
    if (go && !go.dataset.wired) {
      go.dataset.wired = "1";
      const box = r.querySelector("#pt-ask-text"), plan = () => window.PLANNER.get().S; // kept as you type (plans.js WORK)
      if (window.WORK) {
        box.value = window.WORK.of(plan()).wording || "";
        box.addEventListener("input", () => window.WORK.save(plan(), { wording: box.value }));
      }
      go.addEventListener("click", () => {
        r.querySelector("#pt-ask-out").innerHTML = placeAsk(r.querySelector("#pt-ask-text").value, go.dataset.ask, ctx.proposals, ctx.askOf, ctx.critical || new Set());
      });
    }
  }
  window.PLANNER_TOOLS = { fill, load, level };
})();
