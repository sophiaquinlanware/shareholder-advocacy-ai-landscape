// Engagement planner: pick a company and an ask (optionally your own organization) and see, on one page, what
// has been asked where (a grid to brainstorm from), how this ask has gone, timing and rights at the company,
// organizations with a public record on the ask or the company and why, your own organization's record, and what
// policy already requires. Every signal links to its source. It informs; it does not recommend a vote or a partner
// (PRODUCT.md "Never claim"), and it speaks only for this dataset. Reviews: docs/reviews/2026-11-26 planner *.

(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const src = (url, label = "source") => (url ? ` <a class="src" href="${esc(url)}" target="_blank" rel="noopener">[${esc(label)}]</a>` : "");
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  const fmt = (iso) => (iso ? window.DATES.long(String(iso).slice(0, 10)) : "");
  const median = (v) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const fmtMonth = (ym) => { const [y, m] = String(ym || "").split("-"); return m ? `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][+m - 1]} ${y}` : String(ym || ""); };
  const pct = (x) => (x == null ? "" : `${Math.round(x * 10) / 10}%`);
  // Same wording as the value chain: "$335.1 billion", "$4.2 billion", "$420 million".
  const money = (usd) => (usd < 1e6 ? "under $1 million" : usd >= 1e9 ? `$${Number((usd / 1e9).toFixed(1)).toLocaleString("en-US")} billion` : `$${Math.round(usd / 1e6)} million`);
  // A deadline marked open when the data was built may have passed since.
  const today = () => (window.RULES ? window.RULES.todayISO() : new Date().toISOString().slice(0, 10)); // in the deadline time zone, not UTC
  const deadlineOpen = (c) => c.next_proposal_deadline_status === "open" && String(c.next_proposal_deadline || "") >= today();

  // Fund families (data/fund_votes.json) by their organization in the network.
  const FAMILY_ORG = { "Parnassus": "parnassus", "Calvert": "calvert-research-and-management", "Domini": "domini", "Green Century": "green-century",
    "Impax (Pax)": "impax", "Praxis": "praxis-mutual-funds-everence-financial", "TIAA-CREF": "nuveen-tiaa", "Vanguard": "vanguard", "BlackRock (iShares)": "blackrock" };
  const LEAD = new Set(["lead filer", "filed (named in proxy)"]), CO = new Set(["co-filer", "coordinated by"]);
  const BACK = new Set(["supported by", "exempt solicitation", "exempt solicitation for"]);
  // Kinds of public record, in the order shown. The table sorts by how many kinds apply, then by number of filings.
  const KINDS = [
    { id: "lead", short: "Lead filer elsewhere", label: "Lead-filed this ask elsewhere" },
    { id: "co", short: "Co-filer elsewhere", label: "Co-filed this ask elsewhere" },
    { id: "back", short: "Backer elsewhere", label: "Backed this ask elsewhere" },
    { id: "here", short: "Active at this company", label: "Filed or backed at this company" },
    { id: "votes", short: "Funds voted for", label: "Its funds voted FOR this ask" },
    { id: "holds", short: "Shareholder here", label: "Holds shares in this company" },
    { id: "coal", short: "Shares your coalition", label: "Shares a coalition with your organization" },
  ];
  // Shortlist switched off (owner, 2026-12-10: "I don't really get the point of it"; the table already lists each
  // group's engagement leads). Code kept: set true to bring back the Shortlist buttons and the box.
  const SHORTLIST_ON = false;
  const STORE = "planner-shortlist-v1", MINE = "planner-mine-v1", PLAN = "planner-plan-v1";
  // Settings last for the visit (sessionStorage); the shortlist is saved work and stays in this browser.
  const visit = { get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };

  let D, S, idx;
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked: kept for this visit */ } } };

  function index() {
    const nodes = new Map(D.graph.nodes.map((n) => [n.id, n]));
    const orgs = D.graph.nodes.filter((n) => n.type === "investor" || n.type === "coalition");
    const acts = [], holdsAt = [], members = new Map();
    D.graph.edges.forEach((e) => {
      const a = nodes.get(e.source), b = nodes.get(e.target);
      if (!a || !b) return;
      if ((a.type === "investor" || a.type === "coalition") && b.type === "proposal") acts.push({ org: a.id, prop: b, type: e.type, url: e.source_url });
      if (e.type === "holds shares in" && b.type === "company") holdsAt.push({ org: a.id, co: b.ticker || String(b.id).replace(/^co-/, ""), value: e.value_usd, url: e.source_url });
      if (e.type === "member of") { if (!members.has(a.id)) members.set(a.id, new Set()); members.get(a.id).add(b.id); }
    });
    const people = new Map();
    D.people.forEach((p) => { if (!people.has(p.org_id)) people.set(p.org_id, []); people.get(p.org_id).push(p); });
    // Where a holding comes from: the investor's filing and its period (holdings.json), matched by the filing URL.
    const holdSrc = new Map();
    ((D.holdings && D.holdings.investors) || []).forEach((i) => {
      const label = i.cik ? `Form 13F for the quarter ending ${fmt(i.report_period)}` : `${i.name} holdings report, ${fmt(i.report_period)}`;
      [i.filing_url, i.data_url].filter(Boolean).forEach((u) => holdSrc.set(u, label));
    });
    // Proposals lead-filed by an organization that files from a critical stance on ESG (for example NLPC, NCPPR).
    const critical = new Set(acts.filter((a) => LEAD.has(a.type) && /anti-ESG/i.test((nodes.get(a.org) || {}).org_type || "")).map((a) => a.prop.sec_id || a.prop.id));
    return { nodes, orgs, acts, holdsAt, members, people, holdSrc, critical, votes: (D.fundVotes && D.fundVotes.summary) || [] };
  }

  // Asks with no proposal on record can be planned too (engage.js NEW_ASKS; owner, 2026-12-10).
  const newAsks = () => (window.NEW_ASKS ? window.NEW_ASKS.list : []);
  const askOf = (id) => D.asks.find((a) => a.id === id) || newAsks().find((a) => a.id === id) || { label: id };
  const low = (t) => window.lowFirst(t);
  const PRIVATE = window.PRIVATE_INVESTOR || "private-investor";
  const coById = (key) => D.companies.find((c) => (c.id || c.ticker) === key || c.ticker === key);
  const tick = (c) => (c && c.ticker && !/^(private|UNVERIFIED)$/i.test(c.ticker) ? c.ticker : "");
  const usCos = () => D.companies.filter((c) => c.shareholder_route === "US proxy rules apply" && tick(c)).sort((a, b) => a.name.localeCompare(b.name));
  const roleLabel = (c) => (window.ROLES ? window.ROLES.label(window.ROLES.roleOf(c)) : c.tier || "");

  // ---------- Grid: asks × companies (brainstorm) ----------
  // The tracker in Proposals and results draws this with target = false. The planner stopped showing it
  // (owner, 2026-11-30); "This ask at other companies" in Your engagement carries the chosen ask's row instead.
  function grid(target = true) {
    const sel = target && S ? S : {};
    const cos = usCos();
    const cell = new Map();
    D.proposals.forEach((p) => {
      if (!p.ask_id) return;
      const k = p.ask_id + "|" + p.company;
      const x = cell.get(k) || { n: 0, best: null, up: false, crit: 0 };
      x.n += 1;
      if (idx.critical.has(p.id)) x.crit += 1;
      // Highest support leaves out filings from filers critical of ESG, as the record below does.
      if (p.support_pct != null && !idx.critical.has(p.id)) x.best = Math.max(x.best ?? 0, p.support_pct);
      if (p.status === "upcoming" && !(window.voteHeld && window.voteHeld(p))) x.up = true;
      cell.set(k, x);
    });
    const totals = new Map(D.asks.map((a) => [a.id, D.proposals.filter((p) => p.ask_id === a.id).length]));
    const head = cos.map((c) => `<th scope="col"${sel.co === (c.id || c.ticker) ? ' class="pl-in-col"' : ""}><abbr title="${esc(c.name)}">${esc(tick(c))}</abbr></th>`).join("");
    const rows = D.asks.map((a, r) => `<tr${sel.ask === a.id ? ' class="pl-row-on"' : ""}><th scope="row" class="pl-mx-row"><span class="pl-long">${esc(a.label)}</span><span class="pl-short" aria-hidden="true">${esc(a.short_label || a.label)}</span> <span class="ticker">${totals.get(a.id)} filed</span></th>${cos.map((c, i) => {
      const x = cell.get(a.id + "|" + tick(c));
      const on = sel.co === (c.id || c.ticker) && sel.ask === a.id;
      const band = (sel.ask === a.id ? " pl-in-row" : "") + (sel.co === (c.id || c.ticker) ? " pl-in-col" : "");
      const label = `${a.label} at ${c.name}: ${x ? `filed ${plural(x.n, "time")}${x.best != null ? `, highest support ${Math.round(x.best)}%` : ""}${x.best == null ? ", not voted (withdrawn, excluded or still to come)" : ""}${x.up ? ", on the next ballot" : ""}${x.crit ? `, ${x.crit === x.n ? (x.n === 1 ? "by a filer" : "all by filers") : `${x.crit} of them by filers`} critical of ESG${x.best != null ? " (left out of the highest support)" : ""}` : ""}` : "not filed in this dataset"}`;
      return `<td class="${band.trim()}"><button type="button" class="pl-mx${on ? " pl-target" : ""}${x ? " filed" : ""}${x && x.crit === x.n ? " crit" : ""}${x && x.up ? " up" : ""}" data-co="${esc(c.id || c.ticker)}" data-ask="${esc(a.id)}" data-r="${r}" data-c="${i}" tabindex="${on ? 0 : -1}"${on ? ' aria-current="true"' : ""} aria-label="${esc(label)}. ${target ? "Opens the plan below." : "Opens it in Plan an engagement."}" title="${esc(label)}. ${target ? "Click to open the plan below." : "Click to open it in Plan an engagement."}">${x ? (x.best != null ? Math.round(x.best) : "•") : ""}</button></td>`;
    }).join("")}</tr>`).join("");
    const tc = target && S ? coById(S.co) : null;
    // In the planner the grid can be folded away to reach the plan below (owner, 2026-11-27).
    const open = !target || visit.get("planner-grid-open", true);
    const [o1, o2] = target ? [`<details class="pl-card pl-wide pl-mx-box" id="pl-mx-box"${open ? " open" : ""}><summary><h3 id="pl-h-mx">Your target against the record: each ask, by company</h3><span class="ticker pl-mx-fold">${open ? "Hide the grid" : "Show the grid"}</span></summary>`, "</details>"]
      : [`<section class="pl-card pl-wide" aria-labelledby="pl-h-trk"><h3 id="pl-h-trk">AI shareholder engagement tracker: each ask, by company</h3>`, "</section>"];
    return `${o1}
      ${target && tc && S.ask ? `<p class="pl-mx-do"><span class="pl-mx pl-target" aria-hidden="true"></span> <strong>${esc(askOf(S.ask).label)} at ${esc(tc.name)}</strong>. Its row shows the same ask at other companies; its column, other asks at ${esc(tc.name)}. Click any square to retarget; arrow keys move between squares.</p>` : `<p class="pl-mx-do"><strong>Click a square to plan an engagement for that company and ask in Plan and test.</strong> Arrow keys move between squares.</p>`}
      <p class="status-note">Rows are asks (with how often each has been filed), columns are the US-listed companies. Leaving out filings from filers critical of ESG:</p>
      <ul class="pl-mx-key" aria-label="What the squares show">
        <li><span class="pl-mx filed" aria-hidden="true">34</span> highest support that ask has had at that company (% for ÷ (for + against))</li>
        <li><span class="pl-mx filed" aria-hidden="true">•</span> filed but not voted: withdrawn, excluded or still to come</li>
        <li><span class="pl-mx filed up" aria-hidden="true"></span> outlined: on the next ballot</li>
        <li><span class="pl-mx filed crit" aria-hidden="true"></span> dashed: filed only by filers critical of ESG</li>
        <li><span class="pl-mx" aria-hidden="true"></span> empty: no filing there in this dataset</li>
      </ul>
      <div class="table-wrap pl-mx-wrap"><table class="pl-mx-table"><thead><tr><th scope="col"><span class="visually-hidden">Ask</span></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>${o2}`;
  }

  // ---------- Your engagement, formerly Where to focus (owner, 2026-11-27: "help investors make asks that are optimized for collaboration and
  // political and business receptiveness … guide you to a more productive space") ----------
  // A summary computed from the records below: the ask's record, related asks with a stronger record, who already
  // works on it, who holds the company, what policy covers, and public polling where a sourced poll is on file.
  function askStats(a) {
    const all = D.proposals.filter((p) => p.ask_id === a);
    const voted = all.filter((p) => p.status === "voted" && p.support_pct != null && !idx.critical.has(p.id)).map((p) => p.support_pct);
    return { n: all.length, votes: voted.length, med: median(voted), wins: all.filter((p) => p.outcome === "commitment" || p.outcome === "majority").length };
  }
  // Plain counts, saying where each number comes from (owner, 2026-12-09: "it's not clear what the support is coming
  // from"): proposals filed, how many reached a shareholder vote and the median share of votes cast in favor, and how
  // many ended in a company commitment or a majority vote.
  const statText = (x) => `${x.n} filed; ${x.votes ? `${x.votes} voted, median ${pct(x.med)} in favor` : "none voted yet"}; ${plural(x.wins, "commitment or majority", "commitments or majorities")}`;
  function focus(c, ask) {
    const t = tick(c), me = askStats(ask), cat = askOf(ask).category;
    const peers = new Set(D.proposals.filter((p) => p.company === t).map((p) => p.ask_id));
    const A = askOf(ask), linked = new Set((A.effects || []).flatMap((e) => e.ask_ids || []));
    const related = D.asks.filter((a) => a.id !== ask && (a.category === cat || peers.has(a.id) || linked.has(a.id))).map((a) => ({ a, x: askStats(a.id) }))
      .filter(({ x }) => x.n >= 2 && (x.wins > me.wins || (x.med != null && (me.med == null || x.med >= me.med + 3))))
      .sort((p, q) => q.x.wins - p.x.wins || (q.x.med ?? 0) - (p.x.med ?? 0)).slice(0, 3);
    const orgs = organizationsData(c).slice(0, 3);
    const holders = idx.holdsAt.filter((h) => h.co === t).sort((a, b) => (b.value || 0) - (a.value || 0))
      .filter((h, i, arr) => arr.findIndex((y) => y.org === h.org) === i).slice(0, 3);
    const polls = ((D.opinion && D.opinion.polls) || []).filter((p) => p.ask_id === ask).slice(0, 2);
    const jump = (id, text) => `<a href="#${id}" class="pl-jump" data-to="${id}">${text}</a>`;
    // The site's findings ("What the data shows"), applied to this plan (owner, 2026-11-29): support for this ask by
    // year against all AI proposals, and the frontier labs this company is tied to.
    const byYear = (list) => {
      const m = new Map();
      list.filter((p) => p.status === "voted" && p.support_pct != null && !idx.critical.has(p.id)).forEach((p) => { const y = String(p.meeting_date || p.year).slice(0, 4); if (!m.has(y)) m.set(y, []); m.get(y).push(p.support_pct); });
      return new Map([...m].sort().map(([y, v]) => [y, median(v)]));
    };
    const askYears = byYear(D.proposals.filter((p) => p.ask_id === ask)), allYears = byYear(D.proposals);
    const yrs = (m) => [...m].map(([y, v]) => `${esc(y)} ${pct(v)}`).join(", ");
    const trend = `<span class="ticker">Median share of votes cast in favor, by year.</span><ul><li>This ask: ${askYears.size ? yrs(askYears) : "no vote yet"}</li><li>All AI proposals: ${yrs(allYears)}</li></ul>`;
    // The same ask at other companies (owner, 2026-11-30: folded in from the grid that used to sit in the planner):
    // highest support at each, leaving out filers critical of ESG; withdrawn, excluded or upcoming counted as filed.
    const elsewhere = new Map();
    D.proposals.filter((p) => p.ask_id === ask && p.company && p.company !== t && !idx.critical.has(p.id)).forEach((p) => {
      const x = elsewhere.get(p.company) || { n: 0, best: null };
      x.n += 1;
      if (p.support_pct != null) x.best = Math.max(x.best ?? 0, p.support_pct);
      elsewhere.set(p.company, x);
    });
    const coName = (tk) => (D.companies.find((x) => x.ticker === tk) || {}).name || tk;
    const otherList = [...elsewhere].sort((a, b) => (b[1].best ?? -1) - (a[1].best ?? -1));
    const othersLine = otherList.length
      ? `<span class="ticker">Highest share of votes in favor at each.</span><ul>${otherList.slice(0, 6).map(([tk, x]) => `<li>${esc(coName(tk))}: ${x.best != null ? `${Math.round(x.best)}%` : "filed, not voted"}</li>`).join("")}${otherList.length > 6 ? `<li>and ${otherList.length - 6} more</li>` : ""}</ul><a href="#tracker">Every company</a>`
      : "Not filed at any other company in this dataset.";
    const PW = D.pathways || {};
    const pc = (PW.public_companies || []).find((x) => String(x.ticker || "").split(/\s*\/\s*/).includes(t));
    const labName = (id) => ((PW.labs || []).find((l) => l.id === id) || {}).name || id;
    const labTies = pc ? (PW.ties || []).filter((x) => x.from === pc.id).sort((a, b) => (b.strength || 0) - (a.strength || 0)) : [];
    const byLab = new Map();
    labTies.forEach((x) => { if (!byLab.has(x.to)) byLab.set(x.to, []); if (!byLab.get(x.to).includes(x.type)) byLab.get(x.to).push(x.type); });
    const labList = [...byLab];
    const labsLine = labList.length
      ? `<ul>${labList.slice(0, 4).map(([id, types]) => `<li>${esc(labName(id))} (${esc(types.join(", "))})</li>`).join("")}${labList.length > 4 ? `<li>and ${labList.length - 4} more</li>` : ""}</ul><span class="ticker">A proposal here can reach ${labList.length === 1 ? "that lab" : "these labs"} through ${esc(c.name)}.</span>`
      : window.ROLES && window.ROLES.roleOf(c) === "labs" ? `${esc(c.name)} is itself a frontier lab.` : `No sourced tie from ${esc(c.name)} to a frontier lab in this dataset.`;
    const involved = `<section class="pl-band"><h4 class="pl-band-h">Who is involved</h4>
      <dl class="pl-focus-grid">
        <div><dt>Already working on it</dt><dd>${orgs.length ? `<ul>${orgs.map((o) => `<li>${esc(o.name)}</li>`).join("")}</ul>${jump("pl-h-who", "All investors and advocacy groups")}` : `No filer on file for this ask or at this company. <button type="button" class="linklike" data-mates>Who works on related asks</button>`}</dd></div>
        <div><dt>Largest reported holders of ${esc(c.name)}</dt><dd>${holders.length ? `<ul>${holders.map((h) => `<li>${esc((idx.nodes.get(h.org) || {}).label || h.org)}${h.value ? ` (${money(h.value)})` : ""}${src(h.url)}</li>`).join("")}</ul>` : "None reported in this dataset."}</dd></div>
        <div><dt>Frontier labs this company is tied to</dt><dd>${labsLine}</dd></div>
      </dl></section>`;
    const relatedList = `<ul>${related.map(({ a, x }) => `<li><a href="#planner" class="pl-ask" data-ask="${esc(a.id)}">${esc(a.label)}</a>: ${esc(statText(x))}</li>`).join("")}</ul>`;
    // No proposal on record: say so, then give what the site does have on the subject.
    if (A.isNew) {
      const cite = (x) => `<li>${esc(x.text)}${src(x.url)}</li>`;
      const proof = A.effects.flatMap((e) => (e.evidence || []).slice(0, A.effects.length > 1 ? 1 : 3)).slice(0, 3);
      return `<section class="pl-card pl-wide pl-focus" aria-labelledby="pl-h-focus"><h3 id="pl-h-focus">Your engagement: ${esc(A.label)} at ${esc(c.name)}</h3>
      <p class="status-note pl-focus-sub">No proposal on this is on record, so there is no past vote to compare with. Below is what the site does have: the subject, who is involved, and the policy around it.</p>
      <section class="pl-band"><h4 class="pl-band-h">The ask</h4>
      <dl class="pl-focus-grid">
        <div><dt>Precedent</dt><dd>None in this dataset${A.searched ? `. ${esc(A.searched)}` : "."}</dd></div>
        <div><dt>${A.wording ? "Example wording" : "What companies can do"}</dt><dd>${esc(A.wording || A.about)}</dd></div>
        <div><dt>Support for any AI proposal</dt><dd><span class="ticker">Median share of votes cast in favor, by year.</span><ul><li>${yrs(allYears)}</li></ul></dd></div>
        <div><dt>Related asks with a record</dt><dd>${related.length ? `<span class="ticker">At every company in this dataset.</span>${relatedList}` : "None in this dataset."}</dd></div>
      </dl></section>
      ${involved}
      <section class="pl-band"><h4 class="pl-band-h">Evidence and policy</h4>
      <dl class="pl-focus-grid">
        <div><dt>Evidence</dt><dd>${proof.length ? `<ul>${proof.map(cite).join("")}</ul>` : "None on file."}</dd></div>
        <div class="pl-policy-env"><dt>Policy environment</dt><dd>${A.covers.length ? `<span class="ticker">Rules and commitments that already ask for this:</span><ul class="pl-env-rules">${A.covers.slice(0, 3).map(cite).join("")}</ul>` : ""}${policyEnv(ask)}</dd></div>
      </dl></section>
      <p class="note">From this site's records. This is not a recommendation.</p>
    </section>`;
    }
    return `<section class="pl-card pl-wide pl-focus" aria-labelledby="pl-h-focus"><h3 id="pl-h-focus">Your engagement: ${esc(askOf(ask).label)} at ${esc(c.name)}</h3>
      <p class="status-note pl-focus-sub">What the record shows for the ask and company you chose, in three parts: its track record, who is involved, and the policy and public opinion around it.</p>
      <section class="pl-band"><h4 class="pl-band-h">Track record</h4>
      <dl class="pl-focus-grid">
        <div><dt>Record of this ask</dt><dd><span class="ticker">At every company in this dataset, not only ${esc(c.name)}.</span><ul>
          <li>${plural(me.n, "proposal")} filed</li>
          <li>${me.votes ? `${me.votes} went to a shareholder vote; median ${pct(me.med)} of votes cast in favor` : "None has gone to a shareholder vote yet"}</li>
          <li>${me.wins} ended in a company commitment or a majority vote</li></ul>${jump("pl-h-rec", "Details")}</dd></div>
        <div><dt>Support over time</dt><dd>${trend}</dd></div>
        <div><dt>This ask at other companies</dt><dd>${othersLine}</dd></div>
        <div><dt>Related asks with a stronger record</dt><dd><span class="ticker">Same counts, at every company.</span>${related.length ? relatedList : "None in this dataset: this ask has the strongest record among related asks."}</dd></div>
      </dl></section>
      ${involved}
      <section class="pl-band"><h4 class="pl-band-h">Policy and public opinion</h4>
      <dl class="pl-focus-grid">
        <div class="pl-policy-env"><dt>Policy environment</dt><dd>${policyEnv(ask)}</dd></div>
        <div><dt>Public opinion (polls)</dt><dd>${polls.length ? `<ul>${polls.map((p) => `<li class="pl-poll"><strong>${esc(p.result)}</strong> <span class="ticker">${esc(p.population || "")}${p.n ? `, n = ${Number(p.n).toLocaleString("en-US")}` : ""}; ${esc(p.pollster)}, fieldwork from ${esc(fmtMonth(p.fielded))}</span>${src(p.url)}${p.fit_note ? `<span class="note">${esc(p.fit_note)}</span>` : ""}</li>`).join("")}</ul>` : ((D.opinion && D.opinion.not_found) || {})[ask] ? esc(D.opinion.not_found[ask]) : "No sourced poll on file for this ask yet."}</dd></div>
      </dl></section>
      <p class="note">Computed by this site from the records on this page. A record shows what has happened, not what will; this is not a recommendation.</p>
    </section>`;
  }

  // ---------- How this ask has gone ----------
  function record(c, ask) {
    const t = tick(c);
    const all = D.proposals.filter((p) => p.ask_id === ask);
    const here = all.filter((p) => p.company === t).sort((a, b) => String(b.meeting_date || b.year).localeCompare(String(a.meeting_date || a.year)));
    const crit = all.filter((p) => idx.critical.has(p.id));
    const voted = all.filter((p) => p.status === "voted" && p.support_pct != null && !idx.critical.has(p.id));
    const med = median(voted.map((p) => p.support_pct));
    const best = voted.slice().sort((a, b) => b.support_pct - a.support_pct)[0];
    const cos = [...new Set(all.map((p) => p.company))];
    const thr = window.RULES && window.RULES.RESUBMISSION_THRESHOLDS;
    const row = (p) => `<li><strong>${esc(p.company)}</strong> ${esc(p.year)}: ${esc(p.title)}${p.reviewed === false ? ` <span class="unverified">found automatically in the SEC record, not yet reviewed</span>` : ""} · ${esc(window.statusLabel ? window.statusLabel(p).toLowerCase() : p.status)}${p.support_pct != null ? ` · ${esc(p.support_pct)}%` : ""}${idx.critical.has(p.id) ? ` <span class="ticker">filed by a filer critical of ESG</span>` : ""}${src(p.results_url || p.proxy_url || p.source_url, p.results_url ? "results" : p.proxy_url ? "proxy" : "source")}</li>`;
    const critNote = crit.length ? ` ${plural(crit.length, "filing")} came from ${crit.length === 1 ? "a filer" : "filers"} critical of ESG and ${crit.length === 1 ? "is" : "are"} left out of the support figures${voted.length ? "" : ", which leaves no vote to summarize"}.` : "";
    return `<section class="pl-card" aria-labelledby="pl-h-rec"><h3 id="pl-h-rec">How this ask has gone</h3>
      <p>${all.length ? `Filed ${plural(all.length, "time")} at ${plural(cos.length, "company", "companies")} in this dataset since ${Math.min(...all.map((p) => p.year))}${voted.length ? `; median support ${pct(med)} across ${plural(voted.length, "vote")}${best ? `, highest ${pct(best.support_pct)} at ${esc(best.company)} ${esc(best.year)}` : ""}` : ""}.${critNote}` : "Not filed at any company in this dataset."}</p>
      <h4>At ${esc(c.name)}</h4>
      ${here.length ? `<ul class="steps tight">${here.map(row).join("")}</ul>${thr ? `<p class="note">SEC resubmission thresholds for a similar proposal within three years: ${thr.join("%, ")}% after one, two or three votes (this site's reading of Rule 14a-8(i)(12)).</p>` : ""}` : `<p class="status-note">Not filed here in this dataset.</p>`}
      ${all.length > here.length ? `<details><summary>Elsewhere (${all.length - here.length})</summary><ul class="steps tight">${all.filter((p) => p.company !== t).sort((a, b) => (b.year || 0) - (a.year || 0)).map(row).join("")}</ul></details>` : ""}
      ${t ? `<div class="campaigns-slot" data-co="${esc(t)}" data-ask="${esc(ask)}"></div>` : ""}
    </section>`;
  }

  // ---------- Timing and rights ----------
  function timing(c) {
    const t = tick(c);
    const upcoming = D.proposals.filter((p) => p.company === t && p.status === "upcoming" && !(window.voteHeld && window.voteHeld(p)));
    const route = c.route_status ? (window.ACT_LABEL || {})[c.route_status] || c.route_status : null;
    const ties = ((D.valueChain && D.valueChain.all_ties) || []).filter((x) => x.from === c.id && x.kind === "lab tie").slice(0, 5);
    const fact = (l, answer, detail) => `<div><dt>${esc(l)}</dt><dd>${window.factText(answer, detail)}</dd></div>`;
    // A sourced sentence as answer and detail, with the source link after whichever comes last.
    const said = (l, x) => { const [a, d] = window.factSplit(x.text); return d ? fact(l, esc(a), esc(d) + src(x.url)) : fact(l, esc(a) + src(x.url)); };
    const notice = c.bylaw && /notice/i.test(c.bylaw.text || "") ? c.bylaw : null;
    const us = c.shareholder_route === "US proxy rules apply";
    const passed = c.next_proposal_deadline && !deadlineOpen(c) && (c.next_proposal_deadline_status === "passed" || String(c.next_proposal_deadline) < today());
    return `<section class="pl-card" aria-labelledby="pl-h-time"><h3 id="pl-h-time">Timing and rights at ${esc(c.name)}</h3>
      <dl class="summary">
        ${c.next_proposal_deadline
          ? fact("Next filing deadline", `${esc(fmt(c.next_proposal_deadline))}${passed ? " (passed)" : ""}${src(c.next_proposal_deadline_source, "proxy")}`)
          : fact("Next filing deadline", c.next_proposal_deadline_note || notice ? "No Rule 14a-8 date yet" : "Not on file",
            [c.next_proposal_deadline_note ? esc(c.next_proposal_deadline_note) + src(c.next_proposal_deadline_source) : "", notice ? `Advance notice under the bylaws: ${esc(window.lowFirst(notice.text))}${src(notice.url)}` : ""].filter(Boolean).join("<br>"))}
        ${us ? fact("Shares needed under SEC rules", "$2,000 held for 3 years", `Or $15,000 for 2 years, or $25,000 for 1 year${link14a8}`) : ""}
        ${c.threshold && c.threshold.text ? said("Shares needed under the company's bylaws", c.threshold) : ""}
        ${upcoming.length ? fact("AI proposals on the next ballot", upcoming.length, upcoming.map((p) => `${esc(p.title)} (${esc(fmt(p.meeting_date))})${src(p.proxy_url, "proxy")}`).join("<br>")) : fact("AI proposals on the next ballot", "None on file")}
        ${us ? fact("Can shareholders still act if Rule 14a-8 ends?", route ? esc(route) : "Not researched", esc(c.route_status_reason || "")) : fact("Which rules apply", esc((c.shareholder_route || "not researched").replace(/^./, (m) => m.toUpperCase())), "Filing deadlines here cover US-listed companies under the US proxy rules only.")}
        ${us ? fact("SEC review if your proposal is excluded", ...secReview()) : ""}
        ${c.director_voting && c.director_voting.text ? said("Director elections", c.director_voting) : ""}
        ${ties.length ? fact("Ties to frontier labs", ties.length, ties.map((x) => `${esc(x.to_label || x.to)}: ${esc(x.type)}${src(x.source_url)}`).join("<br>")) : ""}
      </dl></section>`;
  }

  // The SEC staff's role in exclusions, from the dated events on the causal map (data/causality.json).
  const link14a8 = src("https://www.ecfr.gov/current/title-17/chapter-II/part-240/subject-group-ECFR8c9733e13b955d6/section-240.14a-8", "rule text");
  function secReview() {
    const ev = new Map(((D.causality && D.causality.events) || []).map((e) => [e.id, e]));
    const e1 = ev.get("sec-noaction-pause"), e2 = ev.get("sec-aug14-statement");
    const courts = ["bjs-14a8-injunction-2026", "chubb-14a8-pi-denied-2026"].map((id) => ev.get(id)).filter(Boolean);
    if (!e1 && !e2) return ["Not on file"];
    return ["None at present", `SEC staff stopped answering most requests on ${esc(fmt(e1 && e1.date))}${src(e1 && e1.source_url, "SEC")} and all of them on ${esc(fmt(e2 && e2.date))}${src(e2 && e2.source_url, "SEC")}, until the Division announces otherwise.
      <br>The company must still notify the SEC and you 80 days before it files its definitive proxy. A proponent's remedy is in court${courts.length ? `, where 2026 rulings went both ways: ${courts.map((e) => `${esc(e.title)}${src(e.source_url, "order")}`).join("; ")}` : ""}.`];
  }

  // ---------- Support range, logged forecasts and the ask designer (planner-tools.js) ----------
  function tools(c, ask) {
    if (c.shareholder_route !== "US proxy rules apply" || !window.PLANNER_TOOLS) return "";
    const t = tick(c);
    const up = D.proposals.filter((p) => p.company === t && p.ask_id === ask && p.status === "upcoming" && !(window.voteHeld && window.voteHeld(p))).map((p) => `${p.title} (${fmt(p.meeting_date)})`).join("; ");
    return `<div class="pl-grid"><div class="pltools-slot" data-kind="forecast" data-co="${esc(t)}" data-ask="${esc(ask)}" data-name="${esc(c.name)}" data-upcoming="${esc(up)}"></div><div class="pltools-slot" data-kind="designer" data-ask="${esc(ask)}"></div></div>`;
  }

  // ---------- Ideas ----------
  function ideas(c, ask) {
    const t = tick(c);
    const R = window.ROLES;
    const role = R ? R.roleOf(c) : c.tier;
    const peers = new Set(D.companies.filter((x) => x !== c && (R ? R.roleOf(x) : x.tier) === role).map(tick).filter(Boolean));
    const hereAsks = new Set(D.proposals.filter((p) => p.company === t).map((p) => p.ask_id));
    const gap = new Map();
    D.proposals.forEach((p) => {
      if (!p.ask_id || p.ask_id === ask || hereAsks.has(p.ask_id) || !peers.has(p.company)) return;
      const g = gap.get(p.ask_id) || { cos: new Set(), sup: [] };
      g.cos.add(p.company); if (p.support_pct != null && !idx.critical.has(p.id)) g.sup.push(p.support_pct);
      gap.set(p.ask_id, g);
    });
    const gaps = [...gap.entries()].sort((a, b) => b[1].cos.size - a[1].cos.size).slice(0, 6);
    const filedAt = new Set(D.proposals.filter((p) => p.ask_id === ask).map((p) => p.company));
    const untouched = usCos().filter((x) => x !== c && !filedAt.has(tick(x)) && deadlineOpen(x))
      .sort((a, b) => String(a.next_proposal_deadline).localeCompare(String(b.next_proposal_deadline))).slice(0, 8);
    return `<section class="pl-card" aria-labelledby="pl-h-ideas"><h3 id="pl-h-ideas">Other asks and companies to consider</h3>
      <p class="status-note">Two lists from this site's records: other asks you could bring to ${esc(c.name)}, and other companies where you could bring this ask. Click one to switch the plan to it.</p>
      <h4>Other asks for ${esc(c.name)}</h4>
      <p class="ticker">Filed at its peers (${esc(low(roleLabel(c)))}) but never at ${esc(c.name)} in this dataset.</p>
      ${gaps.length ? `<ul class="steps tight">${gaps.map(([a, g]) => `<li><button type="button" class="linklike pl-ask" data-ask="${esc(a)}">${esc(askOf(a).label)}</button>: filed at ${esc([...g.cos].join(", "))}${g.sup.length ? `, median support ${pct(median(g.sup))}` : ""}</li>`).join("")}</ul>` : `<p class="status-note">None in this dataset.</p>`}
      <h4>Other companies for this ask</h4>
      <p class="ticker">US-listed companies whose filing deadline is still open and where this ask has not been filed in this dataset, soonest deadline first.</p>
      ${untouched.length ? `<ul class="steps tight">${untouched.map((x) => `<li><button type="button" class="linklike pl-co" data-co="${esc(x.id || x.ticker)}">${esc(x.name)}</button>: deadline ${esc(fmt(x.next_proposal_deadline))}${src(x.next_proposal_deadline_source, "proxy")}</li>`).join("")}</ul>` : `<p class="status-note">None on file.</p>`}
    </section>`;
  }

  // ---------- Fund votes for an ask by family, with sources and review status ----------
  function familyVotes(ask) {
    const askProps = new Map(D.proposals.filter((p) => p.ask_id === ask).map((p) => [p.id, p]));
    const fam = new Map();
    const held = new Set((D.fundVotes && D.fundVotes.held_back_proposals) || []);
    idx.votes.forEach((r) => {
      const p = askProps.get(r.proposal_id);
      // Rows the matcher could not settle (NEEDS_CHECK) and held-back proposals are not counted as votes.
      if (!p || r.vote === "NEEDS_CHECK" || held.has(r.proposal_id)) return;
      const f = fam.get(r.family) || { for: 0, n: 0, unreviewed: 0, years: new Set(), items: [] };
      f.n += 1; f.years.add(p.year);
      if (r.vote === "FOR") { f.for += 1; f.items.push({ text: `${p.company} ${p.year}`, url: (r.sources || [])[0] }); }
      if (!r.reviewed) f.unreviewed += 1;
      fam.set(r.family, f);
    });
    return fam;
  }
  const voteText = (f) => `${f.for} of ${f.n} proposals, ${[...f.years].sort().join(", ")} (Form N-PX)`;
  const unrev = (f) => (f.unreviewed ? ` <span class="unverified">matched automatically, ${f.unreviewed} of ${f.n} not yet reviewed</span>` : "");

  // ---------- Organizations with a public record on this ask or company ----------
  const score = (x) => x.kinds.size - (x.kinds.has("coal") ? 1 : 0);
  function organizations(c, ask, mine) {
    const t = tick(c);
    const cand = new Map();
    const add = (org, kind, item, url) => {
      if (!org || org === mine || !idx.nodes.has(org)) return;
      if (!cand.has(org)) cand.set(org, { org, kinds: new Map(), filings: 0 });
      const x = cand.get(org);
      if (!x.kinds.has(kind)) x.kinds.set(kind, new Map());
      if (!x.kinds.get(kind).has(item)) x.kinds.get(kind).set(item, url);
    };
    const best = new Map(); // strongest role per organization and proposal: lead > co > backed
    const rank = (type) => (LEAD.has(type) ? 3 : CO.has(type) ? 2 : BACK.has(type) ? 1 : 0);
    idx.acts.forEach((a) => {
      const r = rank(a.type);
      if (!r) return;
      const k = a.org + "|" + a.prop.id;
      if (!best.has(k) || best.get(k).r < r) best.set(k, Object.assign({}, a, { r }));
    });
    best.forEach((a) => {
      const label = `${a.prop.company} ${a.prop.year}`;
      if (a.prop.ask_id === ask && a.prop.company !== t) { add(a.org, a.r === 3 ? "lead" : a.r === 2 ? "co" : "back", label, a.url); if (a.r >= 2 && cand.has(a.org)) cand.get(a.org).filings += 1; }
      if (a.prop.company === t) add(a.org, "here", `${a.r === 3 ? "lead filer" : a.r === 2 ? "co-filer" : "backed"}, ${a.prop.year}: ${String(a.prop.label || "").split(": ").slice(1).join(": ")}`, a.url);
    });
    familyVotes(ask).forEach((f, famName) => {
      if (!f.for) return;
      add(FAMILY_ORG[famName], "votes", voteText(f), f.items[0] && f.items[0].url);
      const x = cand.get(FAMILY_ORG[famName]);
      if (x) x.unrev = f;
    });
    idx.holdsAt.filter((h) => h.co === t).forEach((h) => add(h.org, "holds", `${h.value ? money(h.value) + ", " : ""}${idx.holdSrc.get(h.url) || "holdings filing"}`, h.url));
    if (mine && idx.members.has(mine)) {
      const myC = idx.members.get(mine);
      cand.forEach((x) => [...(idx.members.get(x.org) || [])].filter((k) => myC.has(k)).forEach((k) => add(x.org, "coal", (idx.nodes.get(k) || {}).label || k, (idx.nodes.get(k) || {}).source_url)));
    }
    const all = [...cand.values()].sort((a, b) => score(b) - score(a) || b.filings - a.filings || idx.nodes.get(a.org).label.localeCompare(idx.nodes.get(b.org).label));
    const list = all.slice(0, S.showAll ? all.length : 20);
    const shortlist = getList();
    const rows = list.map((x) => {
      const n = idx.nodes.get(x.org);
      const ppl = (idx.people.get(x.org) || []).slice(0, 2);
      const inList = shortlist.some((s) => s.id === x.org);
      const opp = /anti-ESG/i.test(n.org_type || "");
      const kinds = KINDS.filter((k) => x.kinds.has(k.id));
      const reasons = KINDS.filter((k) => x.kinds.has(k.id)).map((k) => `<li><strong>${esc(k.label)}:</strong> ${[...x.kinds.get(k.id).entries()].map(([it, u]) => `${esc(it)}${src(u)}`).join("; ")}${k.id === "votes" && x.unrev ? unrev(x.unrev) : ""}</li>`).join("");
      return `<tr class="pl-org"><td data-label="Organization"><strong>${esc(n.label)}</strong><div class="ticker">${esc(n.org_type || n.type)} · ${plural(score(x), "kind")} of record on this ask or company</div>${opp ? `<div class="note">Files from a critical stance on ESG; it can share an ask while seeking a different outcome.</div>` : ""}</td>
        <td data-label="Public record"><details class="pl-rec"><summary><span class="pl-tags">${kinds.map((k) => `<span class="pl-tag pl-tag-${k.id}">${esc(k.short)} <span class="pl-tag-n">${x.kinds.get(k.id).size}</span></span>`).join("")}</span><span class="pl-rec-open">Show the record and sources</span></summary><ul class="pl-why">${reasons}</ul></details></td>
        <td data-label="Engagement leads">${ppl.length ? ppl.map((p) => `<div class="pl-lead">${p.profile_url ? `<a href="${esc(p.profile_url)}" target="_blank" rel="noopener">${esc(p.name)}</a>` : esc(p.name)}<span class="ticker"> · ${esc(p.title)}</span></div>`).join("") : `<span class="ticker">no lead on file</span>`}</td>
        ${SHORTLIST_ON ? `<td><button type="button" class="chip pl-add" data-org="${esc(x.org)}" aria-pressed="${inList}" aria-label="Shortlist ${esc(n.label)}">Shortlist</button></td>` : ""}</tr>`;
    }).join("");
    return `<section class="pl-card pl-wide" aria-labelledby="pl-h-who"><h3 id="pl-h-who" tabindex="-1">Investors and advocacy groups with a public record on this ask or at ${esc(c.name)}</h3>
      <p class="status-note">Who has already worked on this ask or at this company. The tags show each kind of public record and how many items; open a row for the full record with sources. A starting list for outreach, not a recommendation.</p>
      <details class="pl-how-list"><summary>How this list is built, and a note on working with other investors</summary>
      <p class="ticker">The kinds of record: ${KINDS.map((k) => `<strong>${esc(k.short)}</strong> (${esc(k.label.toLowerCase())})`).join("; ")}. Sorted by how many kinds apply (a shared coalition is shown but does not count), then by how many filings of this ask. A record shows what an organization has done, not whether it would work with you.</p>
      <p class="note pl-collab">Investors may talk to each other about an ask, but each must still act on its own fiduciary duty, and joint commitments by investor groups such as Climate Action 100+ have drawn antitrust scrutiny in the US (<a href="https://www.insurancejournal.com/news/national/2024/06/11/778996.htm" target="_blank" rel="noopener">House Judiciary Committee report, June 2024</a>). Check with your own counsel before agreeing a joint position or voting plan.</p></details>
      <p class="count-line">Showing ${list.length} of ${all.length}.${all.length > 20 ? ` <button type="button" class="linklike" id="pl-more">${S.showAll ? "Show the first 20" : "Show all"}</button>` : ""}</p>
      ${rows ? `<div class="table-wrap"><table class="pl-orgs"><thead><tr><th scope="col">Investor or group</th><th scope="col">Public record</th><th scope="col">Engagement leads</th>${SHORTLIST_ON ? `<th scope="col"><span class="visually-hidden">Shortlist</span></th>` : ""}</tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="status-note">No organization in this dataset has filed, backed or voted for this ask, or reported holdings here. <button type="button" class="linklike" data-mates>See who works on related asks</button></p>`}
    </section>`;
  }

  // ---------- Your organization's own record ----------
  function yours(c, ask, mine) {
    if (!mine || !idx.nodes.has(mine)) return "";
    const n = idx.nodes.get(mine), t = tick(c);
    const fam = Object.keys(FAMILY_ORG).find((k) => FAMILY_ORG[k] === mine);
    const fv = fam ? familyVotes(ask).get(fam) : null;
    const holds = idx.holdsAt.filter((h) => h.org === mine && h.co === t);
    const filed = idx.acts.filter((a) => a.org === mine && (LEAD.has(a.type) || CO.has(a.type) || BACK.has(a.type)) && (a.prop.ask_id === ask || a.prop.company === t));
    const coal = [...(idx.members.get(mine) || [])].map((k) => idx.nodes.get(k)).filter(Boolean);
    return `<section class="pl-card" aria-labelledby="pl-h-mine"><h3 id="pl-h-mine">${esc(n.label)}: its own record here</h3>
      <ul class="steps tight">
        <li><strong>Its funds' votes on this ask:</strong> ${fv ? `FOR on ${esc(voteText(fv))}${src(fv.items[0] && fv.items[0].url)}${unrev(fv)}` : "no Form N-PX votes on this ask in this dataset"}</li>
        <li><strong>Holdings of ${esc(c.name)}:</strong> ${holds.length ? holds.map((h) => `${h.value ? money(h.value) + ", " : ""}${esc(idx.holdSrc.get(h.url) || "holdings filing")}${src(h.url)}`).join("; ") : "none reported in this dataset"}</li>
        <li><strong>Filings or backing on this ask or at this company:</strong> ${filed.length ? filed.map((a) => `${esc(a.prop.company)} ${esc(a.prop.year)} (${esc(a.type)})${src(a.url)}`).join("; ") : "none in this dataset"}</li>
        <li><strong>Coalitions:</strong> ${coal.length ? coal.map((k) => esc(k.label)).join(", ") : "none recorded"}</li>
      </ul></section>`;
  }

  // ---------- Policy environment (in Your engagement, beside the polls) ----------
  // Where each effect this ask addresses stands in the Gaps heatmap (US, in force), with a link to its row; then the
  // policies on the causal map that require part of the ask, by region, folded (owner, 2026-12-10).
  function policyEnv(ask) {
    const effects = (((D.effects && D.effects.areas) || []).flatMap((a) => a.effects)).filter((e) => (askOf(ask).isNew ? askOf(ask).effects.some((x) => x.id === e.id) : (e.ask_ids || []).includes(ask)));
    const INV = D.inventory, CV = window.COVERAGE;
    const SHORT = { binding_law: "binding", soft_law: "soft law", voluntary_commitment: "voluntary", investor_action: "investor" };
    const stands = INV && CV ? effects.map((e) => ({ e, s: CV.standOf(INV, e.id) })) : [];
    const gaps = stands.filter((x) => x.s.stand <= 2).length;
    const head = stands.length
      ? `${stands.length === 1 ? "" : `<p class="pl-env-lead"><strong>${gaps === stands.length ? "Policy gaps" : gaps ? `${gaps} of ${stands.length} effects are policy gaps` : "Binding law covers part of this"}</strong> <span class="ticker">in the US, laws in force${gaps === stands.length ? ": no binding law reaches these effects" : ""}.</span></p>`}
        <ul class="pl-env">${stands.map(({ e, s }) => `<li><span class="cv-stand cv-stand-${esc(s.cls)} cv-dot" aria-hidden="true"></span> <a href="#topics" class="pl-gap" data-gap="${esc(e.id)}">${esc(e.label)}</a>: ${esc(s.label.toLowerCase())} ${Object.values(s.counts).some(Boolean) ? `<span class="ticker">(${Object.entries(s.counts).filter(([, n]) => n).map(([k, n]) => `${n} ${SHORT[k]}`).join(" · ")})</span>` : ""}</li>`).join("")}</ul>
        <span class="ticker">${stands.length === 1 ? "US, laws in force. " : ""}From the Gaps heatmap in Effects of AI; open an effect to see its row.</span>`
      : !D.effects && !envLoaded ? `<p class="ticker">Loading…</p>` : !effects.length ? `<p class="ticker">No Effects of AI area is linked to this ask.</p>` : `<p class="ticker">The governance inventory did not load.</p>`;
    return head + policyMap(ask);
  }
  function policyMap(ask) {
    const ev = new Map(((D.causality && D.causality.events) || []).map((e) => [e.id, e]));
    const rows = ((D.coverage && D.coverage.entries) || []).filter((r) => r.ask_id === ask);
    const byRegion = new Map();
    rows.forEach((r) => { const e = ev.get(r.policy_id) || {}; const k = e.region || "Checked, none found"; if (!byRegion.has(k)) byRegion.set(k, []); byRegion.get(k).push({ r, e }); });
    const covering = rows.filter((r) => r.coverage !== "none");
    const full = rows.filter((r) => r.coverage === "full").length;
    if (!rows.length) return "";
    return `<details class="pl-env-map"><summary>Policies on the causal map that require part of this ask (${covering.length})</summary>
      <p class="ticker">${covering.length ? `${plural(covering.length, "policy", "policies")} on the map cover part of this ask; ${full ? `${full} in full` : "none in full"}.` : "No policy on the map requires any part of this ask."} This site's reading of each text, not yet confirmed by a person.</p>
      ${[...byRegion.entries()].map(([reg, list]) => `<details><summary>${esc(reg)} (${list.length})</summary><ul class="steps tight">${list.map(({ r, e }) => `<li><strong>${esc(e.title || "No policy found")}</strong>${e.status && !String(r.note || "").toLowerCase().startsWith(String(e.status).toLowerCase()) ? ` <span class="ticker">(${esc(e.status)})</span>` : ""}: ${esc(r.note)}${src(r.source_url)}</li>`).join("")}</ul></details>`).join("")}
    </details>`;
  }

  // ---------- Shortlist (this browser only) ----------
  const getList = () => store.get(STORE, S.memory || []);
  const setList = (l) => { S.memory = l; store.set(STORE, l); };
  function drawShortlist() {
    const list = getList();
    const box = document.getElementById("pl-shortlist");
    if (!box) return;
    box.innerHTML = `<h3 id="pl-h-list" tabindex="-1">Your shortlist (${list.length})</h3>
      ${list.length ? `<ul class="steps tight">${list.map((s) => `<li><strong>${esc(s.name)}</strong>${s.people ? ` · ${esc(s.people)}` : ""} <span class="ticker">for ${esc(s.context)}</span> <button type="button" class="linklike pl-remove" data-org="${esc(s.id)}" aria-label="Remove ${esc(s.name)}">Remove</button></li>`).join("")}</ul>
        <p><button type="button" class="chip" id="pl-export">Download as CSV</button> <button type="button" class="chip" id="pl-clear">Clear</button></p>` : `<p class="status-note">Use "Shortlist" in the table to build an outreach list. It is kept in this browser only; nothing is sent anywhere.</p>`}`;
    box.querySelectorAll(".pl-remove").forEach((b) => b.addEventListener("click", () => { setList(getList().filter((s) => s.id !== b.dataset.org)); draw(); document.getElementById("pl-h-list").focus({ preventScroll: true }); }));
    const ex = document.getElementById("pl-export");
    if (ex) ex.addEventListener("click", () => {
      const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const csv = ["Investor or group,Engagement leads,Planned for,Public record at the time,Network id"].concat(getList().map((s) => [s.name, s.people, s.context, s.record, s.id].map(q).join(","))).join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "engagement-shortlist.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    const cl = document.getElementById("pl-clear");
    if (cl) cl.addEventListener("click", () => { setList([]); draw(); document.getElementById("pl-h-list").focus({ preventScroll: true }); });
  }

  // ---------- Page ----------
  const planCode = () => [S.co, S.ask, S.mine].map((v) => encodeURIComponent(v || "")).join("~").replace(/~+$/, "");
  const planUrl = () => `${location.pathname}${planCode() ? `?plan=${planCode()}` : ""}#planner`;
  // The effects list and the governance inventory (480 KB) load only once a plan is open, for Policy environment.
  let envLoading = null, envLoaded = false;
  function loadEnv() {
    if (!envLoading) envLoading = Promise.all(["ai_effects", "inventory"].map((f) => fetch(`data/${f}.json`).then((r) => r.json()).catch(() => null)))
      .then(([e, i]) => { envLoaded = true; D.effects = e; D.inventory = i; if (document.getElementById("pl-h-focus")) draw(); });
    return envLoading;
  }
  function draw(reveal = false) {
    const c = coById(S.co);
    const out = document.getElementById("pl-out");
    const ready = c && S.ask;
    if (ready && !envLoading) loadEnv();
    out.innerHTML = ready ? `${focus(c, S.ask)}<p class="note pl-trk-link">Every ask at every company: <a href="#tracker">All AI proposals, each ask by company</a>.</p><div class="pl-grid">${askOf(S.ask).isNew ? "" : record(c, S.ask)}${timing(c)}</div>${ideas(c, S.ask)}${organizations(c, S.ask, S.mine)}${tools(c, S.ask)}<div class="pl-grid">${yours(c, S.ask, S.mine)}</div>` : "";
    out.querySelectorAll(".pl-add").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.org, n = idx.nodes.get(id), list = getList();
      const row = b.closest("tr"), record = row ? [...row.querySelectorAll(".pl-why > li > strong")].map((s) => s.textContent.replace(/:$/, "")).join("; ") : "";
      setList(list.some((s) => s.id === id) ? list.filter((s) => s.id !== id) : list.concat([{ id, name: n.label, people: (idx.people.get(id) || []).slice(0, 2).map((p) => p.name).join("; "), context: `${c.name}: ${askOf(S.ask).label}`, record }]));
      draw();
      const again = document.querySelector(`.pl-add[data-org="${CSS.escape(id)}"]`);
      if (again) again.focus({ preventScroll: true });
    }));
    out.querySelectorAll(".pl-ask").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); S.ask = b.dataset.ask; sync(true); }));
    // Policy environment: open Effects of AI on the Gaps heatmap at this effect's row.
    out.querySelectorAll(".pl-gap").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      if (!window.COVERAGE) { location.hash = "#topics"; return; }
      window.COVERAGE.pending = a.dataset.gap;
      location.hash = "#topics";
      // Effects of AI builds itself when first shown, so wait (up to 5 s) for its Gaps button.
      let tries = 0;
      const go = () => {
        const heat = document.querySelector('#tab-topics [data-view="heat"]'), box = document.querySelector("#tab-topics .tp-heat");
        if (!heat || !box) { if (++tries < 50) setTimeout(go, 100); return; }
        const built = box.dataset.built && box.cvRender;
        heat.click();
        if (built) box.cvRender();
      };
      setTimeout(go, 100);
    }));
    out.querySelectorAll(".pl-co").forEach((b) => b.addEventListener("click", () => { S.co = b.dataset.co; sync(true); }));
    out.querySelectorAll(".pl-jump").forEach((a) => a.addEventListener("click", (e) => { const h = document.getElementById(a.dataset.to); if (!h) return; e.preventDefault(); h.tabIndex = -1; h.focus({ preventScroll: true }); window.MOTION.glide(h, { block: "start" }); }));
    const more = document.getElementById("pl-more");
    if (more) more.addEventListener("click", () => { S.showAll = !S.showAll; draw(); const h = document.getElementById("pl-h-who"); h.focus({ preventScroll: true }); window.MOTION.glide(h, { block: "nearest" }); });
    // Grid: one square in the tab order; arrow keys move.
    const cells = [...out.querySelectorAll("button.pl-mx")];
    if (cells.length && !cells.some((b) => b.tabIndex === 0)) cells[0].tabIndex = 0;
    const at = (r, ci) => out.querySelector(`.pl-mx[data-r="${r}"][data-c="${ci}"]`);
    cells.forEach((b) => {
      b.addEventListener("click", () => {
        S.co = b.dataset.co; S.ask = b.dataset.ask; sync(false);
        const again = out.querySelector('.pl-mx[aria-current="true"]');
        if (again) again.focus({ preventScroll: true });
        // Choosing a square (click, Enter or Space; arrow keys only move focus) shows the result: scroll to the plan.
        const h = document.getElementById("pl-h-rec");
        if (h) window.MOTION.glide(h, { block: "start" });
      });
      b.addEventListener("keydown", (e) => {
        const r = +b.dataset.r, ci = +b.dataset.c;
        const to = { ArrowRight: [r, ci + 1], ArrowLeft: [r, ci - 1], ArrowDown: [r + 1, ci], ArrowUp: [r - 1, ci], Home: [r, 0], End: [r, cells.filter((x) => +x.dataset.r === r).length - 1] }[e.key];
        if (!to) return;
        const n = at(to[0], to[1]);
        if (!n) return;
        e.preventDefault();
        cells.forEach((x) => { x.tabIndex = -1; });
        n.tabIndex = 0;
        n.focus();
      });
    });
    const cur = out.querySelector('.pl-mx[aria-current="true"]'), wrap = out.querySelector(".pl-mx-wrap");
    if (reveal && cur && wrap) {
      const rowHead = out.querySelector(".pl-mx-row"), w = rowHead ? rowHead.offsetWidth : 0;
      const td = cur.closest("td"), left = td.offsetLeft - w, right = td.offsetLeft + td.offsetWidth;
      if (left < wrap.scrollLeft || right > wrap.scrollLeft + wrap.clientWidth) wrap.scrollLeft = Math.max(0, left - 40);
    }
    drawShortlist();
    if (!ready) { const docs = document.getElementById("pl-docs"); if (docs) docs.innerHTML = ""; return; }
    if (window.CAMPAIGNS) window.CAMPAIGNS.fill(out);
    if (window.PLANNER_TOOLS) window.PLANNER_TOOLS.fill(out, { coName: c.name, askLabel: askOf(S.ask).label, proposals: D.proposals, askOf, critical: idx.critical });
    // The last step of the site: the same company and ask, tested forward in Plan and test › Scenario modelling.
    const nx = document.getElementById("pl-next");
    if (nx) nx.href = planUrl().replace(/#planner$/, "#mapeng");
    const sv = document.getElementById("pl-save"), sm = document.getElementById("pl-save-msg");
    if (sv && window.SAVED_PLANS) { const kept = window.SAVED_PLANS.has(S); sv.textContent = kept ? "Saved to your plans" : "Save to your plans"; sv.setAttribute("aria-pressed", String(kept)); if (sm) sm.textContent = ""; }
    // The same company and ask, suggested for the Prediction board (board.js builds the GitHub form address).
    const bd = document.getElementById("pl-board");
    if (bd) bd.href = window.BOARD_SUGGEST ? window.BOARD_SUGGEST(c.name, askOf(S.ask).label)
      : `https://github.com/sophiaquinlanware/shareholder-advocacy-ai-landscape/issues/new?template=suggest-question.yml`;
    // The same suggestion, posted from this page (board-live.js): the form carries this company and ask.
    const slot = document.getElementById("pl-board-form");
    if (slot && window.BOARD_SUGGEST_FORM) {
      const f = slot.querySelector("form");
      if (!f) slot.innerHTML = window.BOARD_SUGGEST_FORM("pl-sg", c.name, askOf(S.ask).label);
      else { f.elements.company.value = c.name; f.elements.ask.value = askOf(S.ask).label; }
    }
    // planner-docs.js (UI session) adds the escalation step and drafted documents after each redraw.
    document.dispatchEvent(new CustomEvent("plannerdraw"));
    const status = document.getElementById("pl-status");
    const filings = D.proposals.filter((p) => p.ask_id === S.ask).length;
    if (status) status.textContent = `Plan for ${c.name}, ${askOf(S.ask).label}: ${plural(filings, "filing")} of this ask in this dataset.`;
  }
  // The planner opens with its choices only (owner, 2026-12-10): the investor you represent (optional), the company,
  // and the effect of AI, which brings up its asks: those already filed, and new ones with no proposal on record.
  // The plan, the save card and the post form appear once there is a company and an ask.
  const filedAsks = () => { const also = (window.NEW_ASKS && window.NEW_ASKS.linked[S.area]) || []; return D.asks.filter((a) => a.category === S.area || also.includes(a.id)); };
  const areaAsks = () => filedAsks().concat(newAsks().filter((a) => a.category === S.area));
  function drawChoices() {
    if (S.ask && !areaAsks().some((a) => a.id === S.ask)) S.area = askOf(S.ask).category;
    const n = (a) => D.proposals.filter((p) => p.ask_id === a.id).length, filed = filedAsks(), fresh = newAsks().filter((a) => a.category === S.area);
    const group = (label, list, text) => (list.length ? `<optgroup label="${esc(label)}">${list.map((a) => `<option value="${esc(a.id)}">${esc(text(a))}</option>`).join("")}</optgroup>` : "");
    document.getElementById("pl-area").value = S.area || "";
    document.getElementById("pl-ask").innerHTML = `<option value="">Choose an ask</option>${group("Filed before", filed, (a) => `${a.label} · ${plural(n(a), "proposal")} filed`)}${group("New: no proposal on record yet", fresh, (a) => a.label)}`;
    document.getElementById("pl-ask-l").hidden = !S.area;
    document.getElementById("pl-after").hidden = !(S.co && S.ask);
  }
  let postForm = null; // the post form at the bottom of the plan (engage.js)
  let coSearch = null; // the type-to-search box over #pl-co (app.js companySearch)
  function sync(focus, write = true) {
    const cm = document.getElementById("pl-copy-msg");
    if (cm) cm.textContent = ""; // a copied link belongs to the previous plan
    drawChoices();
    ["pl-co", "pl-ask", "pl-mine"].forEach((id) => { const el = document.getElementById(id); if (el) el.value = { "pl-co": S.co, "pl-ask": S.ask, "pl-mine": S.mine }[id] || ""; });
    if (coSearch) coSearch.show();
    const mq = document.getElementById("pl-mine-q");
    if (mq && document.activeElement !== mq) mq.value = S.mine === PRIVATE ? "Private investor" : S.mine && idx.nodes.has(S.mine) ? idx.nodes.get(S.mine).label : "";
    visit.set(PLAN, { co: S.co, ask: S.ask, mine: S.mine, area: S.area });
    if (write) window.WORK.setPlan(S);
    const kept = document.getElementById("pl-kept");
    if (kept) kept.hidden = !(S.co || S.ask || S.area || S.mine);
    if (write) try {
      const q = new URLSearchParams(location.search);
      q.delete("plan");
      const rest = q.toString();
      const code = planCode();
      history.replaceState(null, "", `${location.pathname}${rest || code ? "?" : ""}${rest}${rest && code ? "&" : ""}${code ? `plan=${code}` : ""}${location.hash}`);
    } catch (e) { /* address bar unchanged */ }
    draw(write);
    if (postForm) postForm.follow();
    if (focus) { const h = document.getElementById("pl-h-rec") || document.getElementById("pl-h-focus"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); window.MOTION.glide(h, { block: "nearest" }); } }
  }

  // Read-only access for planner-docs.js: the current plan and the data it draws from.
  window.PLANNER = {
    get: () => (S && D ? { S, D, idx, coById, askOf, tick, deadlineOpen, today, orgsFor: (c) => organizationsData(c), matesFor: (c) => matesData(c) } : null),
  };
  // Organizations with a public record on this ask or at this company, as data (filers critical of ESG left out),
  // for the coalition draft.
  // Who might join (owner, 2026-12-10: "helps you find filers or investors who might also be interested"): everyone whose
  // public record shows work on this ask, on a closely related ask, or at this company. Filers critical of ESG are left
  // out. Order: this ask first, then fund votes for it, then this company, then related asks. A record, not an endorsement.
  function matesData(c) {
    const t = tick(c), A = askOf(S.ask), byEffect = new Set((A.effects || []).flatMap((e) => e.ask_ids || []));
    const near = new Set(D.asks.filter((a) => a.id !== S.ask && (a.category === A.category || byEffect.has(a.id))).map((a) => a.id));
    if (!near.size && S.ask !== "ask-ai-oversight-reporting") near.add("ask-ai-oversight-reporting"); // AI safety: the closest ask anyone has filed
    const out = new Map(), nameOf = (tk) => (D.companies.find((x) => x.ticker === tk) || {}).name || tk;
    const get = (org) => {
      const n = idx.nodes.get(org);
      if (!n || org === S.mine || /anti-ESG/i.test(n.org_type || "")) return null;
      if (!out.has(org)) out.set(org, { id: org, name: n.label, type: n.org_type || n.type, group: n.type === "coalition" || /nonprofit/i.test(n.org_type || ""), why: new Map(), rank: 0, people: (idx.people.get(org) || []).slice(0, 2), holds: null });
      return out.get(org);
    };
    idx.acts.forEach((a) => {
      const role = LEAD.has(a.type) ? "Lead-filed" : CO.has(a.type) ? "Co-filed" : BACK.has(a.type) ? "Backed" : "";
      const same = a.prop.ask_id === S.ask, here = a.prop.company === t && !!t, rel = near.has(a.prop.ask_id);
      if (!role || !(same || here || rel)) return;
      const o = get(a.org);
      if (!o) return;
      const w = same ? 8 : here ? 4 : 1, k = a.prop.id;
      if (!o.why.has(k) || o.why.get(k).role === "Backed") o.why.set(k, { role, w, url: a.url, text: `${role} "${askOf(a.prop.ask_id).label}" at ${nameOf(a.prop.company)}, ${a.prop.year}` });
    });
    familyVotes(S.ask).forEach((f, fam) => {
      const o = f.for && FAMILY_ORG[fam] ? get(FAMILY_ORG[fam]) : null;
      if (o) o.why.set("votes", { role: "Voted", w: 6, url: f.items[0] && f.items[0].url, text: `Its funds voted for this ask at ${f.for} of ${plural(f.n, "company meeting")}` });
    });
    idx.holdsAt.filter((h) => h.co === t).forEach((h) => { if (out.has(h.org) && !out.get(h.org).holds) out.get(h.org).holds = { url: h.url }; });
    const list = [...out.values()];
    list.forEach((o) => { o.items = [...o.why.values()].sort((a, b) => b.w - a.w); o.rank = o.items[0].w * 10 + Math.min(o.items.length, 9) + (o.holds ? 5 : 0); });
    return { near: [...near].map((id) => askOf(id).label), list: list.sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name)) };
  }
  function organizationsData(c) {
    const t = tick(c);
    const out = new Map();
    idx.acts.forEach((a) => {
      if (a.org === S.mine || !(LEAD.has(a.type) || CO.has(a.type) || BACK.has(a.type))) return;
      if (a.prop.ask_id !== S.ask && a.prop.company !== t) return;
      const n = idx.nodes.get(a.org);
      if (!n) return;
      if (!out.has(a.org)) out.set(a.org, { id: a.org, name: n.label, type: n.org_type || n.type, items: [], people: (idx.people.get(a.org) || []).slice(0, 2) });
      out.get(a.org).items.push({ text: `${LEAD.has(a.type) ? "lead-filed" : CO.has(a.type) ? "co-filed" : "backed"} ${a.prop.company} ${a.prop.year}`, url: a.url, anti: /anti-ESG/i.test(n.org_type || "") });
    });
    return [...out.values()].filter((o) => !o.items.some((i) => i.anti)).sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
  }

  // Build the planner only when its view is first shown, so the rest of the site loads without waiting for it.
  // Data and indexes, set once for the planner and the tracker.
  function init(data) {
    if (D) return;
    D = { graph: data.graph && data.graph.nodes ? data.graph : { nodes: [], edges: [] }, proposals: (data.proposals && data.proposals.proposals) || [],
      companies: data.companies || [], asks: (data.asks && data.asks.asks) || [], people: (data.people && data.people.people) || [],
      fundVotes: data.fund_votes, holdings: data.holdings, coverage: data.coverage, causality: data.causality, valueChain: data.value_chain, opinion: data.public_opinion, pathways: data.pathways };
    idx = index();
  }
  // Proposals and results › All AI proposals › Each ask by company: the plain grid; a square opens that company and ask in Plan an engagement.
  function buildTracker(el, data) {
    init(data);
    el.innerHTML = grid(false);
    // One square in the tab order; arrow keys, Home and End move between squares (as in the planner's grid).
    const cells = [...el.querySelectorAll("button.pl-mx")];
    if (cells[0]) cells[0].tabIndex = 0;
    el.addEventListener("keydown", (e) => {
      const b = e.target.closest && e.target.closest("button.pl-mx");
      if (!b) return;
      const r = +b.dataset.r, ci = +b.dataset.c, row = cells.filter((x) => +x.dataset.r === r);
      const to = { ArrowRight: [r, ci + 1], ArrowLeft: [r, ci - 1], ArrowDown: [r + 1, ci], ArrowUp: [r - 1, ci], Home: [r, 0], End: [r, row.length - 1] }[e.key];
      const n = to && cells.find((x) => +x.dataset.r === to[0] && +x.dataset.c === to[1]);
      if (!n) return;
      e.preventDefault();
      cells.forEach((x) => { x.tabIndex = -1; });
      n.tabIndex = 0;
      n.focus();
    });
    cells.forEach((b) => b.addEventListener("click", () => {
      if (S) { S.co = b.dataset.co; S.ask = b.dataset.ask; sync(false); }
      else try { const q = new URLSearchParams(location.search); q.set("plan", `${b.dataset.co}~${b.dataset.ask}`); history.replaceState(null, "", `${location.pathname}?${q.toString()}${location.hash}`); } catch (e) { /* default plan */ }
      if (window.showTab) window.showTab("planner", true);
    }));
  }
  window.renderPlanner = (data) => {
    window.buildTrackerInto = (t) => buildTracker(t, data);
    const el = document.getElementById("tab-planner");
    if (!el) return;
    if (el.hidden) {
      const mo = new MutationObserver(() => { if (!el.hidden) { mo.disconnect(); ready(el, data); } });
      mo.observe(el, { attributes: true, attributeFilter: ["hidden"] });
      return;
    }
    ready(el, data);
  };
  // The asks with no precedent come from two small files, read before the form is drawn.
  const ready = (el, data) => (window.NEW_ASKS ? window.NEW_ASKS.load() : Promise.resolve()).then(() => build(el, data));
  function build(el, data) {
    init(data);
    const soon = D.proposals.filter((p) => p.status === "upcoming" && p.meeting_date && p.meeting_date >= today()).sort((a, b) => a.meeting_date.localeCompare(b.meeting_date))[0];
    const askCount = new Map(); D.proposals.forEach((p) => p.ask_id && askCount.set(p.ask_id, (askCount.get(p.ask_id) || 0) + 1));
    const topAsk = [...askCount.entries()].sort((a, b) => b[1] - a[1])[0];
    const fromUrl = (new URLSearchParams(location.search).get("plan") || "").split("~").map((s) => { try { return decodeURIComponent(s); } catch (e) { return ""; } });
    const soonCo = soon ? coById(soon.company) : null;
    // Blank the first time; after that it opens where you left off, even in a new tab or on another day (owner,
    // 2026-12-10: "when you come back your work is saved"). A shared link (?plan=) wins; "Start a new plan" clears it.
    try { localStorage.removeItem(PLAN); } catch (e) { /* an older version kept the plan across visits */ }
    const now = visit.get(PLAN, {});
    const kept = now.co || now.ask || now.area || now.mine ? now : window.WORK.get().plan || {};
    const ret = window.ENGAGE_RETURN; // back from an emailed sign-in link: the plan being posted
    const linked = fromUrl.some(Boolean);
    S = { co: linked ? fromUrl[0] : kept.co || "", ask: linked ? fromUrl[1] : kept.ask || "", mine: linked ? fromUrl[2] || "" : kept.mine || "", area: linked && fromUrl[0] !== kept.co ? "" : kept.area || "", memory: [], showAll: false };
    S.mine = S.mine || visit.get(MINE, "");
    if (S.co && !tick(coById(S.co))) S.co = linked ? (soonCo && (soonCo.id || soonCo.ticker)) || (usCos()[0] || {}).id : "";
    if (S.ask && !askOf(S.ask).id) S.ask = linked ? (soon && soon.ask_id) || (topAsk && topAsk[0]) : "";
    // A link with only a company leaves the ask blank; a refresh partway keeps the effect already chosen.
    if (S.mine && S.mine !== PRIVATE && !idx.orgs.some((o) => o.id === S.mine)) S.mine = "";
    if (S.co) S.co = (coById(S.co) || {}).id || S.co; // a ticker in a shared link selects the company by its id
    const cos = D.companies.filter((c) => tick(c)).sort((a, b) => a.name.localeCompare(b.name));
    const orgs = idx.orgs.slice().sort((a, b) => a.label.localeCompare(b.label));
    el.innerHTML = `
      <h2>Plan an engagement</h2>
      <p class="intro">The plan shows what the record says about your ask, who already works on it and what supports it. An ask with no precedent works too.</p>
      <div class="net-controls pl-controls">
        <label>1. Investor you represent (optional) <input id="pl-mine-q" type="search" list="pl-mine-list" placeholder="Type to search, or leave blank" autocomplete="off" aria-describedby="pl-mine-note"><datalist id="pl-mine-list"><option value="Private investor" label="Investing for yourself"></option>${orgs.map((o) => `<option value="${esc(o.label)}"></option>`).join("")}</datalist><span class="ticker co-search-note" id="pl-mine-note" role="status"></span></label>
        <select id="pl-mine" hidden aria-hidden="true" tabindex="-1"><option value="">Not set</option><option value="${PRIVATE}">Private investor</option>${orgs.map((o) => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join("")}</select>
        <label>2. Company <select id="pl-co"><option value="">Choose a company</option>${cos.map((c) => `<option value="${esc(c.id || c.ticker)}">${esc(c.name)} (${esc(c.ticker)})</option>`).join("")}</select></label>
        <label>3. Effect of AI to act on <select id="pl-area"><option value="">Choose an effect</option>${(window.EFFECT_AREAS || []).map(([id, l]) => `<option value="${esc(id)}">${esc(l)}</option>`).join("")}</select></label>
        <label id="pl-ask-l" hidden>The ask <span class="pl-hint">(what you want the company to do)</span> <select id="pl-ask"></select></label>
      </div>
      <p id="pl-kept" class="ticker" hidden>Your work is saved in this browser as you go. <button type="button" class="linklike" id="pl-fresh">Start a new plan</button></p>
      <p id="pl-status" class="visually-hidden" role="status"></p>
      <div id="pl-out"></div>
      <div id="pl-docs"></div>
      ${SHORTLIST_ON ? `<aside id="pl-shortlist" class="pl-card" aria-labelledby="pl-h-list"></aside>` : ""}
      ${window.BOARD_ON ? `      <section class="pl-card" aria-labelledby="pl-h-board">
        <h3 id="pl-h-board">Put this plan on the Prediction board</h3>
        <p>Suggest this company and ask as a question for everyone to forecast, such as whether a proposal would reach a level of support. The company and ask are filled in; the site's maintainer checks the source before it goes on the board.</p>
        <details class="bd-suggest" id="pl-board-box"><summary class="bd-btn">Suggest this proposal for the board</summary>
          <div class="bd-acct" id="pl-acct"></div>
          <div id="pl-board-form"></div>
          <p class="note">Or <a id="pl-board" href="#predict" rel="noopener" target="_blank">use the GitHub form<span class="visually-hidden"> (opens in a new tab)</span></a>.</p>
        </details>
        <a href="#predict" class="pl-board-see">See the Prediction board</a>
      </section>` : ""}
      <!-- At the end, once the plan and its draft are done (owner, 2026-12-09); hidden until there is a plan. -->
      <div id="pl-after" hidden>
      <section class="pl-card" aria-labelledby="pl-h-share">
        <h3 id="pl-h-share">Save or share this plan</h3>
        <div class="pl-share-row">
          <p class="ticker pl-copy-note" id="pl-copy-note">Copies a web address for this page with your company, ask and organization already chosen. Paste it into an email to a colleague, or save it as a bookmark, to come back to this same plan. It is a link, not a file, and nothing is saved on a server. Your edits to the draft are not in the link: save the draft as a PDF or copy its text.</p>
          <div><button type="button" class="chip" id="pl-copy" aria-describedby="pl-copy-note">Copy the link to this plan</button> <span id="pl-copy-msg" class="ticker"></span></div>
        </div>
        <div class="pl-share-row">
          <p class="ticker pl-copy-note">Or keep it in this browser's list of your plans, to post from Map your engagement later or test in Scenario modelling. Nothing is sent anywhere.</p>
          <div><button type="button" class="chip" id="pl-save">Save to your plans</button> <span id="pl-save-msg" class="ticker" role="status"></span></div>
        </div>
      </section>
      <section class="pl-card" aria-labelledby="pl-h-post"><h3 id="pl-h-post">Post this engagement to the map</h3><div id="pl-post"></div></section>
      <p class="next-section"><a id="pl-next" href="#mapeng">Next: the engagement map →</a></p>
      </div>`;
    document.getElementById("pl-co").addEventListener("change", (e) => { S.co = e.target.value; sync(); });
    coSearch = window.companySearch(document.getElementById("pl-co"), "pl-co-q");
    // Suggest this plan for the Prediction board, posted from the page once signed in.
    const box = document.getElementById("pl-board-box");
    if (box) {
      box.addEventListener("toggle", () => { if (box.open && window.BOARD_LIVE) window.BOARD_LIVE.mountAccount(document.getElementById("pl-acct")); });
      box.addEventListener("submit", async (e) => {
        const f = e.target.closest(".bd-suggestform");
        if (!f) return;
        e.preventDefault();
        const msg = f.querySelector(".bd-post-msg");
        const live = window.BOARD_LIVE;
        if (!live) { msg.textContent = "Posting from the site isn't available right now; use the GitHub form."; return; }
        await live.init();
        const st = live.state();
        if (!st.signedIn || !st.name) { msg.textContent = !st.signedIn ? "Sign in first with the box above." : "Choose your display name first, in the box above."; return; }
        const fd = new FormData(f);
        try {
          await live.suggest({ company: fd.get("company"), ask: fd.get("ask"), standing: fd.get("standing"), question: fd.get("question"),
            source_url: fd.get("source_url") || null, stake: fd.get("stake") === "on" });
          f.elements.question.value = ""; f.elements.source_url.value = "";
          // The posted plan joins Your plans in Scenario modelling, marked as posted to the board.
          if (window.SAVED_PLANS && S.co && S.ask) window.SAVED_PLANS.add({ co: S.co, ask: S.ask, mine: S.mine, posted: new Date().toISOString().slice(0, 10) });
          msg.textContent = "Thank you: your suggestion is in. The site's maintainer checks its source before adding it to the Prediction board.";
        } catch (err) { msg.textContent = err.message; }
      });
    }
    document.getElementById("pl-area").addEventListener("change", (e) => {
      S.area = e.target.value;
      const asks = areaAsks();
      S.ask = asks.length === 1 ? asks[0].id : "";
      sync();
    });
    document.getElementById("pl-ask").addEventListener("change", (e) => { S.ask = e.target.value; sync(); });
    // Search by name (owner, 2026-11-27: "make it so you can search for your org"): a typed name that matches an
    // organization sets it; clearing the box clears it.
    const mq = document.getElementById("pl-mine-q");
    const pick = () => {
      const v = mq.value.trim().toLowerCase();
      const o = v ? idx.orgs.find((x) => x.label.toLowerCase() === v) : null, priv = v === "private investor";
      document.getElementById("pl-mine-note").textContent = v && !o && !priv ? "Not in this site's records. Leave it blank; you can type any name on the post form." : "";
      if (v && !o && !priv) return;
      const id = priv ? PRIVATE : o ? o.id : "";
      if (id === S.mine) return;
      S.mine = id; visit.set(MINE, S.mine); sync();
    };
    mq.addEventListener("change", pick);
    mq.addEventListener("input", () => { if (!mq.value.trim() || mq.value.trim().toLowerCase() === "private investor" || idx.orgs.some((x) => x.label.toLowerCase() === mq.value.trim().toLowerCase())) pick(); else document.getElementById("pl-mine-note").textContent = ""; });
    document.getElementById("pl-copy").addEventListener("click", async () => {
      const url = location.origin + planUrl();
      const st = document.getElementById("pl-status");
      const msg = document.getElementById("pl-copy-msg");
      try { await navigator.clipboard.writeText(url); st.textContent = msg.textContent = "Link copied. Paste it into an email or a bookmark."; } catch (e) { st.textContent = msg.textContent = `Copy this link: ${url}`; }
    });
    // Save the plan to this browser's list (plans.js); "Test this plan" saves it too and opens it in Scenario modelling.
    const save = () => { if (window.SAVED_PLANS && S.co && S.ask) window.SAVED_PLANS.add({ co: S.co, ask: S.ask, mine: S.mine }); };
    document.getElementById("pl-save").addEventListener("click", () => {
      if (!S.co || !S.ask) { document.getElementById("pl-save-msg").textContent = "Choose a company and an ask first."; return; }
      save(); draw();
      document.getElementById("pl-save-msg").textContent = "Saved. It is listed in Map your engagement and Scenario modelling.";
    });
    // Start a new plan: the one on screen goes to your plans (with its edits), and the page opens blank.
    document.getElementById("pl-fresh").addEventListener("click", () => {
      save();
      window.WORK.setPlan({});
      try { sessionStorage.removeItem(PLAN); sessionStorage.removeItem(MINE); } catch (e) { /* storage blocked */ }
      history.replaceState(null, "", `${location.pathname}#planner`);
      location.reload();
    });
    document.getElementById("pl-next").addEventListener("click", () => {
      save();
      try { if (S.co && S.ask) sessionStorage.setItem("sim-open", JSON.stringify(window.SAVED_PLANS.code(S))); } catch (e) { /* opens the list */ }
    });
    if (window.ENGAGE) postForm = window.ENGAGE.postForm(document.getElementById("pl-post"), "egp", () => ({ co: S.co, ask: S.ask, mine: S.mine }));
    sync(false, false);
    if (ret && S.co && S.ask) document.getElementById("pl-h-post").scrollIntoView({ block: "start" });
  }
})();
