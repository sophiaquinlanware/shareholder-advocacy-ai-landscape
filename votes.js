// Fund votes: how fund families voted on each AI shareholder proposal, side by side.
// Reads data/fund_votes.json (built by scripts/npx_votes.py from SEC Form N-PX, then
// scripts/publish_fund_votes.py) and data/proposals.json.
// Plan and reviews: docs/plans/2026-11-25-fund-votes.md, docs/reviews/2026-11-25 fund votes *.
//
// Wording rules (PRODUCT.md "Never claim"): votes are neutral labels, never coloured as
// right or wrong; no per-proposal tallies (the FOR rate and the same-way grid below are the owner's call, 2026-11-27
// and 2026-12-15: who votes alongside whom is what a filer building a coalition needs to see; both describe past
// votes only, never a prediction or a suggestion); a missing vote says why only when
// the data says why ("Not checked" when no readable filing covers that meeting); rows a
// person has not checked are marked with a dagger and a footnote.

(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LABEL = { FOR: "For", AGAINST: "Against", ABSTAIN: "Abstain", WITHHOLD: "Withhold", NONE: "Did not vote", SPLIT_WITHIN_FUND: "split within a fund" };
  const NAMES = { AAPL: "Apple", AMZN: "Amazon", AXON: "Axon Enterprise", CMCSA: "Comcast", CRM: "Salesforce", CSCO: "Cisco Systems", DIS: "Walt Disney", DLR: "Digital Realty Trust", GOOGL: "Alphabet", IBM: "IBM", META: "Meta", MSFT: "Microsoft", NFLX: "Netflix", NVDA: "Nvidia", PLTR: "Palantir Technologies", SO: "Southern Company", TSLA: "Tesla", VRSK: "Verisk Analytics" };
  const NEW_TAB = ", opens in a new tab";
  let V = null;

  // N-PX periods end June 30: a meeting in July 2024 to June 2025 is in the "2025-06-30" filing.
  function periodFor(date) {
    const y = Number(date.slice(0, 4));
    return `${Number(date.slice(5, 7)) >= 7 ? y + 1 : y}-06-30`;
  }
  // "full", "partial" (only some of the family's trusts readable that year) or "" (none).
  function coverageOf(family, p) {
    const per = V.coverage[family] || {};
    return per[periodFor(p.meeting_date)] || "";
  }

  function voteText(row) {
    if (row.vote === "NEEDS_CHECK") return "Needs checking";
    if (row.vote !== "SPLIT") return LABEL[row.vote] || row.vote;
    const parts = Object.entries(row.counts).map(([k, n]) => `${n} ${(LABEL[k] || k).toLowerCase()}`);
    return `Split: ${parts.join(", ")}`;
  }

  // Shared with the Individual investor feed (lenses.js), so the two views word and join votes the same way.
  // index(data) builds the lookups once; row(ix, family, proposalId) returns the summary row or null.
  // Any other fund: a nonprofit's free database of every US fund's N-PX votes (owner, 2026-12-11). Linked, never copied.
  const out = (url, text) => `<a href="${url}" target="_blank" rel="noopener" aria-label="${text}${NEW_TAB}">${text}</a>`;
  const CAS_DATA = out("https://proxydata.org/table", "Center for Active Stewardship’s database");
  const CAS_AI = out("https://scorecards.proxydata.org/artificial-intelligence-67b2fe0f/results?level=institution", "AI scorecard");

  window.FundVotes = {
    LABEL,
    otherFunds: `Any other US fund: look it up in the ${CAS_DATA} (free, needs a sign-in).`,
    voteText,
    periodFor,
    index(data) {
      if (!data || !data.summary) return null;
      const checked = new Set(data.proposals_checked || []);
      const held = new Set(data.held_back_proposals || []);
      const trusts = new Map();
      // Trust and fund names from the families list (ticker entries without their "ticker:" prefix) and filings.
      if (data.families && !Array.isArray(data.families)) Object.entries(data.families).forEach(([fam, list]) => {
        if (!trusts.has(fam)) trusts.set(fam, new Set());
        // A "cik:" entry is only an SEC filer number; its trust name comes from the filings below.
        (list || []).filter((t) => !String(t).startsWith("cik:")).forEach((t) => trusts.get(fam).add(String(t).replace(/^ticker:/, "")));
      });
      (data.filings || []).forEach((f) => {
        if (!trusts.has(f.family)) trusts.set(f.family, new Set());
        trusts.get(f.family).add(f.trust);
      });
      return {
        families: [...new Set(data.summary.map((r) => r.family))].sort((a, b) => a.localeCompare(b)),
        allFamilies: Array.isArray(data.families) ? data.families : Object.keys(data.families || {}),
        trusts,
        notShown: data.not_shown || [],
        coverage: data.coverage || {},
        byKey: new Map(data.summary.map((r) => [`${r.family}|${r.proposal_id}`, r])),
        usable: (id) => checked.has(id) && !held.has(id),
        reviewed: data.reviewed || [],
      };
    },
    coverage(ix, family, meetingDate) {
      return meetingDate ? (ix.coverage[family] || {})[periodFor(meetingDate)] || "" : "";
    },
  };

  function cell(f, p) {
    const r = V.byKey.get(`${f}|${p.id}`);
    const cov = coverageOf(f, p);
    if (!r) {
      const text = cov === "full" ? "No vote found" : cov === "partial" ? "Partly checked" : "Not checked";
      return `<td><span class="ticker">${text}</span></td>`;
    }
    const text = voteText(r);
    const mark = (r.reviewed || r.vote === "NEEDS_CHECK" ? "" : " †") + (cov === "partial" ? " ‡" : "");
    const status = (r.reviewed ? "" : ", matched automatically, not yet reviewed") + (cov === "partial" ? ", from part of this family's filings for that year" : "");
    const more = r.sources.slice(1).map((u, i) => ` <a class="src" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(`${f}, ${p.title}: filing ${i + 2}${NEW_TAB}`)}">[${i + 2}]</a>`).join("");
    const label = `${f}, ${p.title}: ${text}${status}, N-PX filing${NEW_TAB}`;
    return `<td><a class="pill pending" href="${esc(r.sources[0])}" target="_blank" rel="noopener" aria-label="${esc(label)}">${esc(text)}${mark}</a>${more}</td>`;
  }

  function draw() {
    const fams = V.families.filter((f) => !V.family || f === V.family);
    const rows = V.proposals.filter((p) => (!V.company || p.company === V.company) && (!V.topic || p.topic === V.topic));
    const head = fams.map((f) => `<th scope="col">${esc(f)}</th>`).join("");
    const body = rows.map((p) => {
      const support = p.support_pct != null ? `${p.support_pct}% support` : "";
      const name = `${NAMES[p.company] || p.company} ${p.year}: ${p.title}`;
      const proxy = p.proxy_url ? ` <a class="src" href="${esc(p.proxy_url)}" target="_blank" rel="noopener" aria-label="${esc(`Proxy statement for ${name}${NEW_TAB}`)}">[proxy]</a>` : "";
      return `<tr><th scope="row" class="sticky-col">${esc(name)}<div class="ticker">${esc(support)}${proxy}</div></th>${fams.map((f) => cell(f, p)).join("")}</tr>`;
    }).join("");
    document.getElementById("fv-table").innerHTML = `
      <table>
        <caption class="fv-caption">Votes by fund family on ${rows.length} AI-related shareholder ${rows.length === 1 ? "proposal" : "proposals"}, from SEC Form N-PX filings</caption>
        <thead><tr><th scope="col" class="sticky-col">Proposal</th>${head}</tr></thead>
        <tbody>${body || `<tr><td colspan="${fams.length + 1}">No proposals match these filters.</td></tr>`}</tbody>
      </table>`;
  }

  // Pass-through voting (data/pass_through_voting.json): whether each fund family lets fund holders choose their
  // own votes. "offered: null" means no program was found on the pages checked, never "no program".
  function ptvTable(ptv) {
    const fam = (ptv && ptv.families) || [];
    if (!fam.length) return "";
    const say = (f) => (f.offered === true ? "Yes" : f.offered === false ? "No" : "No program found on the pages checked");
    return `<h3 class="sub-h">Pass-through voting: can fund holders choose their own votes?</h3>
      <p class="count-line">${esc(ptv.about || "Whether each fund family offers holders of its funds a say in proxy votes.")}</p>
      <div class="table-wrap"><table><thead><tr><th scope="col">Fund family</th><th scope="col">Offered</th><th scope="col">Detail</th></tr></thead><tbody>
      ${fam.map((f) => `<tr><td>${esc(f.family)}</td><td>${esc(say(f))}</td><td>${esc(f.note || "")} ${f.source_url ? `<a class="src" href="${esc(f.source_url)}" target="_blank" rel="noopener">[source]</a>` : `<span class="unverified">source pending</span>`}</td></tr>`).join("")}
      </tbody></table></div>`;
  }
  window.renderVotes = function (data, proposals, ptv) {
    const el = document.getElementById("tab-votes");
    if (!el) return;
    if (!data || !data.summary || !data.summary.length) {
      el.innerHTML = `<div class="coming"><h2>Fund family votes on AI proposals</h2><p>Being checked now.</p></div>`;
      return;
    }
    const checked = new Set(data.proposals_checked || []);
    // Structured N-PX filings start with meetings from July 1, 2023; earlier meetings cannot be checked.
    const firstDay = data.first_meeting_covered || "0000-01-01";
    const lastDay = data.last_meeting_covered || "9999-12-31";
    // Proposals raised from the meeting floor are not in proxy materials, so funds do not report them on N-PX.
    const isFloor = (p) => /floor/i.test(p.id) || /presented at the meeting/i.test(p.title);
    const inWindow = (p) => p.meeting_date && p.meeting_date >= firstDay && p.meeting_date <= lastDay;
    const props = ((proposals && proposals.proposals) || [])
      .filter((p) => checked.has(p.id) && (p.status || "").toLowerCase() === "voted" && inWindow(p) && !isFloor(p))
      .sort((a, b) => (a.company + a.year).localeCompare(b.company + b.year));
    const families = [...new Set(data.summary.map((r) => r.family))].sort((a, b) => a.localeCompare(b));
    V = {
      families, proposals: props, coverage: data.coverage || {},
      byKey: new Map(data.summary.map((r) => [`${r.family}|${r.proposal_id}`, r])),
      company: window.innerWidth < 600 ? (props[0] || {}).company || "" : "", topic: "", family: "",
    };
    const companies = [...new Set(props.map((p) => p.company))].sort((a, b) => (NAMES[a] || a).localeCompare(NAMES[b] || b));
    const topics = [...new Set(props.map((p) => p.topic).filter(Boolean))].sort();
    const longDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    const reviewedBy = (data.reviewed || []).map((r) => `${r.family}, ${r.proposal_ids.length} proposals (${longDate(r.date)})`).join("; ");
    const opt = (v, t, sel) => `<option value="${esc(v)}"${sel ? " selected" : ""}>${esc(t)}</option>`;
    // Lead with each family's FOR rate (module audit, 2026-11-27: "who votes for" is what a filer or coalition
    // needs). Rate = proposals where all of the family's reported fund votes were FOR ÷ proposals where a vote was
    // found (FOR, AGAINST, ABSTAIN or SPLIT); held-back and unchecked proposals are left out.
    const shownIds = new Set(props.map((p) => p.id));
    const rate = families.map((f) => {
      const rows = data.summary.filter((r) => r.family === f && shownIds.has(r.proposal_id) && ["FOR", "AGAINST", "ABSTAIN", "SPLIT"].includes(r.vote));
      const n = rows.length, k = (v) => rows.filter((r) => r.vote === v).length;
      return { f, n, for: k("FOR"), against: k("AGAINST"), split: k("SPLIT"), abstain: k("ABSTAIN") };
    }).filter((x) => x.n).sort((a, b) => b.for / b.n - a.for / a.n || b.n - a.n);
    const pct = (x) => Math.round((x.for / x.n) * 100);
    const rateHtml = `<figure class="card chart-card fig fv-rate">
      ${window.figHead ? window.figHead("FOR rate on AI shareholder proposals, by fund family", `Share of AI proposals at the companies tracked on which every fund in the family that voted voted FOR. Denominator: proposals with a vote found (FOR, AGAINST, ABSTAIN or split). A split means the family's funds voted in more than one way, as index families often do; a split counts toward the denominator but not as FOR. Meetings ${longDate(data.first_meeting_covered)} to ${longDate(data.last_meeting_covered)}.`) : ""}
      <ol class="fv-bars">${rate.map((x) => `<li><span class="fv-name">${esc(x.f)}</span><span class="fv-track"><span class="fv-fill" style="width:${pct(x)}%"></span></span><span class="fv-n">${pct(x)}%</span><span class="ticker fv-detail">FOR ${x.for} of ${x.n}; against ${x.against}; split ${x.split}${x.abstain ? `; abstain ${x.abstain}` : ""}</span></li>`).join("")}</ol>
      ${window.figSource ? window.figSource("SEC Form N-PX filings, matched to each proposal; details and filing links in the table below.") : ""}
    </figure>`;
    // How often each pair of families voted the same way (user feedback, 2026-12-15: "who voted with who ... is
    // important to creating coalitions"). Counted over proposals where both cast one clear vote (FOR, AGAINST or
    // ABSTAIN); splits, held-back and unchecked proposals are left out. Families in FOR-rate order, so ones that vote
    // alike sit together. A pair with fewer than 3 shared votes shows a dash.
    const clear = (f, id) => { const r = V.byKey.get(`${f}|${id}`); return r && ["FOR", "AGAINST", "ABSTAIN"].includes(r.vote) ? r.vote : ""; };
    const order = rate.map((x) => x.f);
    const pair = (a, b) => { let n = 0, same = 0; shownIds.forEach((id) => { const x = clear(a, id), y = clear(b, id); if (x && y) { n++; if (x === y) same++; } }); return { n, same }; };
    const band = (v) => Math.min(4, Math.floor(v * 5));
    const gridHtml = order.length < 2 ? "" : `<figure class="card chart-card fig fv-same">
      ${window.figHead ? window.figHead("How often two fund families voted the same way on AI proposals", "Each cell: of the AI proposals on which both families cast one clear vote (FOR, AGAINST or ABSTAIN), the share where they voted the same way. Darker is more often the same. Families are in the order of the FOR-rate chart above. A dash: fewer than 3 shared votes. Splits are left out. Past votes only: not a prediction and not a suggestion of how anyone should vote.") : ""}
      <div class="table-wrap" role="region" aria-label="Same-way voting by pair of fund families" tabindex="0"><table class="fv-same-t">
        <thead><tr><th scope="col"><span class="visually-hidden">Fund family</span></th>${order.map((f) => `<th scope="col"><span>${esc(f)}</span></th>`).join("")}</tr></thead>
        <tbody>${order.map((a) => `<tr><th scope="row">${esc(a)}</th>${order.map((b) => {
          if (a === b) return `<td class="fv-self" aria-label="${esc(a)} with itself"></td>`;
          const { n, same } = pair(a, b);
          if (n < 3) return `<td class="fv-few" title="${esc(a)} and ${esc(b)}: ${n} shared ${n === 1 ? "vote" : "votes"}">–</td>`;
          const v = same / n;
          return `<td class="fv-s${band(v)}" title="${esc(a)} and ${esc(b)}: the same way on ${same} of ${n}">${Math.round(v * 100)}%</td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div>
      ${window.figSource ? window.figSource("SEC Form N-PX filings, matched to each proposal; counted by this site. Each vote and its filing are in the table below.") : ""}
    </figure>`;
    el.innerHTML = `
      <h2>Fund family votes on AI proposals</h2>
      <p class="intro">Form N-PX votes by ${families.length} fund families on AI proposals at tracked companies, meetings ${esc(longDate(data.first_meeting_covered))} to ${esc(longDate(data.last_meeting_covered))}. Each vote links to its filing. No vote is rated; nothing here suggests how to vote. Not affiliated with any fund shown.</p>
      ${rateHtml}
      ${gridHtml}
      <p class="note fv-other"><strong>Looking for a fund not shown here?</strong> The ${CAS_DATA} holds every US mutual fund and ETF’s Form N-PX votes, on all topics, from July 2023 to June 2026 (free, needs a sign-in). Its ${CAS_AI} compares institutions on AI proposals from 2023 to 2025. The grades there are the Center’s own; this site rates no vote and is not affiliated with it.</p>
      <details class="fv-defs"><summary>How to read the vote table</summary>
      <ul class="steps">
        <li><strong>Split</strong> means the family reported more than one way of voting on that proposal. The numbers count fund records: different funds can vote differently, and a single fund can split its own shares, as pass-through voting programs do.</li>
        <li><strong>No vote found</strong> means no matching vote turned up in the filings checked. It does not say why.</li>
        <li><strong>Not checked</strong> means no readable filing from that family covers that meeting.</li>
        <li><strong>Partly checked</strong> means only some of that family's fund trusts had a readable filing for that year. <strong>‡</strong> marks a vote that comes from part of the family's filings for that year.</li>
        <li><strong>Needs checking</strong> means the filings list two ballot items that both read as this proposal, so votes cannot be matched to it with confidence. It is held back until a person checks the proxy and the filings.</li>
        <li><strong>†</strong> marks votes matched automatically and spot-checked, but not yet reviewed row by row.${reviewedBy ? ` Reviewed row by row so far: ${esc(reviewedBy)}.` : ""}</li>
        ${(data.not_shown || []).map((t) => `<li>${esc(t)}</li>`).join("")}
      </ul>
      </details>
      <div class="net-controls">
        <label class="sr-label">Company <select id="fv-company">${opt("", "All companies")}${companies.map((c) => opt(c, NAMES[c] || c, c === V.company)).join("")}</select></label>
        <label class="sr-label">Risks of AI area <select id="fv-topic">${opt("", "All areas")}${topics.map((t) => opt(t, t)).join("")}</select></label>
        <label class="sr-label">Fund family <select id="fv-family">${opt("", "All fund families")}${families.map((f) => opt(f, f)).join("")}</select></label>
      </div>
      <div id="fv-table" class="table-wrap" role="region" aria-label="How funds voted, table" tabindex="0"></div>
      <p class="note">Matching: same company and meeting, with the filing's wording and the proposal title agreeing closely; close calls are left out. Floor proposals are not reported on N-PX.</p>
      ${ptvTable(ptv)}`;
    el.querySelector("#fv-company").addEventListener("change", (e) => { V.company = e.target.value; draw(); });
    el.querySelector("#fv-topic").addEventListener("change", (e) => { V.topic = e.target.value; draw(); });
    el.querySelector("#fv-family").addEventListener("change", (e) => { V.family = e.target.value; draw(); });
    draw();
  };
})();
