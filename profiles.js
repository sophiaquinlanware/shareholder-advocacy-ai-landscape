// Stakeholder network › Investor profiles and Research and advocacy groups (owner, 2026-11-28: "group these by type
// basically - so you have company profiles and then investor profiles and then people profiles and then research
// group / non profit advocacy group profiles"). One searchable list per type, drawn from data/graph.json; picking a
// name opens its profile: what it is, its sourced ties grouped by kind, and a link to it in the graph.
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const src = (u, label = "source") => (u ? ` <a href="${esc(u)}" rel="noopener" target="_blank" class="src">${esc(label)}<span class="visually-hidden"> (opens in a new tab)</span></a>` : "");
  const SITE_LINK = "addresses the same issue as";
  // A tie seen from its other end, in plain words.
  const INCOMING = { "member of": "Members", evaluated: "Evaluated by", "published a critique of": "Critiqued by", signed: "Signed by",
    "announced a partnership with": "Partnership announced by", "publicly supported": "Supported by", "engaged directly": "Engaged by",
    "works at": "People", "holds shares in": "Held by", published: "Published by", "submitted comments on": "Comments from", "responded to": "Responses" };
  const KIND_LABEL = {
    "impact/ESG asset manager": "Impact or ESG asset manager", "advocacy nonprofit": "Advocacy nonprofit", "faith-based investor": "Faith-based investor",
    "public pension": "Public pension", "labor fund": "Labor fund", foundation: "Foundation", "foundation/endowment": "Foundation", other: "Other investor",
  };
  // What each works on within responsible AI (owner, 2026-11-28: "a drop down of what they work on"). Groups: the focus
  // recorded on each group. Investors: the asks of the AI proposals they filed or campaigned for (from the proposals).
  const WORKED = new Set(["lead filer", "co-filer", "filed (named in proxy)", "filing representative", "exempt solicitation"]);
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const TYPES = {
    investors: { title: "Investor profiles", one: "investor", many: "investors", intro: "Asset managers, pensions, faith investors, labor funds, foundations and coalitions: what each has filed, engaged on, joined and holds, with sources.", match: (n) => n.type === "investor" || n.type === "coalition", kindOf: (n) => (n.type === "coalition" ? "Coalition" : KIND_LABEL[n.org_type] || "Other investor"),
      topicLabel: "Filed or campaigned on",
      topicsOf: (n, G, nodes, askName) => [...new Set(G.edges.filter((e) => e.source === n.id && WORKED.has(e.type)).map((e) => nodes.get(e.target)).filter((p) => p && p.type === "proposal" && p.ask_id).map((p) => askName.get(p.ask_id) || p.ask_id))] },
    research: { title: "Research and advocacy groups", one: "group", many: "groups", intro: "Research institutes, university centres, government AI safety institutes, standards bodies, and civil-society and advocacy groups outside investing: what each has published, signed, evaluated or criticised, with sources.", match: (n) => n.type === "organization", kindOf: (n) => n.kind || "Organization",
      topicLabel: "Works on", topicsOf: (n) => (n.focus || []).map(cap) },
  };

  function build(el, key, G, askName) {
    const T = TYPES[key];
    const nodes = new Map(G.nodes.map((n) => [n.id, n]));
    const items = G.nodes.filter(T.match).sort((a, b) => a.label.localeCompare(b.label));
    const topics = new Map(items.map((n) => [n.id, T.topicsOf(n, G, nodes, askName)]));
    const tcount = new Map();
    topics.forEach((ts) => ts.forEach((t) => tcount.set(t, (tcount.get(t) || 0) + 1)));
    const topicList = [...tcount].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    // Each node's ties, indexed once (a list redraw on every keystroke used to rescan every edge per name).
    const tieMap = new Map();
    for (const e of G.edges) {
      for (const id of e.source === e.target ? [e.source] : [e.source, e.target]) {
        const a = tieMap.get(id);
        if (a) a.push(e); else tieMap.set(id, [e]);
      }
    }
    const ties = (id) => tieMap.get(id) || [];
    const kinds = [...new Set(items.map(T.kindOf))].sort();
    // The same layout as Company profiles (owner, 2026-12-10): a search box that lists every name, two filters, a count,
    // and the chosen profile below.
    el.innerHTML = `<h2>${esc(T.title)}</h2>
      <p class="intro">${esc(T.intro)} Pick a name from the search box, or narrow its list with the two filters.</p>
      <div class="net-controls co-controls pf-controls">
        <input type="search" class="pf-q" list="${esc(key)}-list" autocomplete="off" aria-label="Search any ${esc(T.one)}"><datalist id="${esc(key)}-list"></datalist>
        <select class="pf-topic" aria-label="${esc(T.topicLabel)}"><option value="">${esc(T.topicLabel)}: any</option>${topicList.map(([t, c]) => `<option value="${esc(t)}">${esc(t)} (${c})</option>`).join("")}</select>
        <select class="pf-kind" aria-label="Type"><option value="">Type: any</option>${kinds.map((k) => `<option value="${esc(k)}">Type: ${esc(k)}</option>`).join("")}</select>
      </div>
      <p class="count-line pf-count" role="status"></p>
      <div class="pf-card" aria-live="polite"></div>`;
    const topic = el.querySelector(".pf-topic"), card = el.querySelector(".pf-card"), q = el.querySelector(".pf-q"), kind = el.querySelector(".pf-kind"), count = el.querySelector(".pf-count");
    let shown = items;
    const many = (n) => `${n} ${n === 1 ? T.one : T.many}`;
    const blank = () => { card.className = "pf-card"; card.innerHTML = ""; };
    // The search box already says how many names it holds, so the count is only read aloud; a search that finds no
    // single name is shown.
    const tell = (text, seen) => { count.textContent = text; count.classList.toggle("visually-hidden", !seen); };
    const draw = () => {
      shown = items.filter((n) => (!kind.value || T.kindOf(n) === kind.value) && (!topic.value || topics.get(n.id).includes(topic.value)));
      el.querySelector("datalist").innerHTML = shown.map((n) => `<option value="${esc(n.label)}"></option>`).join("");
      q.placeholder = `Search any ${T.one} (${shown.length})`;
      tell(`${many(shown.length)}${shown.length < items.length ? ` of ${items.length}` : ""}.${shown.length ? "" : " Set one of the filters back to \"any\"."}`, !shown.length);
      if (q.value && !shown.some((n) => n.label === q.value)) { q.value = ""; blank(); }
    };
    const choose = (typing) => {
      const v = q.value.trim().toLowerCase();
      if (!v) { draw(); return blank(); }
      const exact = shown.find((n) => n.label.toLowerCase() === v), near = exact ? [exact] : shown.filter((n) => n.label.toLowerCase().includes(v));
      if (exact || (!typing && near.length === 1)) { q.value = near[0].label; draw(); return profile(near[0]); }
      if (!typing) tell(near.length ? `${many(near.length)} match "${q.value.trim()}". Keep typing, or pick one from the list.` : `No ${T.one} called "${q.value.trim()}" here.`, true);
    };
    const profile = (n) => {
      const groups = new Map();
      ties(n.id).forEach((e) => {
        const out = e.source === n.id, other = nodes.get(out ? e.target : e.source);
        if (!other) return;
        const rel = e.type === SITE_LINK ? "Addresses the same issue as (this site's link, not a sourced tie)" : out ? e.type[0].toUpperCase() + e.type.slice(1) : INCOMING[e.type] || `${e.type} (from)`;
        if (!groups.has(rel)) groups.set(rel, []);
        groups.get(rel).push(`<li>${esc(other.label)}${e.date ? ` <span class="ticker">${esc(e.date)}</span>` : ""}${e.quote ? ` <span class="pf-quote">“${esc(e.quote)}”</span>` : ""}${src(e.source_url)}${e.review_status && /not yet reviewed/.test(e.review_status) ? ' <span class="unverified">auto-detected, not yet reviewed</span>' : ""}</li>`);
      });
      const sections = [...groups].sort((a, b) => b[1].length - a[1].length).map(([rel, li]) => `<h4 class="net-rec-h">${esc(rel)} (${li.length})</h4><ul class="conn">${li.join("")}</ul>`).join("");
      card.className = "pf-card card";
      card.innerHTML = `<p class="eyebrow">${esc(T.kindOf(n))}</p><h3>${esc(n.label)}</h3>
        ${n.description ? `<p>${esc(n.description)}${src(n.source_url)}</p>` : ""}
        ${topics.get(n.id).length ? `<p><strong>${esc(T.topicLabel)}:</strong> ${esc(topics.get(n.id).join(", "))}</p>` : ""}
        ${n.website ? `<p><a href="${esc(n.website)}" target="_blank" rel="noopener">Website</a></p>` : ""}
        <p><button type="button" class="chip pf-graph" data-id="${esc(n.id)}">Show in the Stakeholder graph</button></p>
        ${sections || `<p class="status-note">No sourced ties recorded yet.</p>`}`;
    };
    el.addEventListener("click", (e) => {
      const g = e.target.closest(".pf-graph");
      if (g && window.showTab) { window.showTab("network", true); setTimeout(() => window.focusNetworkNode && window.focusNetworkNode(g.dataset.id), 300); }
    });
    q.addEventListener("input", () => choose(true));
    q.addEventListener("change", () => choose(false));
    q.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); choose(false); } });
    kind.addEventListener("change", draw);
    topic.addEventListener("change", draw);
    draw();
    blank();
  }

  window.renderProfiles = (data) => {
    const G = data.graph && data.graph.nodes ? data.graph : null;
    if (!G) return;
    const askName = new Map(((data.asks && data.asks.asks) || []).map((a) => [a.id, a.label]));
    [["tab-investors", "investors"], ["tab-groups", "research"]].forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (el && !el.dataset.built) { el.dataset.built = "1"; build(el, key, G, askName); }
    });
  };
})();
