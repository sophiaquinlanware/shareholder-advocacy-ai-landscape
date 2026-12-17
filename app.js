// Shareholder Advocacy AI Landscape: renders each tab from the JSON files in /data.
// Every fact on the page comes from a data file, and every data row carries its source link.
// Counts, ranges and company lists are computed from the data, so the page grows with it.
// Audience: shareholder-advocacy practitioners. Labels are plain; no definitions or explainers.

const DATA = {};
window.DATA = DATA; // read by engage.js (a top-level const is not a window property)
// The Prediction board is switched off (owner, 2026-12-10: forecasting on what you know privately risks looking like
// insider trading). Its code stays (board.js, board-live.js, its tab in index.html as a comment, tests/board.spec.js);
// set this to true and restore the tab to bring it back.
window.BOARD_ON = false;
// Public statements that may show what became of a proposal (scripts/status_evidence.py, Trillium 2026-12-09).
// Leads for a person to read, never a status: the label says so, and nothing here changes the Status column.
function evidenceFor(p) {
  const e = ((DATA.status_evidence || {}).proposals || {})[p.id];
  const hits = e ? e.evidence.filter((h) => h.signal !== "mention" || h.kind !== "news or press release" || h.reviewed) : [];
  if (!hits.length) return "";
  const SIG = { withdrawal: "mentions a withdrawal", commitment: "mentions a commitment", exclusion: "mentions an exclusion", vote: "mentions a vote", mention: "mentions the proposal" };
  return `<details class="evid"><summary>Public statements found: ${hits.length} <span class="unverified">found automatically, not yet reviewed</span></summary><ul>${hits.slice(0, 6).map((h) => `<li><span class="ticker">${esc(h.date || "date not given")} · ${esc(h.kind)} · ${esc(SIG[h.signal] || h.signal)}</span><br>${h.passage ? `“${esc(h.passage)}” ` : ""}<a class="src" href="${esc(h.url)}" target="_blank" rel="noopener">${esc(h.source)}</a></li>`).join("")}</ul></details>`;
}
const FILES = ["site", "companies", "upcoming", "people", "pathways", "changes", "tracking", "proposals", "causality", "graph", "scorecard", "fund_votes", "asks", "coverage", "value_chain", "value_chain_amounts", "value_chain_sizes", "value_chain_values", "value_chain_dependence", "value_chain_companies", "holdings", "pass_through_voting", "public_opinion", "status_evidence"];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// A small "source" link. If a fact has no source yet, say so plainly instead of hiding it.
function src(url, label = "source") {
  if (!url) return ` <span class="unverified">source pending</span>`;
  return ` <a class="src" href="${esc(url)}" target="_blank" rel="noopener">[${esc(label)}]</a>`;
}
function srcList(list) {
  return (list || []).map((s) => src(s.url, s.label)).join("");
}
// One date style site-wide (dates.js): "November 26, 2026". The second argument is kept for old calls.
function fmtDate(iso, _short = false) {
  return iso ? window.DATES.long(String(iso).slice(0, 10)) : "";
}
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
// Figure frame (owner, 2026-11-26: "have it so that this visual could be screenshotted and all relevant info is
// there"): every chart sits in a figure box with a title, a subtitle naming the measure, count and years, its key,
// and a source line naming the site.
const FIG_SITE = "© 2026 Sophia Ware, Shareholder advocacy towards responsible AI, sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape";
window.figHead = (title, sub) => `<div class="fig-head"><p class="fig-title">${esc(title)}</p>${sub ? `<p class="fig-sub">${esc(sub)}</p>` : ""}</div>`;
window.figSource = (source) => `<p class="fig-src">Source: ${esc(source)} ${esc(FIG_SITE)}.</p>`;
window.yearSpan = (isos) => {
  const ys = isos.filter(Boolean).map((d) => +String(d).slice(0, 4)).filter(Number.isFinite);
  if (!ys.length) return "";
  const a = Math.min(...ys), b = Math.max(...ys);
  return a === b ? String(a) : `${a}–${b}`;
};

const STATUS_LABEL = { open: "Still open", narrowing: "Narrowing", closed: "Closed", pending: "Being verified" };
// The overall rating per company (owner, 2026-12-10: "Route" made no sense): can shareholders act there?
const ACT_LABEL = { open: "Yes", narrowing: "With limits", closed: "Mostly blocked", pending: "Being verified" };
window.ACT_LABEL = ACT_LABEL;
// One pattern for every grid of facts (owner, 2026-12-10: "consistent capitalization and color and layout"): a label,
// a short answer in black, then the detail in smaller grey. Both arguments are HTML that is already escaped.
window.factText = (answer, detail) => `<span class="fact-a">${answer}</span>${detail ? `<span class="fact-d">${detail}</span>` : ""}`;
// Splits a sourced sentence into its short answer and the rest ("Plurality voting: a director wins …").
window.factSplit = (t) => {
  const m = /^(.{4,60}?)(?:: |\. )(.+)$/s.exec(String(t || ""));
  return m ? [m[1], m[2][0].toUpperCase() + m[2].slice(1)] : [String(t || "").replace(/\.$/, ""), ""];
};
const PROPOSAL_STATUS = { voted: "Voted", upcoming: "Upcoming", withdrawn: "Withdrawn", excluded: "Excluded" };
// A proposal still marked upcoming after its meeting date: the vote was held and the weekly refresh has not yet
// read the result (the company files it on Form 8-K within four business days). Shown as such, not as upcoming.
const voteHeld = (p) => p.status === "upcoming" && !!p.meeting_date && p.meeting_date < (window.RULES ? window.RULES.todayISO() : new Date().toISOString().slice(0, 10));
const statusLabel = (p) => (voteHeld(p) ? "Vote held, result not yet filed" : PROPOSAL_STATUS[p.status] || p.status);
window.voteHeld = voteHeld;
window.statusLabel = statusLabel;

// "topic" on proposals carries what the proposal asks about: the Risks of AI areas, as categories in
// data/asks.json (owner, 2026-11-30: the topic filter matches the Risks of AI sections). One spelling across files.
const normTopic = (t) => String(t || "");
// Category marks: colour token and shape. Shapes keep categories apart without relying on hue.
const TOPIC_STYLE = {
  "Corporate governance at AI developers and deployers": { cls: "tp-gov", shape: "triangle" },
  "Data centers and the physical footprint": { cls: "tp-dc", shape: "circle" },
  "User harms and misuse": { cls: "tp-se", shape: "square" },
  "High-risk deployment: military, surveillance and fossil fuels": { cls: "tp-other", shape: "diamond" },
  "Work and the economy": { cls: "tp-wk", shape: "cross" },
  "Information ecosystem and democracy": { cls: "tp-info", shape: "star" },
  "AI safety and alignment of frontier models": { cls: "tp-safe", shape: "wye" },
};
const topicStyle = (t) => TOPIC_STYLE[normTopic(t)] || { cls: "tp-other", shape: "diamond" };
const cssVar = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const topicColor = (t) => cssVar("--" + topicStyle(t).cls);

function companyName(ticker) {
  const c = (DATA.companies || []).find((x) => x.ticker === ticker);
  return c ? c.name : ticker;
}

