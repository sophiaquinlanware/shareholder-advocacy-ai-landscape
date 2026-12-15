// Lab pathways: routes to a frontier lab through the companies tied to it.
// Owner (2026-11-26): "I want leverage over Lab X. Which public companies are routes to it, what kind of pull
// does each one have, and can I act there this season?" Plan: docs/plans/2026-11-26-lab-routes.md.
// Lab first: a routes table for the chosen lab, then labs reached by company, the data's gaps, and the map
// (investors -> companies in the AI value chain -> frontier labs).
// Reads data/pathways.json (company-to-lab ties), data/graph.json (who filed at which company) and, through
// window.LENS_CTX, companies.json (rights, deadlines), proposals.json (AI proposals, support) and asks.json.
// Never claim: ties are routes, not pressure; related asks are this site's grouping, not advice.

(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Tie strength in words (owner, 2026-12-12: a bare 1-3 read as random numbers). Three bars show it at a glance.
  const STR = { 3: "Strong", 2: "Moderate", 1: "Weak" };
  const strWord = (n) => STR[n] || "Not rated";
  const strBadge = (n) => `<span class="pw-str pw-str-${STR[n] ? n : 0}"><span class="pw-bars" aria-hidden="true"><i></i><i></i><i></i></span>${strWord(n)}</span>`;
  const link = (url, label = "source") => url ? `<a class="src" href="${esc(url)}" target="_blank" rel="noopener">[${esc(label)}]</a>` : `<span class="unverified">source pending</span>`;
  const extLink = (url, text) => url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : `${esc(text)} <span class="unverified">source pending</span>`;
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888";
  const ctx = () => window.LENS_CTX || {};

  let S = null;

  // ---------- Tie groups and related asks (this site's reading) ----------
  const GROUPS = {
    owner: { label: "Owner", asks: ["ask-ai-oversight-reporting"] },
    major: { label: "Major shareholder", asks: ["ask-ai-oversight-reporting"] },
    board: { label: "Board seat or observer", asks: ["ask-ai-oversight-reporting"] },
    coinvestor: { label: "Co-investor", asks: ["ask-ai-oversight-reporting"] },
    compute: { label: "Compute", asks: ["ask-dc-climate-energy", "ask-dc-water", "ask-dc-siting-rights", "ask-customer-due-diligence"] },
    chips: { label: "Chips", asks: ["ask-customer-due-diligence"] },
    customer: { label: "Customer", asks: ["ask-ai-misinformation", "ask-child-safety", "ask-ai-bias", "ask-ai-training-data", "ask-targeted-ads-rights"] },
  };
  // Precedence when a company has several ties to one lab: the row takes the first group in this order.
  const GROUP_ORDER = ["owner", "major", "board", "compute", "chips", "coinvestor", "customer"];
  function groupOf(t) {
    if (t.type === "parent company") return "owner";
    if (t.type === "board seat or observer") return "board";
    if (t.type === "equity stake") return (t.strength || 0) >= 3 ? "major" : "coinvestor";
    if (t.type === "cloud/compute provider") return "compute";
    if (t.type === "chip supplier") return "chips";
    return "customer"; // distribution partner; revenue share/commercial agreement
  }

  // ---------- Joins ----------
  const tickersOf = (pc) => String(pc.ticker || "").split(/\s*\/\s*/).filter(Boolean);
  function recordFor(pc) {
    const list = ctx().companies || [];
    const ts = tickersOf(pc);
    return list.find((c) => ts.includes(c.ticker)) || null;
  }
  // proposals.json covers AI proposals at the companies subject to US proxy rules, meetings from 2023.
  const inProposalScope = (rec) => !!rec && rec.shareholder_route === "US proxy rules apply";
  const proposalsAt = (pc) => { const ts = tickersOf(pc); return (ctx().proposals || []).filter((p) => ts.includes(p.company)); };

  // Who filed AI proposals at which company, from the shared graph (exempt solicitations are not filings).
  const FILED = new Set(["lead filer", "co-filer", "filed (named in proxy)"]);
  function investorLinks(G) {
    if (!G || !G.nodes) return [];
    const byId = new Map(G.nodes.map((n) => [n.id, n]));
    const pairs = new Map();
    for (const e of G.edges) {
      const o = byId.get(e.source), p = byId.get(e.target);
      if (!o || !p || !["investor", "coalition"].includes(o.type) || p.type !== "proposal" || !FILED.has(e.type)) continue;
      const key = o.id + "|" + p.company;
      if (!pairs.has(key)) pairs.set(key, { org: { id: o.id, name: o.label }, ticker: p.company, proposals: [] });
      pairs.get(key).proposals.push({ ...p, title: p.label, relation: e.type, edge_source: e.source_url });
    }
    return [...pairs.values()];
  }
  const filersAt = (pc) => { const ts = tickersOf(pc); return S.inv.filter((p) => ts.includes(p.ticker)); };

  function deadlineOf(rec) {
    if (!rec || !rec.next_proposal_deadline) return null;
    // deadlineInfo returns null once the date has passed.
    const d = window.RULES && window.RULES.deadlineInfo ? window.RULES.deadlineInfo(rec) : null;
    const days = d && d.days >= 0 ? d.days : null;
    return { date: rec.next_proposal_deadline.slice(0, 10), days, open: days != null, source: rec.next_proposal_deadline_source || null };
  }

  // One row per company tied to the lab.
  function routesFor(labId) {
    const ties = S.data.ties.filter((t) => t.to === labId);
    const byCo = new Map();
    ties.forEach((t) => { if (!byCo.has(t.from)) byCo.set(t.from, []); byCo.get(t.from).push(t); });
    const askLabel = new Map((ctx().asks || []).map((a) => [a.id, a.label]));
    return [...byCo.entries()].map(([id, ts]) => {
      const pc = S.data.public_companies.find((c) => c.id === id) || { id, name: id, ticker: "" };
      ts.sort((a, b) => (b.strength || 0) - (a.strength || 0));
      const rec = recordFor(pc);
      const props = proposalsAt(pc);
      const groups = [...new Set(ts.map(groupOf))].sort((a, b) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b));
      const askIds = [...new Set(groups.flatMap((g) => GROUPS[g].asks))];
      const related = askIds.map((a) => ({ id: a, label: askLabel.get(a) || a, n: props.filter((p) => p.ask_id === a).length }));
      const other = props.filter((p) => !askIds.includes(p.ask_id));
      const voted = props.filter((p) => askIds.includes(p.ask_id) && p.support_pct != null)
        .sort((a, b) => String(b.meeting_date || b.year).localeCompare(String(a.meeting_date || a.year)));
      return { pc, ties: ts, strength: ts[0].strength || 0, groups, other, inScope: inProposalScope(rec), rec, deadline: deadlineOf(rec), props, filers: filersAt(pc), related, voted };
    });
  }

  // ---------- Shell ----------
  function shell(el, data) {
    const labs = data.labs.map((l) => `<button type="button" class="chip" data-lab="${esc(l.id)}" aria-pressed="false">${esc(l.name)}</button>`).join("");
    const cos = byTier(data.public_companies).map((c) => `<label class="chip"><input type="checkbox" value="${esc(c.id)}"> ${esc(c.name)}${tierOf(c)[1] ? `<span class="ticker"> · ${esc(tierOf(c)[1])}</span>` : ""}</label>`).join("");
    el.innerHTML = `
      <h2>Routes to a frontier lab</h2>
      <p class="intro">Most frontier labs are private or controlled by their founders, so shareholders cannot file proposals at them. Shareholders can file proposals at the listed companies that own, invest in, supply or sell the products of each lab. This page lists those companies for each lab, drawing on ${data.ties.length} sourced ties between ${data.public_companies.length} companies and ${data.labs.length} labs, and shows the shareholder rights, filing deadlines and past filers at each company.</p>
      <ol class="pw-how" aria-label="How to read this page">
        <li>Choose a lab.</li>
        <li>Review the companies tied to it, and how strongly.</li>
        <li>Check where a proposal can be filed now, and who has filed there.</li>
        <li>See which asset managers hold the largest stakes.</li>
      </ol>
      <p class="pw-label" id="pw-labs-h">Lab</p>
      <div class="chips" role="group" aria-labelledby="pw-labs-h">${labs}</div>
      <div id="pw-lab-about" class="pw-about"></div>
      <div id="pw-direct"></div>
      <div id="pw-engaged"></div>
      <p class="status-note" id="pw-pick">Choose a lab above to see the companies tied to it.</p>
      <h3 class="sub-h pw-needs-lab" id="pw-routes-h" tabindex="-1" hidden>Routes</h3>
      <p class="count-line pw-needs-lab" id="pw-status" role="status" hidden></p>
      <div class="table-wrap pw-routes pw-needs-lab" id="pw-routes" tabindex="0" role="region" aria-labelledby="pw-routes-h" hidden></div>
      <p class="note pw-note pw-needs-lab" hidden>Tie groups, strength and related asks are this site's reading, not disclosed figures or advice. Owner: parent company. Major shareholder: an equity stake rated strong. Board seat or observer: a board seat or observer role. Compute: cloud or compute provider. Chips: chip supplier. Co-investor: an equity stake rated moderate or weak. Customer: distribution partner or commercial agreement. A company with several ties is sorted by its strongest. Related asks are the recurring asks (All proposals) grouped with each tie type; the count is AI proposals already filed at that company under each.</p>
      <div id="pw-findings"></div>
      <div id="pw-shared"></div>
      <div id="pw-twostep"></div>
      <div id="pw-holders"></div>
      <!-- Module audit (2026-11-27): the "Labs reached, by company" chart and the companies → labs map were cut; both
           repeated the AI value chain map and the routes table above. The tie data's gaps are a methods note. -->
      <div id="pw-panel" class="pw-panel"></div>
      <details class="pw-method"><summary>Method note: gaps in the tie data</summary>
        <ul class="pw-gaps">${(data.gaps || []).map((g) => `<li>${esc(g)}</li>`).join("") || "<li>None listed.</li>"}</ul>
      </details>
      <details class="pw-all"><summary>All ties (${data.ties.length})</summary>
        <p class="count-line" id="pw-count"></p>
        <div class="table-wrap" id="pw-ties"></div>
      </details>`;
  }

  // ---------- Routes table ----------
  const sortState = { key: "default", dir: "desc" };
  const defaultSort = (a, b) => b.strength - a.strength
    || (b.deadline && b.deadline.open ? 1 : 0) - (a.deadline && a.deadline.open ? 1 : 0)
    || (a.deadline && a.deadline.open ? a.deadline.days : 1e9) - (b.deadline && b.deadline.open ? b.deadline.days : 1e9)
    || a.pc.name.localeCompare(b.pc.name);

  function cellCompany(r) {
    const role = tierOf(r.pc)[1];
    const has = r.rec && ctx().hasCompany && ctx().hasCompany(r.rec.ticker);
    const name = has ? `<button type="button" class="linklike" data-open-co="${esc(r.rec.ticker)}">${esc(r.pc.name)}</button>` : `<strong>${esc(r.pc.name)}</strong>`;
    // Name on its own line, then ticker and role together on one grey line, the same for every company (owner, 2026-12-09).
    const meta = [r.pc.ticker, role].filter(Boolean).map(esc).join(" · ");
    return `${name}${meta ? `<span class="pw-co-meta">${meta}</span>` : ""}`;
  }
  // Tie text the data marks as reported or unverified keeps that flag next to the group.
  const flagged = (t) => /unverified|reported/i.test(t.description || "");
  // Links the data's own gaps list says to recheck (pathways.json gaps 5 and 8).
  const RECHECK_LABS = new Set(["msai", "amazon-agi", "msl"]);
  const RECHECK_TIES = new Set(["aapl|openai", "googl|openai|cloud/compute provider"]);
  const recheck = (t) => RECHECK_TIES.has(`${t.from}|${t.to}`) || RECHECK_TIES.has(`${t.from}|${t.to}|${t.type}`);
  const recheckTag = ` <span class="pw-flag">URL to recheck (see gaps)</span>`;
  // Tie and strength in one cell (owner, 2026-12-12: "make this whole visual more readable"): each tie reads as its
  // group and strength badge, then what it is, then why it is rated that way, with one source link.
  const cellTie = (r) => r.ties.map((t) => `<div class="pw-tie"><div class="pw-tie-h"><strong>${esc(GROUPS[groupOf(t)].label)}</strong>${strBadge(t.strength)}</div>`
    + `<p>${esc(t.type[0].toUpperCase() + t.type.slice(1))}${t.as_of ? `, as of ${esc(window.DATES.long(t.as_of))}` : ""}.${flagged(t) ? ` <span class="pw-flag">reported or unverified</span>` : ""} ${esc(t.description || "")} ${link(t.source_url)}${recheck(t) ? recheckTag : ""}</p>`
    + `${t.strength_reason ? `<p class="pw-sub">Why ${esc(strWord(t.strength).toLowerCase())}: ${esc(lowFirstSafe(t.strength_reason))}</p>` : ""}</div>`).join("");
  const lowFirstSafe = (x) => (typeof window.lowFirst === "function" ? window.lowFirst(x) : x);
  // The deadline first, as a status, then its date; the proxy route sits under it in grey.
  function cellRights(r) {
    if (!r.rec) return `<span class="unverified">not tracked here</span>`;
    const route = `<span class="pw-sub">${esc(r.rec.shareholder_route || "Route not recorded")} ${link(r.rec.route_source_url || (r.rec.threshold && r.rec.threshold.url))}</span>`;
    const d = r.deadline;
    if (!d) return `<span class="pw-dl">No deadline on record</span>${route}`;
    const status = d.open ? `<span class="pw-dl pw-dl-open">Open: ${d.days} day${d.days === 1 ? "" : "s"} left</span>` : `<span class="pw-dl">Deadline passed</span>`;
    return `${status}<span class="pw-line">${esc(window.DATES.long(d.date))} ${link(d.source)}</span>${route}`;
  }
  function cellFilers(r) {
    if (!r.inScope) return `<span class="unverified">not tracked here (AI proposals are tracked at companies under US proxy rules)</span>`;
    if (!r.props.length) return `<strong class="pw-none">No AI proposals filed here yet</strong><br><span class="ticker">in this site's records (meetings since 2023)</span>`;
    const names = r.filers.map((f) => {
      const p = f.proposals[0];
      const k = f.proposals.length;
      return `${extLink(p.edge_source || p.source_url, f.org.name)}${k > 1 ? ` <span class="ticker">(${k} filings)</span>` : ""}`;
    });
    const n = r.props.length;
    const lead = `${n} AI proposal${n === 1 ? "" : "s"} on record`;
    // Long lists fold after four names, so a row stays readable.
    const list = names.length > 4 ? `${names.slice(0, 4).join(", ")} <details class="pw-more"><summary>${names.length - 4} more</summary>${names.slice(4).join(", ")}</details>` : names.join(", ");
    return names.length ? `<span class="pw-line"><strong>${names.length} filer${names.length === 1 ? "" : "s"}</strong>, ${lead.replace(" on record", "")}</span>${list}` : `${lead}; no filer named in the data`;
  }
  const cellAsks = (r) => {
    const n = (k) => (r.inScope ? ` <span class="ticker">(${k} filed here)</span>` : "");
    // Two folds of the same shape (owner, 2026-12-09: "consistency where you either have bullets or not"): each
    // summary line has no bullet, and each opens to a bulleted list.
    const other = r.inScope && r.other.length ? `<details class="pw-more pw-asks-d"><summary>Other AI proposals here (${r.other.length})</summary><ul class="pw-asks">${r.other.map((p) => `<li>${extLink(p.proxy_url, `${p.title} (${p.year})`)}</li>`).join("")}</ul></details>` : "";
    const filed = r.related.reduce((t, a) => t + a.n, 0);
    const head = `${r.related.length} related ask${r.related.length === 1 ? "" : "s"}${r.inScope ? `, ${filed} proposal${filed === 1 ? "" : "s"} filed here` : ""}`;
    return `<details class="pw-more pw-asks-d"><summary>${head}</summary><ul class="pw-asks">${r.related.map((a) => `<li>${esc(a.label)}${n(a.n)}</li>`).join("")}</ul></details>${other}`;
  };
  // Dual-class at company level: any proposal at that company whose support note says so.
  const isDualNote = (p) => /dual|multi-class|class b/i.test(p.support_note || "") && !/single class/i.test(p.support_note || "");
  const isDual = (p) => (ctx().proposals || []).some((q) => q.company === p.company && isDualNote(q));
  function cellSupport(r) {
    if (!r.inScope) return `<span class="unverified">not tracked here</span>`;
    if (!r.voted.length) return r.related.some((a) => a.n) ? "no vote on record" : "none under related asks";
    const p = r.voted[0];
    const src = p.results_url ? link(p.results_url, "results") : `${link(p.proxy_url, "proxy")} <span class="unverified">results source pending</span>`;
    const more = r.voted.length > 1 ? `<span class="pw-sub">Latest of ${r.voted.length} votes</span>` : "";
    return `<span class="pw-line"><span class="pw-big">${esc(p.support_pct.toFixed(1))}%</span> in ${esc(p.year)}${isDual(p) ? " <span class=\"pw-flag\">dual-class</span>" : ""}</span><span class="pw-line">${esc(p.title)} ${src}</span>${more}`;
  }

  const COLS = [
    { key: "company", label: "Company", say: ["company, A to Z", "company, Z to A"], first: "asc", sortValue: (r) => r.pc.name.toLowerCase(), render: cellCompany },
    { key: "tie", label: "Ties and strength", say: ["strength, weakest first", "strength, strongest first"], first: "desc", sortValue: (r) => r.strength, render: cellTie },
    { key: "deadline", label: "Next filing deadline", say: ["deadline, latest first", "deadline, soonest first"], first: "desc", sortValue: (r) => (r.deadline && r.deadline.open ? -r.deadline.days : -1e9), render: cellRights },
    { key: "filers", label: "Filers of AI proposals here", say: ["filers, fewest first", "filers, most first"], first: "desc", sortValue: (r) => r.filers.length * 1000 + r.props.length, render: cellFilers },
    { key: "asks", label: "Related asks", render: cellAsks },
    { key: "support", label: "Latest support for a related ask", say: ["past support, lowest first", "past support, highest first"], first: "desc", sortValue: (r) => (r.voted[0] ? r.voted[0].support_pct : -1), render: cellSupport },
  ];

  function routesTable() {
    const box = document.getElementById("pw-routes");
    const lab = S.data.labs.find((l) => l.id === S.lab);
    let rows = routesFor(S.lab);
    if (sortState.key === "default") rows = rows.sort(defaultSort);
    const st = sortState.key === "default" ? { key: "", dir: "desc" } : sortState;
    const html = typeof sortableTable === "function" ? sortableTable(COLS, rows, st, (r) => `data-co="${esc(r.pc.id)}"`) : "";
    box.innerHTML = html.replaceAll(' aria-sort="none"', "").replace("<table>", `<table class="pw-routes-t"><caption class="visually-hidden">Routes to ${esc(lab.name)}: companies tied to it, sorted ${sortState.key === "default" ? "by strongest tie, then open deadline" : "by " + esc((COLS.find((c) => c.key === sortState.key) || {}).label || "")}</caption>`);
    // Each column starts in its natural direction; a second click flips it. The status keeps the count.
    box.querySelectorAll(".th-sort").forEach((b) => b.addEventListener("click", () => {
      const c = COLS.find((x) => x.key === b.dataset.sort);
      sortState.dir = sortState.key === c.key ? (sortState.dir === "asc" ? "desc" : "asc") : c.first;
      sortState.key = c.key;
      routesTable();
      document.getElementById("pw-status").textContent = `${S.summary} Sorted by ${c.say[sortState.dir === "asc" ? 0 : 1]}.`;
      const again = box.querySelector(`.th-sort[data-sort="${c.key}"]`);
      if (again) again.focus({ preventScroll: true });
    }));
    box.querySelectorAll("[data-open-co]").forEach((b) => b.addEventListener("click", () => ctx().openCompany && ctx().openCompany(b.dataset.openCo)));
    // Phones: each cell carries its column name, so a row reads as a card.
    box.querySelectorAll("tbody tr").forEach((tr) => [...tr.children].forEach((td, i) => td.setAttribute("data-col", COLS[i] ? COLS[i].label : "")));
    balance();
    box.querySelectorAll("details").forEach((d) => d.addEventListener("toggle", () => spread(d)));
    return rows;
  }

  // Column widths follow what is in them (owner, 2026-12-11: "evenly spread ... so you don't see any white space"). A row
  // is as tall as its tallest cell, so width is handed out in small steps, each to the column that shortens the rows
  // most. A fold opens across the whole table, under its row (spread), so no column has to stretch for it.
  const COL_MIN = [104, 280, 150, 150, 130, 120];
  function textSize(td) {
    const c = td.cloneNode(true);
    c.querySelectorAll("details:not([open])").forEach((d) => [...d.childNodes].forEach((n) => { if (n.nodeName !== "SUMMARY") n.remove(); }));
    return c.textContent.trim().length;
  }
  function balance() {
    const box = document.getElementById("pw-routes"), table = box && box.querySelector(".pw-routes-t");
    if (!table || !box.clientWidth) return;
    const old = table.querySelector("colgroup");
    if (old) old.remove();
    if (matchMedia("(max-width: 640px)").matches) { table.style.width = ""; return; }
    const w = [...COL_MIN], total = Math.max(box.clientWidth, w.reduce((a, b) => a + b, 0));
    const rows = [...table.tBodies[0].rows].filter((r) => !r.classList.contains("pw-open")).map((r) => [...r.cells].map(textSize));
    for (let left = total - w.reduce((a, b) => a + b, 0); left > 0; left -= 6) {
      const gain = w.map(() => 0);
      rows.forEach((r) => { const i = r.reduce((m, n, j) => (n / w[j] > r[m] / w[m] ? j : m), 0); gain[i] += r[i] / (w[i] * w[i]); });
      w[gain.indexOf(Math.max(...gain))] += Math.min(6, left);
    }
    const g = document.createElement("colgroup");
    w.forEach((n) => { const c = document.createElement("col"); c.style.width = `${n}px`; g.append(c); });
    table.querySelector("caption").after(g);
    table.style.width = `${total}px`;
  }
  function spread(d) {
    if (d.panel) { d.append(...d.panel.firstChild.childNodes); d.panel.remove(); d.panel = null; }
    const tr = d.closest("tr");
    if (!d.open || !tr || matchMedia("(max-width: 640px)").matches) return;
    d.panel = document.createElement("tr");
    d.panel.className = "pw-open";
    const td = document.createElement("td");
    td.colSpan = COLS.length;
    td.append(...[...d.childNodes].filter((n) => n.nodeName !== "SUMMARY"));
    d.panel.append(td);
    tr.after(d.panel);
  }
  let seenW = 0;
  new ResizeObserver((es) => { const n = Math.round(es[0].contentRect.width); if (n && n !== seenW) { seenW = n; balance(); } }).observe(document.getElementById("tab-pathways") || document.body);

  function findings(rows, lab) {
    const none = rows.filter((r) => r.inScope && !r.props.length).sort((a, b) => a.pc.name.localeCompare(b.pc.name));
    const crowded = rows.filter((r) => r.filers.length).sort((a, b) => b.filers.length - a.filers.length || a.pc.name.localeCompare(b.pc.name)).slice(0, 3);
    const tracked = rows.filter((r) => r.inScope).length;
    const open = rows.filter((r) => r.deadline && r.deadline.open).sort((a, b) => a.deadline.days - b.deadline.days);
    document.getElementById("pw-findings").innerHTML = `
      <h3 class="sub-h">Findings for ${esc(lab.name)}</h3>
      <ul class="pw-findings">
        <li><strong>No AI proposals filed here yet</strong> (${none.length} of the ${tracked} tracked for proposals; meetings from 2023): ${none.map((r) => esc(r.pc.name)).join(", ") || "none"}.</li>
        <li><strong>Companies by number of filers on record</strong>: ${crowded.map((r) => `${esc(r.pc.name)} (${r.filers.length})`).join(", ") || "no named filers at these companies"}.</li>
        <li><strong>Filing deadline open</strong> (${open.length} of ${rows.length}): ${open.map((r) => `${esc(r.pc.name)} (${esc(window.DATES.long(r.deadline.date))}) ${link(r.deadline.source)}`).join(", ") || "none on record"}.</li>
      </ul>`;
    return { none, open };
  }

  // ---------- Two-step routes (queued by the owner, 2026-11-26) ----------
  // A company tied by a sourced value-chain tie to a company that is itself tied to the lab ("TSMC makes chips for
  // Nvidia, which holds equity in OpenAI"). Both ties are shown with their sources. Routes, not pressure.
  function twoStep(rows, lab) {
    const box = document.getElementById("pw-twostep");
    const recs = ctx().companies || [];
    const byId = new Map(recs.map((c) => [c.id, c]));
    const rowByTicker = new Map();
    rows.forEach((r) => tickersOf(r.pc).forEach((t) => rowByTicker.set(t, r)));
    const direct = new Set(rows.flatMap((r) => tickersOf(r.pc)));
    const out = [];
    for (const t of S.vcTies) {
      if (t.to_kind && t.to_kind !== "company") continue;
      const a = byId.get(t.from), b = byId.get(t.to);
      if (!a || !b || !b.ticker) continue;
      const r = rowByTicker.get(b.ticker);
      if (!r || (a.ticker && direct.has(a.ticker))) continue;
      out.push({ a, b, t, r });
    }
    if (!out.length) { box.innerHTML = ""; return; }
    out.sort((x, y) => x.a.name.localeCompare(y.a.name));
    box.innerHTML = `
      <h3 class="sub-h">Two-step routes to ${esc(lab.name)}</h3>
      <p class="count-line">${out.length} tie${out.length === 1 ? "" : "s"} from companies not tied to ${esc(lab.name)} directly to a company that is. Both ties are sourced.</p>
      <div class="table-wrap"><table><thead><tr><th scope="col">Company</th><th scope="col">Tie</th><th scope="col">Via</th><th scope="col">Tie to ${esc(lab.name)}</th></tr></thead><tbody>
      ${out.map(({ a, b, t, r }) => `<tr><td>${esc(a.name)}${a.ticker ? ` <span class="ticker">${esc(a.ticker)}</span>` : ""}</td><td>${esc(t.type)}${t.as_of ? `, as of ${esc(window.DATES.long(t.as_of))}` : ""} ${link(t.source_url)}</td><td>${esc(b.name)}</td><td>${r.ties.map((x) => `${esc(x.type)} ${link(x.source_url)}`).join("<br>")}</td></tr>`).join("")}
      </tbody></table></div>`;
  }

  // ---------- Holders of the route companies (queued by the owner, 2026-11-26) ----------
  // From data/holdings.json (latest Form 13F, and Norges Bank's own list): which investors hold shares in the
  // companies tied to this lab, and whether they have filed AI proposals there. Holdings, not influence.
  function holders(rows, lab) {
    const box = document.getElementById("pw-holders");
    const H = S.holdings;
    if (!H || !H.holdings || !H.holdings.length) { box.innerHTML = ""; return; }
    const inv = new Map((H.investors || []).map((i) => [i.id, i]));
    const byTicker = new Map();
    rows.forEach((r) => tickersOf(r.pc).forEach((t) => byTicker.set(t, r)));
    const per = new Map();
    for (const h of H.holdings) {
      const r = byTicker.get(h.company);
      if (!r) continue;
      if (!per.has(h.investor)) per.set(h.investor, []);
      per.get(h.investor).push({ h, r });
    }
    if (!per.size) { box.innerHTML = ""; return; }
    const usd = (v) => (v >= 1e12 ? `$${(v / 1e12).toFixed(2)}T` : v >= 1e9 ?`$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(0)}M` : `$${Math.round(v / 1e3)}K`);
    const filedAt = (id, r) => S.inv.some((p) => p.org.id === id && tickersOf(r.pc).includes(p.ticker));
    const list = [...per.entries()]
      .map(([id, hs]) => ({ id, i: inv.get(id) || { name: id }, hs, total: hs.reduce((t, x) => t + (x.h.value_usd || 0), 0) }))
      .sort((a, b) => b.total - a.total);
    const nCos = new Set([...per.values()].flat().map((x) => x.r.pc.id)).size;
    box.innerHTML = `
      <h3 class="sub-h">Investors holding the companies tied to ${esc(lab.name)}</h3>
      <p class="count-line">${list.length} investors with reported positions in ${nCos} of these companies, as of ${esc(H.as_of_quarter ? `the ${window.DATES.long(H.as_of_quarter)}` : "the latest filing")}. Positions come from each investor's latest Form 13F (Norges Bank: its own published list). A holding is not a vote or a filing.</p>
      <div class="table-wrap"><table><thead><tr><th scope="col">Investor</th><th scope="col" class="num">Value held</th><th scope="col">Companies held (value; share of the company where reported)</th><th scope="col">Filed AI proposals at these companies</th></tr></thead><tbody>
      ${list.map(({ id, i, hs, total }) => {
        const filed = hs.filter((x) => filedAt(id, x.r)).map((x) => x.r.pc.name);
        const held = [...hs].sort((a, b) => (b.h.value_usd || 0) - (a.h.value_usd || 0))
          .map((x) => `${esc(x.r.pc.name)} (${usd(x.h.value_usd || 0)}${x.h.ownership_pct != null ? `; ${esc(x.h.ownership_pct)}%` : ""})`).join(", ");
        return `<tr><td>${esc(i.name)} ${link(i.filing_url || (hs[0] && hs[0].h.source_url), "filing")}</td><td class="num">${usd(total)}</td><td>${held}</td><td>${filed.length ? esc(filed.join(", ")) : `<span class="ticker">none in this site's records</span>`}</td></tr>`;
      }).join("")}
      </tbody></table></div>`;
  }

  // Common ownership (data/holdings.json, data/pathways.json): the companies that own stakes in frontier labs, and the
  // share of each that the three largest index managers hold, from their latest Form 13F over the company's shares
  // outstanding. Owners of the chosen lab are marked. Holdings of record, not voting control or influence.
  const BIG3 = [["blackrock", "BlackRock", "var(--blue)"], ["vanguard", "Vanguard", "var(--blue-mid)"], ["state-street", "State Street", "var(--blue-light)"]];
  const OWN_TIES = new Set(["equity stake", "parent company"]);
  function sharedOwners(lab) {
    const box = document.getElementById("pw-shared");
    const H = S.holdings;
    if (!box) return;
    if (!H || !H.holdings) { box.innerHTML = ""; return; }
    const inv = new Map((H.investors || []).map((i) => [i.id, i]));
    const have = BIG3.filter(([id]) => H.holdings.some((h) => h.investor === id && h.ownership_pct != null));
    const labName = (id) => ((S.data.labs.find((l) => l.id === id) || {}).name || id).replace(/\s*\(.*\)/, "");
    const owners = new Map();
    S.data.ties.filter((t) => OWN_TIES.has(t.type)).forEach((t) => {
      const pc = S.data.public_companies.find((c) => c.id === t.from);
      if (!pc) return;
      if (!owners.has(pc.id)) owners.set(pc.id, { pc, labs: new Set(), parent: new Set() });
      owners.get(pc.id).labs.add(t.to);
      if (t.type === "parent company") owners.get(pc.id).parent.add(t.to);
    });
    const rows = [...owners.values()].map((o) => {
      const tic = tickersOf(o.pc);
      const seg = have.map(([id, name, col]) => {
        const h = H.holdings.find((x) => x.investor === id && tic.includes(x.company) && x.ownership_pct != null);
        return { id, name, col, pct: h ? h.ownership_pct : 0, h };
      });
      return { ...o, seg, total: seg.reduce((t, x) => t + x.pct, 0), mine: o.labs.has(lab.id), parentOf: [...o.parent], investsIn: [...o.labs].filter((l) => !o.parent.has(l)) };
    }).filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
    if (!rows.length || !have.length) { box.innerHTML = ""; return; }
    const max = Math.max(5, Math.ceil(Math.max(...rows.map((r) => r.total)) / 5) * 5);
    const periods = [...new Set(have.map(([id]) => (inv.get(id) || {}).report_period).filter(Boolean))].sort();
    const when = periods.length ? periods.map((p) => window.DATES ? window.DATES.long(p) : p).join(" and ") : "the latest filing";
    const nMine = rows.filter((r) => r.mine).length;
    const ticks = Array.from({ length: max / 5 + 1 }, (_, i) => i * 5);
    const bar = (r) => {
      let x = 0;
      return r.seg.map((g) => {
        const w = (g.pct / max) * 100;
        const out = `<span class="pw-so-seg" style="left:${x}%;width:${w}%;background:${g.col}" title="${esc(g.name)}: ${g.pct}% of ${esc(r.pc.name)}"></span>`;
        x += w;
        return out;
      }).join("");
    };
    box.innerHTML = `
      <h3 class="sub-h">Who holds the companies that own ${esc(labName(lab.id))} and other labs</h3>
      <figure class="fig pw-so" aria-labelledby="pw-so-t">
        <div class="fig-head"><p class="fig-title" id="pw-so-t">Share of each lab owner held by BlackRock, Vanguard and State Street</p>
        <p class="fig-sub">${rows.length} listed companies that are shareholders in a frontier lab (they invested in it) or its parent company. ${nMine} of them are shareholders in or the parent of ${esc(labName(lab.id))}, marked in orange. Each bar is the share of that company's own stock held by the three largest index managers, whose votes weigh heavily on any proposal filed there. Percent of shares outstanding, from 13F filings for ${esc(when)}.</p></div>
        <p class="chart-key">${have.map(([, name, col]) => `<span><span class="pw-so-sw" style="background:${col}"></span>${esc(name)}</span>`).join("")}<span><span class="pw-so-sw pw-so-sw-mine"></span>Shareholder in, or parent of, ${esc(labName(lab.id))}</span></p>
        <ol class="pw-so-rows">
          ${rows.map((r) => `<li class="pw-so-row${r.mine ? " mine" : ""}">
            <span class="pw-so-name">${esc(r.pc.name)}${r.parentOf.length ? `<span class="ticker">Parent of ${r.parentOf.map(labName).map(esc).join(", ")}</span>` : ""}${r.investsIn.length ? `<span class="ticker">Shareholder in ${r.investsIn.map(labName).map(esc).join(", ")}</span>` : ""}</span>
            <span class="pw-so-track">${bar(r)}</span>
            <span class="pw-so-n num">${r.total.toFixed(1)}%</span>
          </li>`).join("")}
        </ol>
        <div class="pw-so-axis" aria-hidden="true"><span></span><span class="pw-so-ticks">${ticks.map((t) => `<span style="left:${(t / max) * 100}%">${t}%</span>`).join("")}</span><span></span></div>
        <p class="note">Under each name: the labs it is the parent company of, and the labs it holds shares in as an investor. Shares in each manager's 13F over the shares outstanding on the company's latest 10-K or 10-Q cover, all share classes added together. For companies with dual-class shares (Alphabet, Meta), voting power differs from this share. Vanguard's figure adds up the two advisers that have filed its 13F since 2026. ${have.map(([id, name]) => { const i = inv.get(id) || {}; const us = i.filing_urls || [i.filing_url]; return us.map((u, k) => link(u, `${name} filing${us.length > 1 ? " " + (k + 1) : ""}`)).join(" "); }).join(" ")}</p>
        ${window.figSource ? window.figSource("SEC Form 13F filings and company 10-K/10-Q cover pages; lab ownership from this site's lab ties,") : ""}
      </figure>`;
  }

  function labsReached() {
    if (!document.getElementById("pw-bars")) return;
    const counts = S.data.public_companies.map((c) => ({ c, labs: new Set(S.data.ties.filter((t) => t.from === c.id).map((t) => t.to)) }))
      .filter((x) => x.labs.size).sort((a, b) => b.labs.size - a.labs.size || a.c.name.localeCompare(b.c.name));
    const max = Math.max(1, ...counts.map((x) => x.labs.size));
    const labName = (id) => ((S.data.labs.find((l) => l.id === id) || {}).name || id).replace(/\s*\(.*\)/, "");
    document.getElementById("pw-bars").innerHTML = counts.map((x) => `
      <li class="pw-bar${S.lab && x.labs.has(S.lab) ? " on" : ""}">
        <span class="pw-bar-name">${esc(x.c.name)}</span>
        <span class="pw-bar-track"><span class="pw-bar-fill" style="width:${(x.labs.size / max) * 100}%"></span><span class="pw-bar-n">${x.labs.size}</span></span>
        <span class="pw-bar-labs">${[...x.labs].map(labName).map(esc).join(", ")}</span>
      </li>`).join("");
  }

  // ---------- Map (three columns) ----------
  const ROLE_ORDER = ["chips", "datacenters", "cloud", "labs", "consumer", "business", "capital"];
  const tierOf = (c) => {
    const co = window.companyFor ? window.companyFor({ ticker: tickersOf(c).pop() || c.ticker, id: c.id }) : null;
    const r = co && window.ROLES ? window.ROLES.roleOf(co) : null;
    return r ? [ROLE_ORDER.indexOf(r), window.ROLES.label(r)] : [9, ""];
  };
  const byTier = (list) => [...list].sort((a, b) => tierOf(a)[0] - tierOf(b)[0] || a.name.localeCompare(b.name));

  // Filers shown in the map: with a lab chosen, only those active at its companies.
  function shownInvestors() {
    let inv = S.inv;
    if (S.selectedCos.size) inv = inv.filter((p) => S.selectedCos.has(coIdForTicker(p.ticker)));
    else if (S.lab) {
      const cos = new Set(S.data.ties.filter((t) => t.to === S.lab).map((t) => t.from));
      inv = inv.filter((p) => cos.has(coIdForTicker(p.ticker)));
    }
    return inv;
  }
  const coIdForTicker = (t) => (S.data.public_companies.find((c) => tickersOf(c).includes(t)) || {}).id;

  function layout() {
    const el = document.getElementById("pw-graph");
    if (!el) return;
    const W = el.clientWidth || 800;
    const narrow = W < 640;
    // Value-chain ties only (owner, 2026-11-26): this map shows how companies tie to labs; who files which proposal
    // is the AI advocacy network's job. Filers stay in the routes table above.
    const inv = [];
    const cols = [
      { key: "co", title: narrow ? "AI companies" : "Companies in the AI value chain tied to labs", items: byTier(S.data.public_companies).map((c) => ({ id: "c:" + c.id, label: c.name.replace(/\s*\(.*\)/, ""), ref: c })) },
      { key: "lab", title: "Frontier labs", items: S.data.labs.map((l) => ({ id: "l:" + l.id, label: l.name.replace(/\s*\(.*\)/, ""), ref: l })) },
    ];
    const rowH = narrow ? 36 : 24;
    const H = Math.max(260, Math.max(...cols.map((c) => c.items.length)) * rowH + 60);
    // Two label areas (companies, labs) with the ties running between them.
    const G = narrow ? 40 : Math.max(80, Math.round(W * 0.18));
    const colW = (W - 16 - G) / 2;
    const xs = [8, 8 + colW + G];
    const pos = new Map();
    cols.forEach((col, ci) => {
      const span = col.items.length * rowH;
      const top = 40 + (H - 50 - span) / 2;
      col.items.forEach((it, i) => pos.set(it.id, { x: xs[ci], y: top + i * rowH + rowH / 2, col: col.key, ...it }));
    });
    return { cols, pos, W, H, xs, colW, narrow, inv };
  }

  // Wrap a label into at most three lines that fit `max` px; never cut a word unless it alone is too long.
  function wrapLabel(textEl, label, max, x = 8) {
    const words = label.split(/\s+/);
    const lines = [""];
    const probe = textEl.append("tspan");
    const fits = (s) => { probe.text(s); return probe.node().getComputedTextLength() <= max; };
    for (const w of words) {
      const cur = lines[lines.length - 1];
      const next = cur ? cur + " " + w : w;
      if (fits(next) || !cur) lines[lines.length - 1] = next;
      else lines.push(w);
    }
    // Up to three lines; a name longer than that ends in "…" and keeps its full text as a tooltip.
    let shown = lines;
    if (lines.length > 3) {
      shown = lines.slice(0, 3);
      let last = shown[2] + "…";
      while (!fits(last) && last.length > 2) last = last.slice(0, -2) + "…";
      shown[2] = last;
      textEl.append("title").text(label);
    }
    probe.remove();
    const lh = 14;
    shown.forEach((l, i) => textEl.append("tspan").attr("x", x).attr("dy", i === 0 ? 4 - ((shown.length - 1) * lh) / 2 : lh).text(l));
  }

  function draw() {
    const el = document.getElementById("pw-graph");
    if (!el) return;
    el.innerHTML = "";
    const L = layout();
    S.L = L;
    el.style.height = L.H + "px";
    const svg = d3.select(el).append("svg").attr("viewBox", [0, 0, L.W, L.H]).attr("width", L.W).attr("height", L.H)
      .attr("role", "img").attr("aria-label", "Map of filers, companies and frontier labs; the routes table above has the same ties.");
    L.cols.forEach((c, i) => svg.append("text").attr("x", i === 0 ? 8 : L.xs[i]).attr("y", 20)
      .attr("font-size", 12).attr("font-weight", 400).attr("letter-spacing", ".04em").attr("fill", cssVar("--ink-soft")).text(c.title.toUpperCase()));

    const curve = (a, b) => { const mx = (a.x + b.x) / 2; return `M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`; };
    const linkData = [];
    for (const p of L.inv) {
      const a = L.pos.get("o:" + p.org.id), b = L.pos.get("c:" + coIdForTicker(p.ticker));
      if (a && b) linkData.push({ kind: "inv", a, b, w: Math.min(4, 0.8 + p.proposals.length * 0.6) * (L.narrow ? 0.5 : 1), color: cssVar("--t-filer"), ref: p });
    }
    for (const t of S.data.ties) {
      const a = L.pos.get("c:" + t.from), b = L.pos.get("l:" + t.to);
      if (a && b) linkData.push({ kind: "tie", a, b, w: 1 + (t.strength || 1) * 1.4, color: cssVar("--t-equity"), ref: t });
    }
    const labelW = L.colW;
    S.links = svg.append("g").attr("fill", "none").selectAll("path").data(linkData).join("path")

      .attr("stroke", (d) => d.color).attr("stroke-width", (d) => Math.max(0.8, d.w * 0.8));
    S.nodes = svg.append("g").selectAll("g").data([...L.pos.values()]).join("g")
      .attr("transform", (d) => `translate(${d.x},${d.y})`).style("cursor", "pointer")
      .on("click", (ev, d) => onNode(d));
    S.nodes.append("circle").attr("r", 4).attr("fill", (d) => cssVar("--blue"));
    S.nodes.append("text").attr("y", 0).attr("font-size", L.narrow ? 10 : 11.5).attr("fill", cssVar("--ink"))
      .attr("stroke", cssVar("--surface") || "#fff").attr("stroke-width", 3).attr("paint-order", "stroke").attr("stroke-linejoin", "round")
      .attr("text-anchor", "start")
      .each(function (d) { wrapLabel(d3.select(this), d.label, labelW - 12, 8); d.tw = this.getBBox().width; });
    // Company → lab lines start just after each company's label.
    S.links.attr("d", (d) => curve({ x: d.a.x + 12 + (d.a.tw || labelW), y: d.a.y }, { x: d.b.x - 4, y: d.b.y }));
    apply();
  }

  function activeIds() {
    if (S.selectedCos.size) {
      const ties = S.data.ties.filter((t) => S.selectedCos.has(t.from));
      return new Set([...[...S.selectedCos].map((c) => "c:" + c), ...ties.map((t) => "l:" + t.to), ...shownInvestors().map((p) => "o:" + p.org.id)]);
    }
    if (!S.lab) return null;
    const cos = S.data.ties.filter((t) => t.to === S.lab).map((t) => t.from);
    return new Set(["l:" + S.lab, ...cos.map((c) => "c:" + c), ...shownInvestors().map((p) => "o:" + p.org.id)]);
  }
  function apply() {
    if (!S.links) return;
    const active = activeIds();
    S.links.attr("stroke-opacity", (d) => (!active ? 0.35 : active.has(d.a.id) && active.has(d.b.id) ? 0.95 : 0.05));
    // Nodes outside the selection stay readable: grey text rather than near-invisible.
    S.nodes.selectAll("circle").attr("opacity", (d) => (!active || active.has(d.id) ? 1 : 0.35));
    S.nodes.selectAll("text").attr("fill", (d) => cssVar(!active || active.has(d.id) ? "--ink" : "--ink-soft"));
  }
  const redrawMap = () => { if (S.drawn) draw(); };

  // ---------- Selection ----------
  // After choosing a lab, its routes heading takes focus and glides into view if it is off screen.
  const routesHeading = () => { const h = document.getElementById("pw-routes-h"); if (h) { h.focus({ preventScroll: true }); window.MOTION.glide(h, { block: "nearest" }); } };
  function selectLab(labId, focus) {
    if (S.lab === labId && !S.selectedCos.size) { if (focus) routesHeading(); return; }
    S.lab = labId;
    document.getElementById("pw-pick").hidden = true;
    document.querySelectorAll("#tab-pathways .pw-needs-lab").forEach((x) => (x.hidden = false));
    S.selectedCos.clear();
    document.querySelectorAll('#tab-pathways .pw-cos input[type="checkbox"]').forEach((b) => (b.checked = false));
    document.getElementById("pw-panel").innerHTML = "";
    document.querySelectorAll("#tab-pathways [data-lab]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lab === labId)));
    const lab = S.data.labs.find((l) => l.id === labId);
    // A lab that is listed itself (Anthropic as ANT; xAI inside SpaceX) has its own rights record.
    const base = lab.name.replace(/\s*\(.*\)/, "");
    const self = (ctx().companies || []).find((c) => c.ticker && (c.name === base || c.name.includes(`(including ${base})`)));
    const selfLine = self ? `<p>${esc(base)} is ${self.name === base ? "listed itself" : "inside " + esc(self.name)} (${esc(self.ticker)}): ${esc(self.shareholder_route || "")} ${link(self.route_source_url)}${ctx().hasCompany && ctx().hasCompany(self.ticker) ? ` <button type="button" class="linklike" data-open-co="${esc(self.ticker)}">Open company profile</button>` : ""}</p>` : "";
    const about = document.getElementById("pw-lab-about");
    about.innerHTML = `<p><strong>${esc(lab.name)}</strong>${lab.status ? ` <span class="ticker">${esc(lab.status)}</span>` : ""}. ${esc(lab.description || "")} ${link(lab.source_url)}${RECHECK_LABS.has(lab.id) ? recheckTag : ""}</p>${selfLine}`;
    about.querySelectorAll("[data-open-co]").forEach((b) => b.addEventListener("click", () => ctx().openCompany(b.dataset.openCo)));
    document.getElementById("pw-routes-h").textContent = `Routes to ${lab.name}`;
    const rows = routesTable();
    const f = findings(rows, lab);
    twoStep(rows, lab);
    sharedOwners(lab);
    holders(rows, lab);
    S.summary = `${rows.length} compan${rows.length === 1 ? "y" : "ies"} tied to ${lab.name}: ${f.open.length} with an open filing deadline, ${f.none.length} with no AI proposals filed yet.`;
    const c = COLS.find((x) => x.key === sortState.key);
    document.getElementById("pw-status").textContent = c ? `${S.summary} Sorted by ${c.say[sortState.dir === "asc" ? 0 : 1]}.` : S.summary;
    labsReached();
    directRoute(lab);
    tieTable(S.data.ties);
    redrawMap();
    if (focus) routesHeading();
  }

  // The direct route first (data/lab_leverage.json): where a lab is listed itself (Anthropic, xAI inside SpaceX) or
  // sits inside a listed parent (Google DeepMind in Alphabet), a shareholder can file there. Deadlines are compared
  // with today here, since the file's status is set when it is built.
  let LEV = null;
  // The lab file is fetched only once this page is shown (the page picks its first lab on every visit).
  let directLater = null;
  async function directRoute(lab) {
    const box = document.getElementById("pw-direct");
    if (!box) return;
    box.innerHTML = "";
    const panel = document.getElementById("tab-pathways");
    if (!LEV && panel && panel.hidden) { directLater = lab; return; }
    directLater = null;
    try { LEV = LEV || (await (await fetch("data/lab_leverage.json")).json()); } catch (e) { return; }
    if (S.lab !== lab.id) return;
    engagedWith(lab);
    const L = (LEV.labs || []).find((x) => x.id === lab.id);
    const r = L && (L.routes || []).find((x) => x.direct);
    if (!r) return;
    const today = window.RULES && window.RULES.todayISO ? window.RULES.todayISO() : new Date().toISOString().slice(0, 10);
    const base = lab.name.replace(/\s*\(.*\)/, "");
    const itself = r.name === base || r.name.includes(`(including ${base})`);
    const dl = r.next_deadline
      ? `${esc(window.DATES.long(r.next_deadline.slice(0, 10)))}: ${r.next_deadline.slice(0, 10) >= today ? "<strong>open</strong>" : "passed"} ${link(r.next_deadline_source, "proxy")}`
      : `none on record ${r.next_deadline_source ? link(r.next_deadline_source) : ""}`;
    box.innerHTML = `<div class="pw-direct">
      <p class="pw-direct-h">${itself ? "File at the lab itself" : "File at its parent company"}: <strong>${esc(r.name)}</strong> <span class="ticker">${esc(r.ticker || "")}</span></p>
      <p>${esc(r.how_to_file || "")}</p>
      <p><strong>Next filing deadline:</strong> ${dl}</p>
      ${r.route_reason ? `<p class="status-note">${esc(r.route_reason)} <span class="ticker">This site's reading.</span></p>` : ""}
      <p><a href="#listed-labs">All labs you can file at →</a></p>
    </div>`;
  }

  // Engagement reported outside the proxy (owner, 2026-12-14, after user feedback that a newly listed lab showed no
  // engagement because none had been filed): statements, letters and investments with a stated aim, from
  // data/lab_engagement.json. Each item quotes its source and stays "not yet reviewed" until a person confirms it.
  let ENG = null;
  async function engagedWith(lab) {
    const box = document.getElementById("pw-engaged");
    if (!box) return;
    try { ENG = ENG || (await (await fetch("data/lab_engagement.json")).json()); } catch (e) { box.innerHTML = ""; return; }
    if (S.lab !== lab.id) return;
    const items = (ENG.items || []).filter((x) => x.lab === lab.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const base = lab.name.replace(/\s*\(.*\)/, "");
    const li = (x) => `<li><span class="nowrap ticker">${esc(window.DATES.long(x.date))}</span> <strong>${esc(x.actor)}</strong> <span class="pw-eng-kind">${esc(x.kind)}</span><br>${esc(x.description)}${x.quote ? ` <q>${esc(x.quote)}</q>` : ""} ${link(x.url, x.source_kind === "news" ? "news report" : "source")}</li>`;
    const SHOW = 5;
    box.innerHTML = items.length
      ? `<section class="pw-engaged"><h4 class="pw-h4">Reported engagement with ${esc(base)} outside the proxy <span class="ticker">${items.length}</span></h4>
        <p class="status-note">Statements, letters, governance arrangements and investments with a stated aim, as the source reports them, newest first. Found by research, not yet reviewed by a person. A report of engagement is not evidence that it changed anything.</p>
        <ul class="pw-eng-list">${items.slice(0, SHOW).map(li).join("")}</ul>
        ${items.length > SHOW ? `<details class="pw-eng-more"><summary>Show ${items.length - SHOW} earlier</summary><ul class="pw-eng-list">${items.slice(SHOW).map(li).join("")}</ul></details>` : ""}</section>`
      : (ENG.searched || {})[lab.id] ? `<p class="status-note pw-engaged">No engagement with ${esc(base)} outside the proxy found in public sources (searched ${esc(window.DATES.long(ENG.searched[lab.id]))}).</p>` : "";
  }

  function tieTable(ties) {
    const coName = (id) => (S.data.public_companies.find((c) => c.id === id) || {}).name || id;
    const labName = (id) => (S.data.labs.find((l) => l.id === id) || {}).name || id;
    const rows = [...ties].sort((a, b) => coName(a.from).localeCompare(coName(b.from)) || (b.strength || 0) - (a.strength || 0));
    document.getElementById("pw-count").textContent = `${rows.length} of ${S.data.ties.length} ties${rows.length < S.data.ties.length ? " (companies chosen in the map)" : ""}.`;
    document.getElementById("pw-ties").innerHTML = `<table><thead><tr><th scope="col">Company</th><th scope="col">Lab</th><th scope="col">Tie</th><th scope="col">Strength</th><th scope="col">Detail</th><th scope="col">As of</th></tr></thead><tbody>${rows.map((t) => `<tr><td>${esc(coName(t.from))}</td><td>${esc(labName(t.to))}</td><td>${esc(t.type)}</td><td>${esc(t.strength ? strWord(t.strength) : "")}</td><td>${esc(t.description || "")} ${link(t.source_url)}</td><td class="nowrap">${esc(window.DATES.long(t.as_of || ""))}</td></tr>`).join("")}</tbody></table>`;
  }

  // Secondary filter: companies chosen in the map, and the labs they reach together.
  function selectCompanies() {
    const cos = S.selectedCos;
    if (!cos.size) { document.getElementById("pw-panel").innerHTML = ""; tieTable(S.data.ties); redrawMap(); return; }
    const ties = S.data.ties.filter((t) => cos.has(t.from));
    const reach = new Map();
    ties.forEach((t) => {
      if (!reach.has(t.to)) reach.set(t.to, { score: 0, ties: [] });
      const r = reach.get(t.to); r.score += t.strength || 1; r.ties.push(t);
    });
    const inv = S.inv.filter((p) => cos.has(coIdForTicker(p.ticker)));
    const coName = (id) => (S.data.public_companies.find((c) => c.id === id) || {}).name || id;
    const labName = (id) => (S.data.labs.find((l) => l.id === id) || {}).name || id;
    const rows = [...reach.entries()].sort((a, b) => b[1].score - a[1].score).map(([lab, r]) => `
      <li><strong>${esc(labName(lab))}</strong> <span class="ticker">sum of site strength ratings ${r.score}</span>
      <ul class="sub">${r.ties.map((t) => `<li>${esc(coName(t.from))}: ${esc(t.type)}. ${esc(t.description)} ${link(t.source_url)}</li>`).join("")}</ul></li>`).join("");
    const shared = [...new Map(inv.map((p) => [p.org.id, p.org])).values()];
    document.getElementById("pw-panel").innerHTML = `
      <h4 class="pw-h4">${[...cos].map(coName).map(esc).join(" + ")}: labs reached (${reach.size})</h4>
      <ul class="conn">${rows || "<li>No sourced ties yet.</li>"}</ul>
      <h4 class="pw-h4">Filers with AI proposals at these companies (${shared.length})</h4>
      <p>${shared.map((o) => esc(o.name)).join(", ") || "None in the data yet."}</p>`;
    tieTable(ties);
    redrawMap();
  }

  function onNode(d) {
    if (d.col === "lab") return selectLab(d.ref.id, true);
    if (d.col === "co") {
      const box = document.querySelector(`#tab-pathways .pw-cos input[value="${d.ref.id}"]`);
      if (box) { box.checked = !box.checked; box.dispatchEvent(new Event("change")); document.querySelector("#tab-pathways .pw-cos").open = true; }
      return;
    }
    const mine = S.inv.filter((p) => p.org.id === d.ref.id);
    S.selectedCos = new Set(mine.map((p) => coIdForTicker(p.ticker)).filter(Boolean));
    document.querySelectorAll('#tab-pathways .pw-cos input[type="checkbox"]').forEach((b) => (b.checked = S.selectedCos.has(b.value)));
    document.querySelector("#tab-pathways .pw-cos").open = true;
    selectCompanies();
  }

  window.renderPathways = (data, network, extra = {}) => {
    const el = document.getElementById("tab-pathways");
    if (!data || !data.labs || !data.labs.length) {
      el.innerHTML = `<div class="coming"><h2>Routes to a frontier lab</h2><p>Being sourced now.</p></div>`;
      return;
    }
    S = { data, inv: investorLinks(network), selectedCos: new Set(), lab: null, holdings: extra.holdings || null, vcTies: extra.vcTies || [] };
    shell(el, data);
    el.querySelectorAll("[data-lab]").forEach((b) => b.addEventListener("click", () => selectLab(b.dataset.lab, false)));
    el.querySelectorAll('.pw-cos input[type="checkbox"]').forEach((b) => b.addEventListener("change", () => {
      if (b.checked) S.selectedCos.add(b.value); else S.selectedCos.delete(b.value);
      selectCompanies();
    }));
    // The tab opens with no lab chosen, so nothing is filtered until the reader picks one (user feedback, 2026-12-14).
    const go = () => {
      if (!el.hidden && directLater) directRoute(directLater);
      if (!el.hidden && !S.drawn && window.d3) { S.drawn = true; draw(); }
    };
    new MutationObserver(go).observe(el, { attributes: true, attributeFilter: ["hidden"] });
    go();
    if (!window.d3) window.addEventListener("load", go, { once: true });
    let t;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { if (S.drawn && !el.hidden) draw(); }, 250); });
  };
})();