// A table whose columns can be sorted by clicking their header button. Sort state lives in `state`.
// cols: [{ key, label, sortValue?(row), render(row), cls? }]
function sortableTable(cols, rows, state, rowAttrs = () => "") {
  const col = cols.find((c) => c.key === state.key);
  const sorted = col && col.sortValue
    ? [...rows].sort((a, b) => {
        const x = col.sortValue(a), y = col.sortValue(b);
        const r = x < y ? -1 : x > y ? 1 : 0;
        return state.dir === "asc" ? r : -r;
      })
    : rows;
  const head = cols.map((c) => {
    if (!c.sortValue) return `<th scope="col"${c.cls ? ` class="${c.cls}"` : ""}>${esc(c.label)}</th>`;
    const active = c.key === state.key;
    const sort = active ? (state.dir === "asc" ? "ascending" : "descending") : "none";
    // Owner, 2026-12-09 ("this arrow thing isn't clear what direction"): the sorted column says its order in words
    // (A to Z, high to low, earliest first); other columns carry no arrow, only a dotted underline that marks them
    // as clickable and a tooltip.
    const sample = rows.length ? c.sortValue(rows[0]) : 0;
    const kind = typeof sample === "number" ? "num" : /^\d{4}-\d{2}/.test(String(sample)) ? "date" : "text";
    const WORDS = { num: ["low to high", "high to low"], date: ["earliest first", "latest first"], text: ["A to Z", "Z to A"] };
    // A column may name its own order (pathways: "tie group, customer first"); the words after the comma are shown.
    const dirText = !active ? "" : c.say ? String(c.say[state.dir === "asc" ? 0 : 1]).split(", ").slice(1).join(", ") || c.say[state.dir === "asc" ? 0 : 1] : WORDS[kind][state.dir === "asc" ? 0 : 1];
    // aria-sort only on the column the table is sorted by (on every column it reads as noise).
    return `<th scope="col"${active ? ` aria-sort="${sort}"` : ""}${c.cls ? ` class="${c.cls}"` : ""}><button type="button" class="th-sort${active ? " on" : ""}" data-sort="${esc(c.key)}" title="${active ? `Sorted ${dirText}; select to reverse` : `Sort by ${esc(c.label)}`}">${esc(c.label)}${active ? ` <span class="th-dir" aria-hidden="true">${state.dir === "asc" ? "↑" : "↓"} ${dirText}</span>` : ""}</button></th>`;
  }).join("");
  const body = sorted.map((r) => `<tr ${rowAttrs(r)}>${cols.map((c) => `<td${c.cls ? ` class="${c.cls}"` : ""}>${c.render(r)}</td>`).join("")}</tr>`).join("");
  return `<table><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="${cols.length}">No matches.</td></tr>`}</tbody></table>`;
}
// Wire a table's sort buttons: clicking the active column flips direction; a new column starts descending.
function wireSort(box, state, redraw) {
  box.querySelectorAll(".th-sort").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.sort;
    state.dir = state.key === k && state.dir === "desc" ? "asc" : "desc";
    state.key = k;
    redraw();
    const again = box.querySelector(`.th-sort[data-sort="${k}"]`);
    if (again) again.focus({ preventScroll: true });
  }));
}

// ---------- Upcoming votes ----------
// One look, four categories (user feedback, 2026-12-14: "quickly categorize it and then not have different styles
// of grouping"): every part of the page is the same heading, one plain line, and the same table, Date · Company ·
// what is due · source, soonest first. A row of jump links at the top names each part with its count.
const UP_TODAY = () => (window.RULES ? window.RULES.todayISO() : new Date().toISOString().slice(0, 10));
const coBtn = (ticker, name) => `<button type="button" class="linklike" data-co="${esc(ticker)}">${esc(name)}</button>`;
function upSection(id, title, line, head, rows, more = 0) {
  const th = head.map((h) => `<th scope="col">${esc(h)}</th>`).join("");
  const tr = (r) => `<tr>${r.map((c, k) => `<td>${c}</td>`).join("")}</tr>`;
  const shown = more ? rows.slice(0, more) : rows;
  return `<section class="up-sec" id="${id}" aria-labelledby="${id}-h"><h3 class="sub-h" id="${id}-h">${esc(title)} <span class="ticker">${rows.length}</span></h3>
    <p class="up-line">${line}</p>
    ${rows.length ? `<div class="table-wrap"><table class="up-table"><thead><tr>${th}</tr></thead><tbody>${shown.map(tr).join("")}</tbody></table></div>
    ${more && rows.length > more ? `<details class="fold-inline"><summary>${rows.length - more} more</summary><div class="table-wrap"><table class="up-table"><thead><tr>${th}</tr></thead><tbody>${rows.slice(more).map(tr).join("")}</tbody></table></div></details>` : ""}`
    : `<p class="status-note">None on file.</p>`}</section>`;
}
// Last day to vote at each upcoming meeting, from its proxy statement (data/upcoming.json vote_by, record_date):
// only meetings whose ballot is out and whose vote-by date has not passed (owner, 2026-12-10).
function voteByRows(meetings) {
  const today = UP_TODAY();
  return meetings.filter((m) => m.vote_by && m.vote_by >= today).sort((a, b) => a.vote_by.localeCompare(b.vote_by))
    .map((m) => [esc(fmtDate(m.vote_by)), coBtn(m.ticker, m.company),
      `${esc(window.upFirst ? window.upFirst(m.vote_by_time || "Vote by the meeting") : (m.vote_by_time || "Vote by the meeting").replace(/^./, (x) => x.toUpperCase()))}${(m.items || []).length ? ` (${plural(m.items.length, "AI proposal")} on the ballot)` : ""}. Held shares on ${esc(fmtDate(m.record_date))} to vote.${m.vote_by_note ? ` <span class="ticker">${esc(m.vote_by_note)}</span>` : ""}`,
      src(m.proxy_url, "proxy")]);
}
// Open Rule 14a-8 filing deadlines, soonest first: the last day to submit a proposal for each company's next meeting.
function deadlineRows() {
  const today = UP_TODAY();
  return (DATA.companies || []).filter((c) => c.next_proposal_deadline && c.next_proposal_deadline >= today)
    .sort((a, b) => a.next_proposal_deadline.localeCompare(b.next_proposal_deadline))
    .map((c) => [esc(fmtDate(c.next_proposal_deadline)), coBtn(realTicker(c.ticker) || c.id, c.name), "Last day to submit a proposal for the next annual meeting", src(c.next_proposal_deadline_source, "proxy")]);
}

function renderUpcoming() {
  const up = DATA.upcoming || {};
  // Meetings already held drop off before the next data refresh.
  const todayIso = UP_TODAY();
  const meetings = [...(up.meetings || [])].filter((m) => !/^\d{4}-\d{2}-\d{2}$/.test(m.sort || "") || m.sort >= todayIso)
    .sort((a, b) => String(a.sort || "").localeCompare(String(b.sort || "")));
  const items = meetings.flatMap((m) => (m.items || []).map((i) => {
    const match = /^(.*?)\s*\(filed by (.*)\)\s*$/i.exec(i.title || "");
    return { m, i, title: match ? match[1] : i.title, filer: match ? match[2] : "" };
  }));
  const seenCo = new Set();
  const ballotRows = items.map(({ m, i, title, filer }) => {
    const h = voteHistory(m.ticker);
    const firstForCo = !seenCo.has(m.ticker);
    seenCo.add(m.ticker);
    const earlier = !firstForCo ? "" : historyText(h) ? ` <span class="ticker">Earlier AI votes here: ${coBtn(m.ticker, historyText(h))}</span>` : "";
    return [`${esc(m.meeting_label)}`, coBtn(m.ticker, m.company),
      `Item ${esc(i.number)}: ${esc(title)}${filer ? `, filed by ${esc(filer)}` : ""}. ${topicTag(i.topic)}${i.board_rec ? ` <span class="ticker">Board: ${esc(i.board_rec)}</span>` : ""}${earlier}`,
      src(i.url || m.proxy_url, "proxy")];
  });
  const otherRows = meetings.filter((m) => !(m.items || []).length)
    .map((m) => [esc(m.meeting_label), coBtn(m.ticker, m.company), esc(m.status_label && !/^expected/i.test(m.meeting_label || "") ? m.status_label : "No AI proposal on file yet"), m.proxy_url ? src(m.proxy_url, "proxy") : ""]);
  const vote = voteByRows(meetings), dl = deadlineRows();
  const H = ["Date", "Company", "What", "Source"];
  const parts = [
    ["up-ballots", "AI proposals on upcoming ballots", ballotRows],
    ["up-vote", "Voting deadlines", vote],
    ["up-file", "Filing deadlines", dl],
    ["up-other", "Other upcoming meetings", otherRows],
  ];
  document.getElementById("tab-upcoming").innerHTML = `
    <h2>Upcoming ballots and deadlines</h2>
    <nav class="up-jump" aria-label="On this page">${parts.map(([id, t, r]) => `<a href="#${id}" class="chip">${esc(t)} <span class="ticker">${r.length}</span></a>`).join("")}</nav>
    ${upSection("up-ballots", "AI proposals on upcoming ballots", "AI shareholder proposals on a ballot that is out, soonest meeting first.", ["Meeting", "Company", "Proposal", "Source"], ballotRows)}
    ${upSection("up-vote", "Voting deadlines", "The last day to vote. If you hold through a bank or broker, its voting form gives your deadline.", H, vote)}
    ${upSection("up-file", "Filing deadlines", `The last day to submit a proposal for each company's next annual meeting. <a href="#planner">Plan an engagement</a>.`, H, dl, 8)}
    ${upSection("up-other", "Other upcoming meetings", "Annual meetings with no AI proposal on the ballot, or whose ballot is not out yet.", ["Meeting", "Company", "Status", "Source"], otherRows)}`;
  const tab = document.getElementById("tab-upcoming");
  // The jump links scroll within the page; they must not change the tab's address.
  tab.querySelectorAll(".up-jump a").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); const t = document.getElementById(a.getAttribute("href").slice(1)); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }));
  wireCompanyLinks(tab);
}

// Earlier AI votes at a company: only proposals with a vote-results filing and a meeting date (the same
// rule as the Proposals chart). Count, median and high at the stored precision, plus how many of them
// carry a basis note or caveat (their notes are listed under the history table).
const pct = (x) => `${Math.round(x * 100) / 100}%`;
function voteHistory(ticker) {
  const all = ((DATA.proposals && DATA.proposals.proposals) || []).filter((p) => p.company === ticker && p.status === "voted");
  const rows = all.filter((p) => p.support_pct != null && p.results_url && p.meeting_date);
  const v = rows.map((p) => p.support_pct).sort((a, b) => a - b);
  if (!v.length) return { voted: 0, total: all.length };
  const mid = Math.floor(v.length / 2);
  const median = v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
  return { voted: v.length, total: all.length, median, max: v.at(-1), basis: rows.filter((p) => p.support_note && !/match/i.test(p.support_note)).length };
}
// "11 votes with a filing · median 21.17% · high 36.19%", flagging how many carry a basis note or caveat.
function historyText(h) {
  if (!h.voted) return h.total ? `${h.total} voted, no vote-results filing recorded` : "";
  const figures = h.voted === 1 ? pct(h.max) : `median ${pct(h.median)} · high ${pct(h.max)}`;
  return `${plural(h.voted, "vote")} with a filing${h.total > h.voted ? ` (of ${h.total})` : ""} · ${figures}${h.basis ? ` · ${h.basis} with a basis note or caveat (see notes)` : ""}`;
}
// Support notes repeat across many rows (e.g. every dual-class vote), so each distinct note is listed
// once under its table and rows carry its number.
// Notes that differ only in their figures (e.g. "Microsoft reports 0.69% ...", "... 13.36% ...") are listed
// once, with the figure written as "N%", so a company's table doesn't repeat the same sentence.
const noteKey = (t) => String(t).replace(/\d+(?:\.\d+)?%/g, "N%");
function footnotes(rows) {
  const map = new Map();
  rows.forEach((p) => { if (p.support_note && !map.has(noteKey(p.support_note))) map.set(noteKey(p.support_note), map.size + 1); });
  return map;
}
const fnMark = (map, p) => (p.support_note ? `<sup class="fn"><span class="visually-hidden">note </span>${map.get(noteKey(p.support_note))}</sup>` : "");
const fnList = (map) => (map.size ? `<ol class="fn-list" aria-label="Notes on support figures">${[...map.keys()].map((t) => `<li>${esc(t)}${/N%/.test(t) ? " (N% is the figure shown in the row.)" : ""}</li>`).join("")}</ol>` : "");
// Any element with data-co="TICKER" opens that company in Company lookup.
function wireCompanyLinks(root) {
  root.querySelectorAll("[data-co]").forEach((b) => b.addEventListener("click", () => openCompany(b.dataset.co)));
}

// ---------- Company lookup ----------
// One company, everything on file: upcoming ballot, proposal history, filers, rights, lab ties, disclosure score.
// Companies are keyed by their id in companies.json (private companies have no ticker); a proposal
// company missing from that file is keyed by its ticker.
const realTicker = (t) => (t && !/^(private|UNVERIFIED)$/i.test(t) ? t : "");
function companyEntries() {
  const cos = DATA.companies || [];
  const list = cos.map((c) => ({ key: c.id || c.ticker, c }));
  const known = new Set(cos.map((c) => c.ticker).filter(Boolean));
  const propCos = new Set(((DATA.proposals && DATA.proposals.proposals) || []).map((p) => p.company).filter(Boolean));
  propCos.forEach((t) => { if (!known.has(t)) list.push({ key: t, c: { ticker: t, name: t } }); });
  return list.sort((a, b) => a.c.name.localeCompare(b.c.name));
}
const keyForTicker = (t) => { const c = (DATA.companies || []).find((x) => x.ticker === t); return c ? c.id || c.ticker : t; };
function openCompany(ticker) {
  const pick = document.getElementById("co-pick");
  if (!pick) return;
  const key = keyForTicker(ticker);
  // If a sector or reason filter hides this company, clear the filters first.
  if (![...pick.options].some((o) => o.value === key)) {
    ["co-role", "co-basis"].forEach((id) => {
      const s = document.getElementById(id);
      if (s && s.value) { s.value = ""; s.dispatchEvent(new Event("change")); }
    });
  }
  pick.value = key;
  const q = document.getElementById("co-q"), hit = q && (q._list || []).find((e) => e.key === key);
  if (q) q.value = hit ? q._label(hit) : "";
  drawCompany(key);
  openingCompany = true;
  showTab("company", true);
  openingCompany = false;
}
// Company profiles opens blank, with no filters (owner, 2026-11-28), unless a company was asked for.
let openingCompany = false;
function resetCompany() {
  const pick = document.getElementById("co-pick");
  if (!pick) return;
  ["co-role", "co-basis"].forEach((id) => {
    const s = document.getElementById(id);
    if (s && s.value) { s.value = ""; s.dispatchEvent(new Event("change")); }
  });
  pick.value = "";
  const q = document.getElementById("co-q");
  if (q) q.value = "";
  drawCompany("");
}
function renderCompany() {
  const el = document.getElementById("tab-company");
  const all = companyEntries();
  const cos = DATA.companies || [];
  // Companies are classified by main role in AI (roles.js), the same everywhere on the site.
  const R = window.ROLES;
  const roleIds = R ? R.list.filter((r) => cos.some((c) => R.roleOf(c) === r.id)).map((r) => r.id) : [];
  const bases = [...new Set(cos.map((c) => c.basis_type).filter(Boolean))].sort();
  // Plain names for why a company is covered (owner, 2026-11-30: "any reason included ... doesn't make sense").
  // Owner, 2026-12-10: "this included section is not very clear": named like the filter beside it, "Main reason covered: …".
  const BASIS_LABEL = {
    "safety commitment": "AI safety commitment",
    "shareholder proposal": "AI shareholder proposal",
    "investor engagement": "investor engagement",
    "compute agreement": "AI compute deal",
  };
  const F = { sector: "", basis: "" };
  el.innerHTML = `
    <h2>Company profiles</h2>
    <p class="intro">Pick a company to see its AI shareholder proposals and how they ended, its next annual meeting and filing deadline, who has filed there, its ties to AI labs, the main reason this site covers it, and what it takes to file a proposal there. Search for any company, or narrow the list with the two filters.</p>
    <div class="net-controls co-controls">
      <input type="search" id="co-q" list="co-list" autocomplete="off" aria-label="Search any company"><datalist id="co-list"></datalist>
      <select id="co-pick" class="visually-hidden" aria-hidden="true" tabindex="-1"></select>
      ${roleIds.length ? `<select id="co-role" aria-label="Main role in AI"><option value="">Main role in AI: any</option>${roleIds.map((r) => `<option value="${esc(r)}">Main role in AI: ${esc(R.label(r))}</option>`).join("")}</select>` : ""}
      ${bases.length ? `<select id="co-basis" aria-label="Main reason this site covers the company"><option value="">Main reason covered: any</option>${bases.map((s) => `<option value="${esc(s)}">Main reason covered: ${esc(BASIS_LABEL[s] || s)}</option>`).join("")}</select>` : ""}
    </div>
    <p class="visually-hidden" id="co-count" aria-live="polite"></p>
    <div id="co-body" aria-live="polite"></div>`;
  const pick = document.getElementById("co-pick");
  const fill = () => {
    const list = all.filter(({ c }) => (!F.sector || (R && R.roleOf(c) === F.sector)) && (!F.basis || c.basis_type === F.basis));
    // Opens with no company picked (owner, 2026-11-28).
    const keep = list.some((e) => e.key === pick.value) ? pick.value : "";
    pick.innerHTML = `<option value="">Pick a company (${list.length})</option>` + list.map(({ key, c }) => `<option value="${esc(key)}">${esc(c.name)}${realTicker(c.ticker) ? ` (${esc(c.ticker)})` : ""}</option>`).join("");
    document.getElementById("co-count").textContent = `${plural(list.length, "company", "companies")}${F.sector || F.basis ? ` of ${all.length}` : ""}.`;
    pick.value = keep;
    // Search box first (owner, 2026-12-10: "just type search any company, and then after that you can category
    // search"): it suggests the companies the filters leave, and choosing one opens its profile.
    const label = ({ c }) => `${c.name}${realTicker(c.ticker) ? ` (${c.ticker})` : ""}`;
    document.getElementById("co-list").innerHTML = list.map((e) => `<option value="${esc(label(e))}"></option>`).join("");
    const q = document.getElementById("co-q");
    q.placeholder = `Search any company (${list.length})`;
    const cur = list.find((e) => e.key === keep);
    q.value = cur ? label(cur) : "";
    q._list = list; q._label = label;
    if (!list.length) { document.getElementById("co-body").innerHTML = `<p class="status-note">No company matches both filters. Set one of them back to "any".</p>`; return; }
    drawCompany(keep);
  };
  pick.addEventListener("change", (e) => drawCompany(e.target.value));
  const q = document.getElementById("co-q");
  const choose = () => {
    const v = q.value.trim().toLowerCase();
    if (!v) return;
    const list = q._list || [];
    const hit = list.find((e) => q._label(e).toLowerCase() === v) || list.find((e) => e.c.name.toLowerCase() === v || String(e.c.ticker).toLowerCase() === v)
      || (list.filter((e) => q._label(e).toLowerCase().includes(v)).length === 1 ? list.find((e) => q._label(e).toLowerCase().includes(v)) : null);
    if (hit) { pick.value = hit.key; q.value = q._label(hit); drawCompany(hit.key); }
  };
  q.addEventListener("change", choose);
  q.addEventListener("input", () => { if ((q._list || []).some((e) => q._label(e) === q.value)) choose(); });
  q.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); choose(); } });
  const s = document.getElementById("co-role"), b = document.getElementById("co-basis");
  if (s) s.addEventListener("change", (e) => { F.sector = e.target.value; fill(); });
  if (b) b.addEventListener("change", (e) => { F.basis = e.target.value; fill(); });
  fill();
}
// Type-to-search for a company select (owner, 2026-12-10: "type in your company and it pulls up so people don't have
// to scroll"). The select stays as the stored value, hidden; the box above it suggests and picks from its options.
const CO_ALSO = { alphabet: "Google, YouTube", "meta-platforms": "Facebook, Instagram", snap: "Snapchat" };
window.companySearch = (select, id) => {
  const opts = [...select.options].filter((o) => o.value).map((o) => {
    const c = (DATA.companies || []).find((x) => x.id === o.value || x.ticker === o.value) || {};
    const also = CO_ALSO[c.id] || "";
    const names = [o.text, c.name || "", c.ticker || "", ...also.split(", ")].filter(Boolean).map((x) => x.toLowerCase());
    return { value: o.value, text: o.text, also, names };
  });
  const q = document.createElement("input"), dl = document.createElement("datalist"), note = document.createElement("span");
  Object.assign(q, { type: "search", id, autocomplete: "off", placeholder: "Company name or ticker" });
  dl.id = `${id}-list`;
  q.setAttribute("list", dl.id);
  q.setAttribute("aria-describedby", `${id}-note`);
  dl.innerHTML = opts.map((o) => `<option value="${esc(o.text)}"${o.also ? ` label="${esc(o.also)}"` : ""}></option>`).join("");
  Object.assign(note, { id: `${id}-note`, className: "ticker co-search-note" });
  note.setAttribute("role", "status");
  select.before(q, dl);
  select.after(note);
  select.classList.add("visually-hidden");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  const show = () => { const o = opts.find((x) => x.value === select.value); q.value = o ? o.text : ""; note.textContent = ""; };
  const set = (v) => { const same = select.value === v; select.value = v; show(); if (!same) select.dispatchEvent(new Event("change", { bubbles: true })); };
  const choose = () => {
    const v = q.value.trim().toLowerCase();
    if (!v) return set("");
    const exact = opts.find((o) => o.names.includes(v));
    const near = exact ? [exact] : opts.filter((o) => o.names.some((n) => n.includes(v)));
    if (near.length === 1) return set(near[0].value);
    note.textContent = near.length ? `${near.length} companies match. Keep typing or pick one from the list.` : "No company by that name on this site.";
  };
  q.addEventListener("change", choose);
  q.addEventListener("input", () => { note.textContent = ""; if (opts.some((o) => o.text === q.value)) choose(); });
  q.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); choose(); } });
  q.addEventListener("focus", () => q.select());
  show();
  return { show };
};
function factRow(label, obj) {
  if (!obj || !obj.text) return `<div><dt>${esc(label)}</dt><dd><span class="unverified">Source pending</span></dd></div>`;
  const [a, d] = window.factSplit(obj.text);
  return `<div><dt>${esc(label)}</dt><dd>${d ? window.factText(esc(a), esc(d) + src(obj.url)) : window.factText(esc(a) + src(obj.url))}</dd></div>`;
}
function drawCompany(key) {
  if (!key) { document.getElementById("co-body").innerHTML = ""; return; }
  const entry = companyEntries().find((e) => e.key === key) || { c: { ticker: key, name: key } };
  const c = entry.c;
  const t = realTicker(c.ticker);
  const props = ((DATA.proposals && DATA.proposals.proposals) || []).filter((p) => t && p.company === t)
    .sort((a, b) => String(b.meeting_date || b.year).localeCompare(String(a.meeting_date || a.year)));
  const h = voteHistory(t);
  const meeting = t ? ((DATA.upcoming && DATA.upcoming.meetings) || []).find((m) => m.ticker === t) : null;
  // A meeting already held stays in data/upcoming.json until the next refresh: say it was held, not "Ballot is out".
  const meetingHeld = !!(meeting && /^\d{4}-\d{2}-\d{2}$/.test(meeting.sort || "") && meeting.sort < (window.RULES ? window.RULES.todayISO() : new Date().toISOString().slice(0, 10)));
  // Filers: organizations linked to this company's proposals in the shared graph.
  const G = DATA.graph && DATA.graph.nodes ? DATA.graph : { nodes: [], edges: [] };
  const byId = new Map(G.nodes.map((n) => [n.id, n]));
  const filerCount = new Map();
  G.edges.forEach((e) => {
    const o = byId.get(e.source), p = byId.get(e.target);
    if (t && o && p && p.type === "proposal" && p.company === t && ["investor", "coalition"].includes(o.type) && /filer/.test(e.type)) {
      const k = o.id;
      if (!filerCount.has(k)) filerCount.set(k, { node: o, n: 0 });
      filerCount.get(k).n += 1;
    }
  });
  const filers = [...filerCount.values()].sort((a, b) => b.n - a.n || a.node.label.localeCompare(b.node.label));
  const pw = DATA.pathways || {};
  // Ties from this company to labs; and, when the company is itself a frontier lab, ties into it.
  const ids = new Set([c.id, t.toLowerCase()].filter(Boolean));
  const ties = (pw.ties || []).filter((x) => ids.has(x.from));
  const inbound = (pw.ties || []).filter((x) => ids.has(x.to));
  const coName = (id) => ((pw.public_companies || []).find((x) => x.id === id) || {}).name || id;
  const labName = (id) => ((pw.labs || []).find((l) => l.id === id) || {}).name || id;
  const sc = t ? ((DATA.scorecard && DATA.scorecard.companies) || []).find((x) => x.ticker === t) : null;
  const scCount = (k) => (sc ? sc.scores.filter((s) => s.score === k).length : 0);
  const nCrit = DATA.scorecard && DATA.scorecard.criteria ? DATA.scorecard.criteria.length : 0;

  const notes = footnotes(props);
  // The board's recommendation for proposals on a ballot that is out (from upcoming.json, matched by title).
  const boardRec = (p) => {
    const it = meeting && (meeting.items || []).find((i) => String(i.title || "").toLowerCase().startsWith(String(p.title).toLowerCase().slice(0, 30)));
    return it ? it.board_rec : "";
  };
  const propRows = props.map((p) => `<tr>
      <td class="nowrap">${p.meeting_date ? esc(fmtDate(p.meeting_date, true)) : `${esc(p.year)}`}</td>
      <td>${esc(p.title)}${p.results_url ? src(p.results_url, "results") : p.proxy_url ? src(p.proxy_url, "proxy") : p.source_url ? src(p.source_url) : ""}${(p.status === "withdrawn" || p.status === "excluded") ? `<div class="reason"><strong>Reason:</strong> ${p.status_reason ? esc(p.status_reason) + src(p.status_source_url) : "Reason not yet recorded."}</div>` : ""}${evidenceFor(p)}</td>
      <td>${p.proponent && !/UNVERIFIED/.test(p.proponent) ? esc(p.proponent) : `<span class="ticker">not recorded</span>`}</td>
      <td><span class="pill st-${esc(voteHeld(p) ? "held" : p.status)}">${esc(statusLabel(p))}</span>${p.status === "upcoming" && !voteHeld(p) && boardRec(p) ? `<div class="ticker">Board: ${esc(boardRec(p))}</div>` : ""}</td>
      <td class="num">${p.support_pct != null ? `${esc(p.support_pct)}%${fnMark(notes, p)}${p.results_url ? "" : `<div class="note">Vote-results filing not recorded</div>`}` : ""}</td></tr>`).join("");

  document.getElementById("co-body").innerHTML = `
    <h3 class="co-title">${esc(c.name)} <span class="ticker">${esc(t || (c.shareholder_route === "private" ? "private" : ""))}</span></h3>
    <dl class="summary">
      ${c.shareholder_route || c.route_note ? `<div><dt>Which rules apply</dt><dd>${shareholderRoute(c)}</dd></div>` : ""}
      ${window.ROLES && window.ROLES.roleOf(c) ? `<div><dt>Role in AI</dt><dd>${esc(window.ROLES.label(window.ROLES.roleOf(c)))}${window.ROLES.alsoOf(c).length ? `; also ${esc(window.ROLES.alsoOf(c).map(window.ROLES.label).join(", ").toLowerCase())}` : ""} <span class="ticker">(this site's reading)</span></dd></div>` : ""}
      <div><dt>Can shareholders act here?</dt><dd>${c.rights_tracked === false ? `Not yet tracked` : `<span class="pill ${esc(c.route_status || "pending")}">${esc(ACT_LABEL[c.route_status] || "Being verified")}</span>`}</dd></div>
      <div><dt>AI proposals on file</dt><dd>${window.factText(props.length, esc(historyText(h) || ""))}</dd></div>
      <div><dt>${meetingHeld ? "Last meeting" : "Next meeting"}</dt><dd>${meeting ? window.factText(esc(meeting.meeting_label) + (meeting.proxy_url ? src(meeting.proxy_url, "proxy") : ""), meetingHeld ? "The next one is not yet announced" : meeting.status_label && !/^expected/i.test(meeting.meeting_label || "") ? esc(meeting.status_label) : "") : `Not listed`}</dd></div>
      <div><dt>Next filing deadline</dt><dd>${c.next_proposal_deadline ? `${esc(fmtDate(c.next_proposal_deadline))}${c.next_proposal_deadline_status === "passed" || c.next_proposal_deadline < (window.RULES ? window.RULES.todayISO() : new Date().toISOString().slice(0, 10)) ? " (passed)" : ""}${src(c.next_proposal_deadline_source, "proxy")}` : `Not on file`}</dd></div>
      <div><dt>Disclosure score</dt><dd>${sc ? `${scCount("met")} met · ${scCount("partial")} partial · ${scCount("silent")} silent of ${nCrit}` : `Not scored`}</dd></div>
    </dl>
    ${whyIncluded(c)}
    <h3 class="sub-h">AI proposal history</h3>
    ${propRows ? `<div class="table-wrap"><table><thead><tr><th scope="col">Meeting</th><th scope="col">Proposal</th><th scope="col">Filed by</th><th scope="col">Status</th><th scope="col">Support</th></tr></thead><tbody>${propRows}</tbody></table></div>${fnList(notes)}<p><button type="button" class="linklike" data-feed="${esc(t)}">See these in All proposals</button></p>` : `<p class="status-note">No AI proposals on file${t ? "" : " (no US-listed shares)"}.</p>`}
    ${t ? `<div class="campaigns-slot" data-co="${esc(t)}"></div>` : ""}
    <h3 class="sub-h">Filers active here</h3>
    ${filers.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Investor or group</th><th scope="col">AI proposals here</th><th scope="col"><span class="visually-hidden">Network</span></th></tr></thead><tbody>${filers.map((f) => `<tr><td>${esc(f.node.label)}</td><td class="num">${f.n}</td><td><button type="button" class="linklike" data-net="${esc(f.node.id)}">Show in network</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="status-note">No filers recorded.</p>`}
    <h3 class="sub-h">Frontier-lab ties</h3>
    ${ties.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Lab</th><th scope="col">Tie</th><th scope="col">Strength</th><th scope="col">Detail</th></tr></thead><tbody>${ties.map((x) => `<tr><td>${esc(labName(x.to))}</td><td>${esc(x.type)}</td><td class="num">${esc(x.strength ?? "")}</td><td>${esc(x.description || "")}${src(x.source_url)}</td></tr>`).join("")}</tbody></table></div>` : inbound.length ? "" : `<p class="status-note">No frontier-lab ties recorded.</p>`}
    ${inbound.length ? `<h3 class="sub-h">Public companies tied to this lab</h3><div class="table-wrap"><table><thead><tr><th scope="col">Company</th><th scope="col">Tie</th><th scope="col">Strength</th><th scope="col">Detail</th></tr></thead><tbody>${inbound.map((x) => `<tr><td>${esc(coName(x.from))}</td><td>${esc(x.type)}</td><td class="num">${esc(x.strength ?? "")}</td><td>${esc(x.description || "")}${src(x.source_url)}</td></tr>`).join("")}</tbody></table></div>` : ""}
    <h3 class="sub-h">Proposal rights</h3>
    ${c.rights_tracked === false ? `<p class="status-note">Not yet researched for this company.</p>` : `
    ${c.route_status_reason ? `<p class="status-note">${esc(c.route_status_reason)}</p>` : ""}
    <dl class="facts">
      ${factRow("State of incorporation", c.state)}
      ${factRow("Proposal rules in the bylaws", c.bylaw)}
      ${factRow("Ownership threshold", c.threshold)}
      ${factRow("Voting control", c.control)}
      ${factRow("Director elections", c.director_voting)}
    </dl>`}`;
  const body = document.getElementById("co-body");
  if (window.CAMPAIGNS) window.CAMPAIGNS.fill(body);
  body.querySelectorAll("[data-feed]").forEach((b) => b.addEventListener("click", () => { window.filterFeedCompany(b.dataset.feed); showTab("feed", true); }));
  body.querySelectorAll("[data-net]").forEach((b) => b.addEventListener("click", () => { showTab("network"); setTimeout(() => window.focusNetworkNode(b.dataset.net), 400); }));
}

function topicTag(t) {
  if (!t) return "";
  return `<span class="topic-tag"><span class="dot ${topicStyle(t).cls}" aria-hidden="true"></span>${esc(normTopic(t))}</span>`;
}

// ---------- Proposals ----------
// A dot plot of support by meeting date (voted proposals with a dated vote-results filing),
// and a sortable table of every proposal, including upcoming, withdrawn and excluded ones.
function renderFeed() {
  const el = document.getElementById("tab-feed");
  const all = ((DATA.proposals && DATA.proposals.proposals) || []).filter((p) => p.company && p.year);
  if (!all.length) { el.innerHTML = `<div class="coming"><h2>Proposals</h2><p>No proposals in the data yet.</p></div>`; return; }

  const years = [...new Set(all.map((p) => p.year))].sort();
  const topics = [...new Set(all.map((p) => normTopic(p.topic)).filter(Boolean))].sort();
  const companies = [...new Set(all.map((p) => p.company))].sort((a, b) => companyName(a).localeCompare(companyName(b)));
  const statuses = ["voted", "upcoming", "withdrawn", "excluded"].filter((s) => all.some((p) => p.status === s));
  const plottable = (p) => p.status === "voted" && p.meeting_date && p.results_url && p.support_pct != null;
  // What each proposal asks about (asks.json categories), when the data has them (owner, 2026-11-26: sort by
  // "alignment versus externalities associated with data centers versus externalities on consumers").
  const cats = ((DATA.asks && DATA.asks.categories) || []).filter((c) => all.some((p) => p.category === c.id));
  const catNote = cats.length && DATA.asks.categories_note ? DATA.asks.categories_note : "";

  el.innerHTML = `
    <h2>All AI proposals</h2>
    <div class="status-filter" role="group" aria-label="Filter by status" id="feed-status"></div>
    <div class="net-controls">
      <select id="feed-co" aria-label="Company"><option value="">All companies</option>${companies.map((c) => `<option value="${esc(c)}">${esc(companyName(c))}</option>`).join("")}</select>
      <select id="feed-topic" aria-label="Area of AI's risks"><option value="">All Risks of AI areas</option>${topics.map((t) => `<option value="${esc(t)}">${esc(t)} (${all.filter((p) => normTopic(p.topic) === t).length})</option>`).join("")}</select>
      <select id="feed-year" aria-label="Meeting year"><option value="">All years</option>${years.map((y) => `<option>${y}</option>`).join("")}</select>
      <button type="button" class="chip" id="feed-clear" hidden>Clear filters</button>
    </div>
    ${catNote ? `<p class="status-note">${esc(catNote)}</p>` : ""}
    <p class="visually-hidden" id="feed-count" aria-live="polite"></p>
    <div class="seg feed-views" role="group" aria-label="Chart">
      <button type="button" data-fv="time" aria-pressed="true">Support over time</button>
      <button type="button" data-fv="grid" aria-pressed="false">Each ask by company</button>
    </div>
    <figure class="card chart-card" id="feed-fig">
      <div class="chart-scroll" id="feed-chart"></div>
      <figcaption class="chart-key" id="feed-key"></figcaption>
    </figure>
    <div id="feed-trk" hidden></div>
    <div class="table-wrap" id="feed-table"></div>`;

  const F = { status: "", co: "", topic: "", year: "", cat: "" };
  const sort = { key: "date", dir: "desc" };
  let feedNotes = new Map();
  const filterOn = (p, skipStatus) => (skipStatus || !F.status || p.status === F.status) && (!F.co || p.company === F.co) && (!F.topic || normTopic(p.topic) === F.topic) && (!F.year || String(p.year) === F.year) && (!F.cat || p.category === F.cat);
  const dateKey = (p) => p.meeting_date || `${p.year}-07-01`;
  const filerOf = (p) => {
    if (p.proponent && !/UNVERIFIED/.test(p.proponent)) return esc(p.proponent) + (p.proponent_source_url ? src(p.proponent_source_url) : "");
    return `<span class="ticker">${p.source === "filer network research" ? "Filer not recorded" : "Filer not named in the proxy"}</span>`;
  };

  const cols = [
    { key: "date", label: "Meeting", sortValue: dateKey, cls: "nowrap",
      render: (p) => `<strong>${esc(companyName(p.company))}</strong><div class="ticker">${p.meeting_date ? esc(fmtDate(p.meeting_date, true)) : `${esc(p.year)} (date not recorded)`}</div>` },
    { key: "proposal", label: "Proposal", cls: "wide",
      render: (p) => {
        let reason = "";
        if (p.status === "withdrawn" || p.status === "excluded") {
          reason = `<div class="reason"><strong>Reason:</strong> ${p.status_reason ? esc(p.status_reason) + src(p.status_source_url) : "Reason not yet recorded."}</div>`;
        }
        const links = [p.proxy_url ? src(p.proxy_url, "proxy") : p.source_url ? src(p.source_url) : "", p.results_url ? src(p.results_url, "results") : ""].join("");
        // Leads from the SEC record (scripts/sec_leads.py) stay labelled until a person confirms them.
        const auto = p.reviewed === false ? ` <span class="unverified">found automatically in the SEC record, not yet reviewed</span>` : "";
        return `<span class="feed-t">${esc(p.title)}</span>${auto}${links}<div class="ticker">${filerOf(p)}</div><div>${topicTag(p.topic)}</div>${reason}${evidenceFor(p)}`;
      } },
    { key: "status", label: "Status", render: (p) => `<span class="pill st-${esc(voteHeld(p) ? "held" : p.status)}">${esc(statusLabel(p))}</span>` },
    { key: "support", label: "Support", sortValue: (p) => (p.support_pct == null ? -1 : p.support_pct), cls: "num",
      render: (p) => {
        if (p.support_pct == null) return "";
        const noFiling = p.results_url ? "" : `<div class="note">Vote-results filing not recorded</div>`;
        return `${esc(p.support_pct)}%${fnMark(feedNotes, p)}${noFiling}`;
      } },
  ];

  const drawStatus = () => {
    const opts = [["", "All"], ...statuses.map((s) => [s, PROPOSAL_STATUS[s]])];
    document.getElementById("feed-status").innerHTML = opts.map(([s, label]) => {
      const n = all.filter((p) => filterOn(p, true) && (!s || p.status === s)).length;
      return `<button type="button" class="status-btn" data-status="${s}" aria-pressed="${F.status === s}"><span class="status-n">${n}</span>${esc(label)}</button>`;
    }).join("");
    document.querySelectorAll("#feed-status .status-btn").forEach((b) => b.addEventListener("click", () => { F.status = b.dataset.status; redraw(); }));
  };
  const drawTable = () => {
    const rows = all.filter((p) => filterOn(p));
    feedNotes = footnotes(rows);
    const box = document.getElementById("feed-table");
    box.innerHTML = sortableTable(cols, rows, sort, (p) => `id="prop-${esc(p.id)}"`) + fnList(feedNotes);
    pinRow();
    wireSort(box, sort, drawTable);
    const filtered = Object.values(F).some(Boolean);
    document.getElementById("feed-count").textContent = `Showing ${plural(rows.length, "proposal")}${filtered ? ` of ${all.length}` : ""}.`;
    document.getElementById("feed-clear").hidden = !filtered;
  };
  const drawChart = () => {
    const box = document.getElementById("feed-chart");
    const key = document.getElementById("feed-key");
    box.innerHTML = "";
    const pts = all.filter((p) => plottable(p) && filterOn(p));
    const votedHere = all.filter((p) => p.status === "voted" && filterOn(p));
    const skipped = votedHere.length - pts.length;
    // Every mark is filled (owner, 2026-11-26: "Be consistent with the circles"). Hollow marks once flagged a
    // basis note, but nearly every figure now has one, so the split no longer told anything apart.
    const noted = pts.filter((p) => p.support_note).length;
    // The topic key is drawn inside the chart (so a screenshot carries it); this note explains the counts.
    key.innerHTML = `<p class="note">${plural(pts.length, "voted proposal")} plotted. Shape and shade show what each proposal asks about; every mark is filled.${noted ? ` ${noted} of these figures ${noted === 1 ? "has" : "have"} a basis note (for example, computed from 8-K vote counts or dual-class voting), listed in the table.` : ""}${skipped > 0 ? ` ${plural(skipped, "voted proposal has", "voted proposals have")} no meeting date or vote-results filing recorded and appear in the table only.` : ""} Upcoming, withdrawn and excluded proposals are in the table only.</p>`;
    if (typeof d3 === "undefined") return;
    if (!pts.length) { box.innerHTML = `<p class="status-note">No voted proposals with a dated vote-results filing match these filters.</p>`; return; }
    const all_pts = all.filter(plottable);
    // Self-contained figure (owner, 2026-11-26: "this visual could be screenshotted and all relevant info is
    // there"; years labelled on the visual, as on the network timeline): title, subtitle with the measure and n,
    // calendar-year bands with their year, axis titles, the topic key and the source all sit inside the SVG.
    const W = Math.max(320, box.clientWidth || 800), narrow = W < 640;
    // The plot runs the width of the screen, like the causal map (owner, 2026-12-11); words keep to the page's text edge.
    const X0 = Math.max(0, Math.round((el.getBoundingClientRect().left - box.getBoundingClientRect().left) / (Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1))), textW = W - 2 * X0;
    // Lay the topic key out first, so the figure grows by however many rows it needs.
    const keyPos = [];
    { let kx = 0, row = 0;
      topics.forEach((t) => { const w = 22 + t.length * 6.6; if (kx && kx + w > textW) { kx = 0; row++; } keyPos.push({ t, x: kx, row }); kx += w + 10; }); }
    const keyRows = keyPos.length ? keyPos[keyPos.length - 1].row + 1 : 0;
    const top = narrow ? 140 : 78, foot = narrow ? 90 : 76;
    const m = { t: top, r: 16, b: foot + keyRows * 18, l: 58 }, H = top + (narrow ? 220 : W > 1200 ? 320 : 240) + foot + keyRows * 18;
    const dates = all_pts.map((p) => new Date(p.meeting_date + "T12:00:00"));
    const x = d3.scaleTime().domain(d3.extent(dates)).nice().range([m.l + 10, W - m.r - 10]);
    const yMax = Math.max(60, Math.ceil((d3.max(all_pts, (p) => p.support_pct) + 5) / 10) * 10);
    const y = d3.scaleLinear().domain([0, yMax]).range([H - m.b, m.t]);
    // On the dark band like the governance map (user feedback, 2026-12-15): colours come from the figure's own box.
    const figVar = (v) => getComputedStyle(document.getElementById("feed-fig")).getPropertyValue(v).trim();
    const tColor = (t) => figVar("--" + topicStyle(t).cls);
    const ink = figVar("--ink"), soft = figVar("--ink-soft"), font = "var(--sans)";
    const yrs = d3.extent(pts, (p) => +p.meeting_date.slice(0, 4));
    const filt = [F.co && companyName(F.co), F.topic, F.year].filter(Boolean).join(", ");
    const svg = d3.select(box).append("svg").attr("viewBox", [0, 0, W, H]).attr("width", W).attr("height", H)
      .attr("role", "img").attr("font-family", font)
      .attr("aria-label", `Support for ${plural(pts.length, "voted proposal")}, ${d3.min(pts, (p) => p.support_pct)}% to ${d3.max(pts, (p) => p.support_pct)}%, by meeting date. The table below lists every proposal.`);
    const lines = (arr, y0, size, fill, gap) => arr.forEach((t, i) => svg.append("text").attr("x", X0).attr("y", y0 + i * gap).attr("font-size", size).attr("fill", fill).text(t));
    const title = `Support for AI shareholder proposals, ${yrs[0] === yrs[1] ? yrs[0] : yrs[0] + "–" + yrs[1]}${filt ? ` (${filt})` : ""}`;
    const sub1 = `Each mark is one voted proposal (${pts.length}), placed at its meeting date.`, sub2 = "Support = votes for ÷ (for + against).";
    if (narrow) {
      lines(["Support for AI shareholder proposals,", `${yrs[0] === yrs[1] ? yrs[0] : yrs[0] + "–" + yrs[1]}${filt ? ` (${filt})` : ""}`], 18, 14, ink, 18);
      lines([`Each mark is one voted proposal (${pts.length}),`, "placed at its meeting date.", sub2], 58, 11.5, soft, 15);
    }
    else { lines([title], 20, 16, ink, 0); lines([`${sub1} ${sub2}`], 40, 12, soft, 0); }
    // Calendar-year bands, alternately shaded, each named at its top.
    const [d0, d1] = x.domain();
    const yearsIn = d3.timeYear.range(d3.timeYear.floor(d0), d1);
    const band = svg.append("g");
    yearsIn.forEach((yr, i) => {
      const xa = Math.max(x(yr), m.l + 10), xb = Math.min(x(d3.timeYear.offset(yr, 1)), W - m.r - 10);
      if (xb <= xa) return;
      if (i % 2 === 0) band.append("rect").attr("x", xa).attr("y", m.t - 18).attr("width", xb - xa).attr("height", H - m.b - m.t + 18).attr("fill", "#2a2a2e");
      if (xb - xa > 30) band.append("text").attr("x", (xa + xb) / 2).attr("y", m.t - 6).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 500).attr("fill", ink).text(yr.getFullYear());
    });
    // Month ticks; January carries the year so the axis reads on its own.
    const xAxis = d3.axisBottom(x).ticks(d3.timeMonth.every(W < 700 ? 6 : 3)).tickSizeOuter(0)
      .tickFormat((d) => (d.getMonth() === 0 ? d3.timeFormat(narrow ? "%Y" : "Jan %Y")(d) : d3.timeFormat("%b")(d)));
    svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(xAxis).attr("color", soft).attr("font-family", font);
    svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - m.b + 34).attr("text-anchor", "middle").attr("font-size", 12).attr("fill", soft).text("Annual meeting date");
    svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat((d) => d + "%")).attr("color", soft).attr("font-family", font).call((g) => g.select(".domain").remove());
    svg.append("text").attr("transform", `translate(14,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("font-size", 12).attr("fill", soft).text("Support (% of for + against)");
    svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(50)).attr("y2", y(50)).attr("stroke", soft).attr("stroke-dasharray", "4 4");
    svg.append("text").attr("x", W - m.r).attr("y", y(50) - 6).attr("text-anchor", "end").attr("font-size", 11).attr("fill", soft).text(narrow ? "Majority (50%)" : "Majority: 50% of for + against");
    // Topic key and source inside the figure, so a screenshot carries them.
    const keyG = svg.append("g").attr("transform", `translate(${X0},${H - m.b + 62})`);
    keyPos.forEach(({ t, x: kx, row }) => {
      const g = keyG.append("g").attr("transform", `translate(${kx},${row * 18})`);
      g.append("path").attr("transform", "translate(6,-4)").attr("d", d3.symbol(d3[symbolName(topicStyle(t).shape)], 50)()).attr("fill", tColor(t));
      g.append("text").attr("x", 16).attr("y", 0).attr("font-size", 11.5).attr("fill", ink).text(t);
    });
    const src1 = "Source: company 8-K Item 5.07 vote counts.", src2 = "© 2026 Sophia Ware, Shareholder advocacy towards responsible AI, sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape";
    if (narrow) lines([src1, "© 2026 Sophia Ware, Shareholder advocacy towards responsible AI", "sophiaquinlanware.github.io/shareholder-advocacy-ai-landscape"], H - 32, 10, soft, 14);
    else lines([`${src1} ${src2}`], H - 4, 10.5, soft, 0);
    // Spread marks that share a meeting date so none hide behind another.
    const byDate = d3.group(pts, (p) => p.meeting_date);
    const spread = new Map();
    byDate.forEach((list) => list.sort((a, b) => a.support_pct - b.support_pct).forEach((p, i) => spread.set(p.id, (i - (list.length - 1) / 2) * 7)));
    svg.append("g").selectAll("path").data(pts).join("path")
      .attr("transform", (p) => `translate(${x(new Date(p.meeting_date + "T12:00:00")) + spread.get(p.id)},${y(p.support_pct)})`)
      .attr("d", (p) => d3.symbol(d3[symbolName(topicStyle(p.topic).shape)], 64)())
      .attr("fill", (p) => (p.id === pickedProp ? "#e8590c" : tColor(p.topic)))
      .attr("class", (p) => (p.id === pickedProp ? "feed-pick" : null))
      .attr("stroke", figVar("--surface")).attr("stroke-width", 0.8)
      .style("cursor", "pointer")
      // A mark brings its proposal to the top of the table, right under the chart, and both turn orange, so the
      // chart stays in view (owner, 2026-11-27).
      .on("click", (ev, p) => {
        pickedProp = p.id;
        d3.select(ev.currentTarget.parentNode).selectAll("path")
          .attr("fill", (q) => (q.id === pickedProp ? "#e8590c" : tColor(q.topic)))
          .attr("class", (q) => (q.id === pickedProp ? "feed-pick" : null));
        d3.select(ev.currentTarget).raise();
        const row = pinRow();
        if (row) window.MOTION.glide(row, { block: "nearest" });
      })
      .append("title").text((p) => `${companyName(p.company)}, ${fmtDate(p.meeting_date, true)}: ${p.title}. ${p.support_pct}%${p.support_note ? ". " + p.support_note : ""}`);
  };
  // Two views of the same proposals: support over time, or the best result for each ask at each company.
  window.feedView = (v) => {
    const grid = v === "grid";
    document.querySelectorAll(".feed-views [data-fv]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fv === v)));
    document.getElementById("feed-fig").hidden = grid;
    const trk = document.getElementById("feed-trk");
    trk.hidden = !grid;
    if (grid && !trk.dataset.built) {
      // The grid is drawn by planner.js, which may load after this; try again shortly until it is there.
      if (window.buildTrackerInto) { trk.dataset.built = "1"; window.buildTrackerInto(trk); }
      else setTimeout(() => { if (!trk.hidden) window.feedView("grid"); }, 100);
    }
  };
  document.querySelectorAll(".feed-views [data-fv]").forEach((b) => b.addEventListener("click", () => window.feedView(b.dataset.fv)));
  if (window.feedWant) window.feedView(window.feedWant);
  // The proposal picked on the chart sits first in the table, in orange, until another is picked.
  var pickedProp = null;
  var voteIx = null;
  // What opens under a picked proposal: how each fund family voted on it (Form N-PX), so the votes come up on a click
  // rather than on a tab of their own (owner, 2026-11-27).
  function moreFor(p) {
    const FV = window.FundVotes;
    if (!voteIx && FV && DATA.fund_votes) voteIx = FV.index(DATA.fund_votes);
    if (!p.meeting_date || p.status !== "voted") return `<p class="note">Fund family votes appear once a proposal has gone to a vote.</p>`;
    if (!voteIx || !voteIx.usable(p.id)) return `<p class="note">No fund family votes recorded for this proposal yet. ${FV ? FV.otherFunds : ""}</p>`;
    const items = voteIx.families.map((f) => {
      const r = voteIx.byKey.get(`${f}|${p.id}`);
      if (!r) return `<li><strong>${esc(f)}:</strong> ${FV.coverage(voteIx, f, p.meeting_date) ? "no vote found" : "not checked"}</li>`;
      const u = (r.sources || [])[0];
      return `<li><strong>${esc(f)}:</strong> ${esc(FV.voteText(r))}${u ? src(u, "N-PX") : ""}${r.reviewed ? "" : " <span class=\"note\">(not yet checked by a person)</span>"}</li>`;
    }).join("");
    // Who voted alongside whom on this proposal, in one line above the list (user feedback, 2026-12-15).
    const side = (v) => voteIx.families.filter((f) => (voteIx.byKey.get(`${f}|${p.id}`) || {}).vote === v);
    const sides = [["FOR", "For"], ["AGAINST", "Against"], ["ABSTAIN", "Abstained"], ["SPLIT", "Split"]].map(([v, t]) => [t, side(v)]).filter(([, l]) => l.length);
    const line = sides.length ? `<p class="feed-sides">${sides.map(([t, l]) => `<strong>${t}:</strong> ${l.map(esc).join(", ")}.`).join(" ")}</p>` : "";
    return `<h4 class="feed-more-h">How fund families voted</h4>${line}<ul class="feed-votes">${items}</ul><p class="note">From SEC Form N-PX. No vote is rated; nothing here suggests how to vote. ${FV.otherFunds}</p>`;
  }
  function pinRow() {
    document.querySelectorAll("#feed-table tr.hit").forEach((r) => r.classList.remove("hit"));
    document.querySelectorAll("#feed-table tr.feed-more").forEach((r) => r.remove());
    const row = pickedProp && document.getElementById("prop-" + pickedProp);
    if (!row) return null;
    row.parentNode.insertBefore(row, row.parentNode.firstChild);
    row.classList.add("hit");
    const p = all.find((x) => x.id === pickedProp);
    if (p) row.insertAdjacentHTML("afterend", `<tr class="feed-more"><td colspan="${row.children.length}">${moreFor(p)}</td></tr>`);
    return row;
  }
  // A click anywhere on a row (not a link) picks that proposal too.
  document.getElementById("feed-table").addEventListener("click", (e) => {
    if (e.target.closest("a, button")) return;
    const tr = e.target.closest("tr[id^='prop-']");
    if (!tr) return;
    pickedProp = tr.id.slice(5);
    pinRow();
    const svg = document.querySelector("#feed-chart svg");
    if (svg && window.d3) d3.select(svg).selectAll("path").filter((q) => q && q.id).attr("fill", (q) => (q.id === pickedProp ? "#e8590c" : topicColor(q.topic))).attr("class", (q) => (q.id === pickedProp ? "feed-pick" : null));
  });
  // A filter set while the view is hidden (for example from Company profiles) redraws the chart when it is next shown.
  const redraw = () => { drawStatus(); drawTable(); if (!el.hidden) drawChart(); else delete el.dataset.drawn; };

  // Company lookup's "Open in Proposals" sets the company filter here.
  window.filterFeedCompany = (t) => {
    Object.keys(F).forEach((k) => { F[k] = ""; });
    ["feed-topic", "feed-year", "feed-cat"].forEach((id) => { const s = document.getElementById(id); if (s) s.value = ""; });
    F.co = t; document.getElementById("feed-co").value = t;
    redraw();
  };
  const sel = (id, k) => document.getElementById(id).addEventListener("change", (e) => { F[k] = e.target.value; redraw(); });
  sel("feed-co", "co"); sel("feed-topic", "topic"); sel("feed-year", "year");
  document.getElementById("feed-clear").addEventListener("click", () => {
    Object.keys(F).forEach((k) => { F[k] = ""; });
    ["feed-co", "feed-topic", "feed-year", "feed-cat"].forEach((id) => { const s = document.getElementById(id); if (s) s.value = ""; });
    redraw();
  });
  drawStatus(); drawTable();
  const once = () => { if (!el.hidden && !el.dataset.drawn) { el.dataset.drawn = "1"; drawChart(); } };
  // The chart fits the window, so it is drawn again when the window's width changes.
  let wide = innerWidth, again = 0;
  addEventListener("resize", () => {
    if (innerWidth === wide) return;
    wide = innerWidth;
    clearTimeout(again);
    again = setTimeout(() => { delete el.dataset.drawn; once(); }, 200);
  });
  new MutationObserver(once).observe(el, { attributes: true, attributeFilter: ["hidden"] });
  once();
}
const symbolName = (shape) => ({ circle: "symbolCircle", square: "symbolSquare", triangle: "symbolTriangle", diamond: "symbolDiamond", cross: "symbolCross", star: "symbolStar", wye: "symbolWye" })[shape];

// ---------- Rights map ----------
// "Why included" (data: engagement_basis + basis_type), with its source, any source note,
// and the owner's note where the owner chose to include a company.
function whyIncluded(c) {
  if (!c.engagement_basis || !c.engagement_basis.text) return "";
  return `<p class="status-note"><strong>Main reason covered${c.basis_type ? ` (${esc(c.basis_type)})` : ""}:</strong> ${esc(c.engagement_basis.text)}${src(c.engagement_basis.url)}${c.source_note ? ` <span class="ticker">${esc(c.source_note)}</span>` : ""}</p>${c.owner_choice_note ? `<p class="status-note">${esc(c.owner_choice_note)}</p>` : ""}`;
}
// Shareholder route: the route and its source; with no route, the data's note says why
// (notes that start "source pending" are shown in the source-pending style).
function shareholderRoute(c) {
  const note = c.route_note ? `<div class="note${/^source pending/i.test(c.route_note) ? " unverified" : ""}">${esc(c.route_note)}</div>` : "";
  if (!c.shareholder_route) return note || `<span class="unverified">source pending</span>`;
  return `${esc(c.shareholder_route)}${src(c.route_source_url)}${note}`;
}

function renderRights() {
  // Only companies whose proposal rights have been researched (rights_tracked); others are in Company lookup.
  const cos = (DATA.companies || []).filter((c) => c.rights_tracked !== false);
  const el = document.getElementById("tab-rights");
  const matrixCols = [...new Set(cos.flatMap((c) => Object.keys(c.matrix || {})))];
  // Companies are classified by main role in AI (roles.js), the same everywhere on the site.
  const R = window.ROLES;
  const roleIds = R ? R.list.filter((r) => cos.some((c) => R.roleOf(c) === r.id)).map((r) => r.id) : [];
  const RANK = { open: 0, narrowing: 1, closed: 2, pending: 3 };
  const F = { sector: "" };
  const sort = { key: "company", dir: "asc" };
  const pill = (level, label) => `<span class="pill ${esc(level || "pending")}">${esc(label || STATUS_LABEL[level] || level || "Being verified")}</span>`;
  const cols = [
    { key: "company", label: "Company", sortValue: (c) => c.name.toLowerCase(), render: (c) => `<strong>${esc(c.name)}</strong><div class="ticker">${esc(c.ticker)}</div>${realTicker(c.ticker) ? `<button type="button" class="linklike" data-co="${esc(realTicker(c.ticker))}">Full profile</button>` : ""}` },
    ...(roleIds.length ? [{ key: "role", label: "Role in AI", render: (c) => esc(R.label(R.roleOf(c))) }] : []),
    { key: "route", label: "Can shareholders act here?", say: ["most open first", "least open first"], sortValue: (c) => RANK[c.route_status || "pending"], render: (c) => pill(c.route_status, ACT_LABEL[c.route_status || "pending"]) },
    ...matrixCols.map((k) => ({ key: "m:" + k, label: k, sortValue: (c) => RANK[((c.matrix || {})[k] || {}).level || "pending"] ?? 9,
      render: (c) => { const v = (c.matrix || {})[k]; return v ? `${pill(v.level, v.label)}${src(v.url)}<div class="ticker">${esc(v.note || "")}</div>` : `<span class="unverified">source pending</span>`; } })),
  ];
  // The per-company detail blocks were cut (module audit, 2026-11-27): each repeated One company in full. The
  // comparison table stays; each row links to that company's full profile.
  el.innerHTML = `
    <h2>Shareholders' rights</h2>
    <p class="intro">What shareholders can do at each company: file proposals (including if the SEC rescinds Rule 14a-8), vote against directors, and how much a controlling holder decides. From bylaws, state of incorporation and share structure. This site's reading, not a legal opinion.</p>
    ${roleIds.length ? `<div class="net-controls"><select id="rights-sector" aria-label="Main role in AI"><option value="">All roles</option>${roleIds.map((r) => `<option value="${esc(r)}">${esc(R.label(r))}</option>`).join("")}</select></div>` : ""}
    <p class="count-line" id="rights-count" aria-live="polite"></p>
    <div class="table-wrap" id="rights-table"></div>
    ${DATA.site && DATA.site.status_key ? `<p class="note">${esc(DATA.site.status_key)}</p>` : ""}`;
  const draw = () => {
    const rows = cos.filter((c) => !F.sector || (R && R.roleOf(c) === F.sector));
    const box = document.getElementById("rights-table");
    box.innerHTML = sortableTable(cols, rows, sort);
    wireSort(box, sort, draw);
    document.getElementById("rights-count").textContent = `${plural(rows.length, "company", "companies")}${F.sector ? ` in ${window.lowFirst(R.label(F.sector))}` : `: those covered by the US shareholder-proposal rule. The other ${(DATA.companies || []).length - cos.length} with a profile on this site are private, listed outside the US, foreign issuers or not yet researched`}.`;
    wireCompanyLinks(box);
  };
  const s = document.getElementById("rights-sector");
  if (s) s.addEventListener("change", (e) => { F.sector = e.target.value; draw(); });
  draw();
}

// ---------- People ----------
function renderPeople() {
  const listed = (DATA.people && DATA.people.people) || [];
  // People who added themselves when posting on Map your engagement (engage.js) join the list.
  let people = listed;
  window.peopleRefresh = () => { people = listed.concat(window.POSTED_PEOPLE ? window.POSTED_PEOPLE() : []); if (document.getElementById("people-table")) draw(); };
  const el = document.getElementById("tab-people");
  const sort = { key: "name", dir: "asc" };
  let q = "", who = "all";
  const cols = [
    { key: "name", label: "Name", sortValue: (p) => (p.posted && sort.dir === "asc" ? " " : "") + p.name.toLowerCase(), render: (p) => `<strong>${esc(p.name)}</strong>${p.posted ? ` <span class="pill open">Open to meeting</span>` : ""}` },
    { key: "org", label: "Investor or group", sortValue: (p) => (p.org_name || "").toLowerCase(), render: (p) => esc(p.org_name) },
    { key: "title", label: "Title", render: (p) => esc(p.title) },
    { key: "focus", label: "AI work", render: (p) => esc(p.ai_focus || "") },
    { key: "links", label: "Links", render: (p) => `${p.posted ? `<a href="${esc(p.profile_url)}" target="_blank" rel="noopener nofollow">Reach out</a><br>` : src(p.profile_url, "profile")}${p.ai_focus_source_url ? src(p.ai_focus_source_url, "AI work") : ""} ${p.posted ? `<a href="#mapeng">On the engagement map</a>` : `<button type="button" class="linklike" data-person="person-${esc(p.id)}">Show in network</button>`}` },
  ];
  el.innerHTML = `
    <h2>Heads of stewardship and engagement</h2>
    <p class="intro intro-line">Stewardship and engagement leads at investors and advocacy groups, each linked to a public profile.</p>
    <div class="seg" role="group" aria-label="Which people to show"><button type="button" data-who="all" aria-pressed="true">Everyone</button><button type="button" data-who="open" aria-pressed="false">Open to meeting</button></div>
    <p class="note" id="people-who"></p>
    <div class="net-controls"><input type="search" id="people-search" placeholder="Search ${listed.length} people by name, investor, group or AI work" aria-label="Search people"></div>
    <p class="visually-hidden" id="people-count" aria-live="polite"></p>
    <div class="table-wrap" id="people-table"></div>`;
  const draw = () => {
    const added = people.filter((p) => p.posted).length;
    document.getElementById("people-who").innerHTML = added
      ? `${plural(added, "person has", "people have")} added themselves as open to meeting, listed first. Everyone else is here from public sources, and may not use this site.`
      : `No one has added themselves as open to meeting yet. <a href="#planner">Plan an engagement</a>, post it, and choose "Let other investors reach you". Everyone listed here is from public sources, and may not use this site.`;
    const rows = people.filter((p) => (who === "all" || p.posted) && (!q || [p.name, p.org_name, p.title, p.ai_focus].join(" ").toLowerCase().includes(q)));
    const box = document.getElementById("people-table");
    // Like the investor and company profiles, the tab opens on its search box alone; the table appears once you
    // search or ask for people open to meeting (user feedback, 2026-12-14: "just a search box … no list underneath").
    if (!q && who === "all") {
      box.innerHTML = "";
      box.hidden = true;
      document.getElementById("people-count").textContent = "";
      return;
    }
    box.hidden = false;
    box.innerHTML = sortableTable(cols, rows, sort);
    wireSort(box, sort, draw);
    document.getElementById("people-count").textContent = `${plural(rows.length, "person", "people")}${q || who !== "all" ? ` of ${people.length}` : ""}.`;
    box.querySelectorAll("[data-person]").forEach((b) => b.addEventListener("click", () => {
      showTab("network");
      setTimeout(() => window.focusNetworkNode(b.dataset.person), 400);
    }));
  };
  el.querySelectorAll("[data-who]").forEach((b) => b.addEventListener("click", () => {
    who = b.dataset.who;
    el.querySelectorAll("[data-who]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    draw();
  }));
  draw();
  document.getElementById("people-search").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); draw(); });
}

// ---------- New filings ----------

// ---------- Start here: Overview ----------
// What an analyst can act on now (ballots out, open filing deadlines, this week's SEC finds), three findings
// from the data with their basis, and what each section of the site is for.
// ---------- About: the cover page ----------
// What the site is for, who uses it, what each section answers, and the rules it keeps (PRODUCT.md). Counts come
// from the data so they stay current.
// About is written into index.html (principles, intention and sources), so it paints at once and needs no data.
// Every site cited (owner, 2026-11-30: "include any site that you have pulled from"): data/sources.json, built weekly
// from every web address in data/, read the first time the fold opens.
function renderAbout() {
  const f = document.getElementById("fold-cited"), box = document.getElementById("ab-cited");
  if (!f || !box || f.dataset.wired) return;
  f.dataset.wired = "1";
  f.addEventListener("toggle", async () => {
    if (!f.open || box.dataset.built) return;
    box.dataset.built = "1";
    box.innerHTML = `<p class="status-note">Loading…</p>`;
    try {
      const d = await (await fetch("data/sources.json")).json();
      const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
      const disc = (d.discovery || []).map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a> <span class="ticker">${esc(x.used_for)}</span></li>`).join("");
      box.innerHTML = `${disc ? `<h4>Used to find records</h4><p class="note">Overview pages that pointed to records; each record cites its own source.</p><ul class="ab-disc">${disc}</ul>` : ""}
        <h4>Cited on records: ${d.sites.length.toLocaleString("en-US")} sites, ${d.total_pages.toLocaleString("en-US")} pages</h4>
        <p class="note">Each site with the number of its pages cited, most cited first.</p>
        <ul class="ab-cited">${d.sites.map((x) => `<li>${esc(x.site)} <span class="ticker">${x.pages}</span></li>`).join("")}</ul>`;
    } catch (e) { box.innerHTML = `<p class="status-note">The list of sources did not load.</p>`; }
  });
}

// Upcoming deadlines (was a view of Plan and test) moved into Upcoming ballots and deadlines (owner, 2026-12-10:
// one place for what is coming up); #start opens it.

// ---------- Sections and views (WAI-ARIA tabs pattern: arrow keys, Home/End, roving tabindex) ----------
// Six sections in the order of an engagement cycle, each holding one or more views (index.html). Every view
// keeps its own address (#feed, #network, ...), so old links and the tests open the right place.
// Old addresses for views that were renamed or folded into another view.
const TAB_ALIASES = { start: "upcoming", tracker: "feed", votes: "feed", outcomes: "feed", parnassus: "company", rights: "company", companies: "company", asks: "topics", "listed-labs": "topics", effects: "topics", why: "causality", "weigh-in": "upcoming", water: "upcoming", overview: "start", new: "upcoming" };
const lastView = {}; // per section, the view last open in it
let prevView = "";
// Tab switches crossfade with the View Transitions API (motion brief stage 7) where the browser has it, except
// under reduced motion, on the first paint, and in automated test browsers (navigator.webdriver), where the
// switch must be synchronous.
let tabsReady = false;
let siteReady = false; // set once main() has drawn every view (the siteready event)
let historyReady = false;
function showTab(name, focus = false) {
  const vt = tabsReady && document.startViewTransition && !navigator.webdriver && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  tabsReady = true;
  if (vt) {
    // A quick second tab change skips the first transition; that rejection is expected, so it is caught here.
    const t = document.startViewTransition(() => applyTab(name, focus));
    [t.ready, t.finished, t.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
  }
  else applyTab(name, focus);
}
function applyTab(name, focus = false) {
  // The tracker is now a view of All AI proposals (owner, 2026-11-27: one page, different ways of viewing the data).
  if (name === "tracker") { window.feedWant = "grid"; if (window.feedView) window.feedView("grid"); }
  // Views folded into another one (owner, 2026-11-27: fewer tabs): open the fold and bring it into view.
  const fold = document.getElementById("fold-" + name);
  // The jump waits until the views above it have drawn (siteready), so the fold isn't pushed down after landing on it.
  if (fold && fold.tagName === "DETAILS") {
    // A fold inside another fold (Labs you can file at, inside the safety asks) opens its parents too.
    setTimeout(() => { for (let d = fold; d; d = d.parentElement && d.parentElement.closest("details.fold")) d.open = true; }, 0);
    const land = () => setTimeout(() => fold.scrollIntoView({ block: "start" }), 0);
    if (siteReady) land();
    else document.addEventListener("siteready", land, { once: true });
  }
  name = TAB_ALIASES[name] || name;
  if (name === "network" && !historyReady) {
    const q = new URLSearchParams(location.search);
    if (q.get("graph") === "proposals" || (q.get("lens") === "policy" && q.get("graph") !== "connections")) name = "proposals";
  }
  let panel = document.getElementById("tab-" + name);
  if (!name || !panel || !panel.dataset.group) { name = "about"; panel = document.getElementById("tab-about"); }
  const group = panel.dataset.group;
  lastView[group] = name;
  if (window.NETMARK) window.NETMARK.visit(name);
  const groupBtns = [...document.querySelectorAll('.tabs [role="tab"][data-group]')];
  groupBtns.forEach((b) => {
    const on = b.dataset.group === group;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus === "group") b.focus();
  });
  document.querySelectorAll(".group").forEach((g) => { g.hidden = g.id !== "grp-" + group; });
  // The data: the menu stays, the rest of the window is the black figure, loaded the first time it is opened.
  document.documentElement.classList.toggle("on-data", group === "data");
  if (group === "data") {
    const frame = document.getElementById("data-frame");
    if (!frame.src) frame.src = frame.dataset.src;
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  document.querySelectorAll(`#grp-${group} [role="tab"][data-tab]`).forEach((b) => {
    const on = b.dataset.tab === name;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus === true) b.focus();
  });
  // Network and Proposals are two sections showing one graph in two views (owner, 2026-11-27): the graph's section
  // moves to whichever is open, and the section sets the view.
  // Map your engagement (owner, 2026-12-10) shows the same graph, in the Proposals view, under its posting form.
  const shown = name === "proposals" || name === "mapeng" ? "network" : name;
  const net = document.getElementById("tab-network");
  if (name === "proposals") document.getElementById("tab-proposals").after(net);
  else if (name === "mapeng") document.getElementById("tab-mapeng").after(net);
  else if (name === "network") document.getElementById("tab-people").before(net);
  document.querySelectorAll(".panel").forEach((p) => { p.hidden = p.id !== "tab-" + shown && !(name === "mapeng" && p.id === "tab-mapeng"); });
  if (window.netMode && (name === "proposals" || name === "network" || name === "mapeng")) window.netMode(name === "network" ? "connections" : "proposals");
  if (net) net.classList.toggle("map-only", name === "mapeng"); // the engagement map shows the graph alone
  if (window.netPostedFocus && (name === "proposals" || name === "network" || name === "mapeng")) window.netPostedFocus(name === "mapeng");
  if (window.ENGAGE) { if (name === "mapeng") window.ENGAGE.render(); else window.ENGAGE.leave(); }
  // Plan an engagement ends with its own Next link, so the section's "Next: Visual lab" hides there (owner, 2026-12-10).
  const planNext = document.querySelector("#grp-plan > .next-section");
  if (planNext) planNext.hidden = name === "planner";
  // People who added themselves on Map your engagement: fetched only when People is opened.
  if (name === "people" && window.ENGAGE && window.peopleRefresh) window.ENGAGE.load().then(() => window.peopleRefresh());
  // A later visit to either graph page starts clear; the first view of a visit keeps what its link asked for.
  if (historyReady && !following && (name === "proposals" || name === "network" || name === "mapeng") && window.netReset) window.netReset();
  if (historyReady && !openingCompany && name === "company") resetCompany();
  prevView = name;
  const stuck = document.getElementById("sticky-page");
  const gBtn = groupBtns.find((b) => b.dataset.group === group);
  const vBtn = document.querySelector(`#grp-${group} [role="tab"][data-tab="${name}"]`);
  // A section with one view has no view tab: keep focus on the section tab so it never drops to the page.
  if (focus === true && !vBtn && gBtn) gBtn.focus();
  // Phones: the view tabs scroll sideways; bring the open one into sight.
  if (vBtn && vBtn.parentElement && vBtn.parentElement.scrollWidth > vBtn.parentElement.clientWidth) vBtn.parentElement.scrollLeft = Math.max(0, vBtn.offsetLeft - 16);
  if (stuck && gBtn) stuck.textContent = gBtn.textContent + (vBtn ? ` · ${vBtn.textContent}` : "");
  // A view opened from the page adds a history entry, so the browser's Back button returns to the previous view;
  // the first view of a visit replaces (no empty step), and Back/Forward arrive with the hash already set.
  try {
    if (location.hash.slice(1) !== name) {
      if (historyReady) window.history.pushState(null, "", "#" + name);
      else window.history.replaceState(null, "", "#" + name);
    }
  } catch (e) {}
  historyReady = true;
  // Motion stage 2 (motion.js): the newly shown page's heading reveals line by line.
  document.dispatchEvent(new CustomEvent("tabshown", { detail: { panel } }));
}
window.showTab = showTab;
// Header art (owner, 2026-11-27: "have the graphic scroll up past the title so that the title goes over it"): the
// title drifts down more slowly than the page scrolls, so the ridges pass up behind it.
// The section menu spreads along the mountain and ends under the summit (owner, 2026-11-28): index.html sets it
// before the first paint (window.spreadTabs), so the tabs don't shift sideways once this script runs.
function setupHeaderArt() {
  const title = document.querySelector(".site-header .wrap");
  if (!title || !document.querySelector(".hdr-art") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let raf = 0;
  const move = () => {
    raf = 0;
    const y = Math.min(window.scrollY, 260);
    title.style.transform = y ? `translateY(${(y * 0.6).toFixed(1)}px)` : "";
  };
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(move); }, { passive: true });
  move();
}
function setupTabs() {
  // The page title joins the sticky tab bar once the site header has scrolled out of view.
  const head = document.querySelector(".site-header"), nav = document.querySelector(".tabs");
  if (head && nav && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => nav.classList.toggle("is-stuck", !e.isIntersecting)).observe(head);
  }
  if (nav) {
    // The tab rows used to tuck away on scroll down; since the six-section restructure the bar is one row, so it
    // simply stays (the tuck also fought with scroll-into-view and made the bar jitter).
    // Keep focused elements clear of the sticky bar (WCAG 2.4.11): scroll padding follows its real height.
    const setBar = () => document.documentElement.style.setProperty("--bar-h", nav.offsetHeight + "px");
    if ("ResizeObserver" in window) new ResizeObserver(setBar).observe(nav);
    setBar();
  }
  // Section tabs: open the view last used in that section, or its first view.
  const firstView = (g) => (document.querySelector(`#grp-${g} .panel`) || {}).id.slice(4);
  const groupBtns = [...document.querySelectorAll('.tabs [role="tab"][data-group]')];
  groupBtns.forEach((b, i) => {
    b.addEventListener("click", () => showTab(lastView[b.dataset.group] || firstView(b.dataset.group)));
    b.addEventListener("keydown", (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: groupBtns.length - 1 }[e.key];
      if (to == null) return;
      e.preventDefault();
      const g = groupBtns[(to + groupBtns.length) % groupBtns.length].dataset.group;
      showTab(lastView[g] || firstView(g), "group");
    });
  });
  // View tabs inside each section.
  document.querySelectorAll(".subtabs").forEach((row) => {
    const views = [...row.querySelectorAll('[role="tab"][data-tab]')];
    views.forEach((b, i) => {
      b.addEventListener("click", () => showTab(b.dataset.tab));
      b.addEventListener("keydown", (e) => {
        const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: views.length - 1 }[e.key];
        if (to == null) return;
        e.preventDefault();
        showTab(views[(to + views.length) % views.length].dataset.tab, true);
      });
    });
  });
  // In-page links such as href="#feed" (Start here) open their view.
  // Only a tab name (or an old alias) switches tabs; an in-page #anchor inside a tab just scrolls to its target.
  const isTabHash = (h) => !h || !!TAB_ALIASES[h] || !!(document.getElementById("tab-" + h) && document.getElementById("tab-" + h).dataset.group);
  const onHash = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (isTabHash(h)) { showTab(h, true); return; }
    const el = document.getElementById(h);
    if (el) el.scrollIntoView({ block: "start" });
  };
  window.addEventListener("hashchange", onHash);
  // pushState doesn't fire hashchange on Back/Forward in every browser; popstate covers it.
  window.addEventListener("popstate", onHash);
  showTab(location.hash.slice(1) || "about");
}

let following = false;
window.netTabFollow = (m) => {
  // Following the graph's own view change keeps its selection and filters (no reset).
  following = true;
  if (m === "proposals" && prevView === "network") showTab("proposals");
  else if (m === "connections" && prevView === "proposals") showTab("network");
  following = false;
};
// A folded view's section is hidden while its fold is closed, so views that draw when shown draw at full width.
document.addEventListener("toggle", (e) => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement) || !d.classList.contains("fold")) return;
  const b = d.querySelector(":scope > .fold-body");
  if (b) b.hidden = !d.open;
}, true);

// Resolves once d3 (loaded async from the CDN) is available, or after it fails, so the page never hangs.
function d3Ready() {
  if (typeof d3 !== "undefined") return Promise.resolve();
  const tag = document.getElementById("d3js");
  return new Promise((res) => { tag.addEventListener("load", res); tag.addEventListener("error", res); });
}

async function main() {
  setupHeaderArt();
  setupTabs();
  const PRELOADED = ["site", "companies", "upcoming", "proposals", "asks"]; // asks: the Proposals tab's category filter
  const load = async (f) => {
    try {
      // The published site's data addresses carry a content version (scripts/build.mjs adds ?v=), so the browser's
      // normal cache rules are safe there and a repeat visit makes no data requests. Unversioned (npm run dev), each
      // file is still revalidated so edits show up.
      const url = `data/${f}.json`;
      const r = await fetch(url, url.includes("?v=") ? {} : { cache: "no-cache" });
      DATA[f] = r.ok ? await r.json() : {};
    } catch (e) { DATA[f] = {}; }
  };
  // The first tabs need only four small files; draw them as soon as those arrive while the
  // larger files (the 300 KB relationship graph and the rest) keep loading in parallel.
  // The four are preloaded from index.html; the rest start once they're in, so they don't share the bandwidth.
  const FIRST = [...PRELOADED, "status_evidence"]; // status_evidence: small, and the Proposals tab shows it under each row
  renderAbout(); // draws before any data loads (only its scope list needs companies.json)
  await Promise.all(FIRST.map(load));
  const rest = Promise.all(FILES.filter((f) => !FIRST.includes(f)).map(load));
  if (!DATA.site || !DATA.site.last_updated) {
    document.querySelector("main").innerHTML = `<p class="coming">The data files did not load. If you opened this file directly, view it through GitHub Pages or a local server instead.</p>`;
    return;
  }
  // The masthead is the title alone (owner, 2026-12-14); dates are in "When each dataset was last checked".
  renderUpcoming();
  renderFeed();
  renderAbout(); // needs only companies.json, so it draws with the first data, before the rest loads
  renderRights();
  await rest;
  renderCompany();
  await d3Ready();
  // The Proposals chart may have been skipped if its tab opened before d3 arrived.
  const feed = document.getElementById("tab-feed");
  if (!feed.hidden) { delete feed.dataset.drawn; feed.hidden = true; feed.hidden = false; }
  // Primary value-chain tier per listed company, for the network's node types.
  window.companyTiers = new Map((DATA.companies || []).filter((c) => c.ticker && (c.tier || c.primary_tier)).map((c) => [c.ticker, c.tier || c.primary_tier]));
  // Company record for a graph node (by ticker, else by id without its co-/lab- prefix), for roles.js.
  {
    const byTicker = new Map((DATA.companies || []).filter((c) => c.ticker).map((c) => [c.ticker, c]));
    const byId = new Map((DATA.companies || []).map((c) => [c.id, c]));
    window.companyFor = (n) => (n.ticker && byTicker.get(n.ticker)) || byId.get(String(n.id).replace(/^(co|lab)-/, "")) || null;
  }
  // Inputs the network's lenses read (lenses.js): meetings with a ballot out, and Company lookup.
  window.LENS_CTX = {
    upcoming: (DATA.upcoming && DATA.upcoming.meetings) || [],
    disclaimer: (DATA.upcoming && DATA.upcoming.disclaimer) || "",
    proposals: (DATA.proposals && DATA.proposals.proposals) || [],
    companies: DATA.companies || [],
    fundVotes: DATA.fund_votes || null,
    asks: (DATA.asks && DATA.asks.asks) || [],
    coverage: DATA.coverage || null,
    causality: DATA.causality || null,
    categories: (DATA.asks && DATA.asks.categories) || [],
    hasCompany: (t) => companyEntries().some((e) => e.key === keyForTicker(t)),
    openCompany,
  };
  // network.json is the older relationship file, kept only as a fallback when graph.json has no nodes.
  if (!(DATA.graph && DATA.graph.nodes)) await load("network");
  const G = DATA.graph && DATA.graph.nodes ? DATA.graph : DATA.network;
  window.renderNetwork(G, (DATA.people || {}).people);
  window.renderPathways(DATA.pathways, G, {
    holdings: DATA.holdings || null,
    vcTies: (DATA.value_chain && DATA.value_chain.all_ties) || [],
  });
  window.renderCausality(DATA.causality);
  if (window.renderValueChain) window.renderValueChain(DATA.value_chain, DATA.companies, DATA.graph);
  window.renderScorecard(DATA.scorecard);
  window.renderVotes(DATA.fund_votes, DATA.proposals, DATA.pass_through_voting);
  renderPeople();
  if (window.renderPlanner) window.renderPlanner(DATA);
  if (window.renderSimulator) window.renderSimulator(DATA);
  if (window.renderBoard) window.renderBoard();
  if (window.renderAlignment) window.renderAlignment();
  if (window.renderTopics) window.renderTopics(DATA);
  if (window.renderProfiles) window.renderProfiles(DATA);
  siteReady = true;
  document.dispatchEvent(new Event("siteready"));
}
main();
