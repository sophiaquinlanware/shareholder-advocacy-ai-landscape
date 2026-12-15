// Disclosure scorecard: each company's public AI disclosure checked against the
// Investor Recommendations for an Effective Rights-Based Approach to AI
// (prepared by Parnassus Investments and other investors, April 2025).
// Reads data/scorecard.json. Every square links to the company's own document.

(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const link = (url, label = "source") => url ? `<a class="src" href="${esc(url)}" target="_blank" rel="noopener">[${esc(label)}]</a>` : `<span class="unverified">source pending</span>`;
  const POINTS = { met: 2, partial: 1, silent: 0 };
  const LABEL = { met: "Met", partial: "Partial", silent: "Silent" };
  let S = null;

  function total(c, pillar) {
    const ids = new Set(S.criteria.filter((k) => !pillar || k.pillar === pillar).map((k) => k.id));
    const sc = c.scores.filter((s) => ids.has(s.id));
    return { got: sc.reduce((a, s) => a + (POINTS[s.score] || 0), 0), max: ids.size * 2 };
  }

  function draw() {
    const crit = S.criteria.filter((k) => !S.pillar || k.pillar === S.pillar);
    const pillars = [...new Set(crit.map((k) => k.pillar))];
    const cos = [...S.companies].sort((a, b) => S.sort === "score" ? total(b, S.pillar).got - total(a, S.pillar).got : a.name.localeCompare(b.name));
    // Criteria run down the side so their names read level, companies across the top (owner, 2026-11-28: "rotate it
    // the other way so the bigger text things are level"). Each pillar is a labelled band of rows.
    const head = cos.map((c) => {
      const t = total(c, S.pillar);
      const pct = Math.round((100 * t.got) / t.max);
      return `<th scope="col" class="sc-co">${esc(c.name)}<div class="sc-bar"><span style="width:${pct}%"></span></div><div class="ticker">${t.got} of ${t.max}</div></th>`;
    }).join("");
    const rows = pillars.map((p) => `<tr class="sc-pillar-row"><th scope="colgroup" colspan="${cos.length + 1}" class="sc-pillar">${esc(p)}</th></tr>` + crit.filter((k) => k.pillar === p).map((k) => {
      const cells = cos.map((c) => {
        const s = c.scores.find((x) => x.id === k.id) || { score: "silent" };
        const on = S.sel && S.sel.t === c.ticker && S.sel.k === k.id;
        return `<td><button type="button" class="sc-cell ${esc(s.score)}${on ? " on" : ""}" data-t="${esc(c.ticker)}" data-k="${esc(k.id)}" aria-label="${esc(c.name)}, ${esc(k.label)}: ${esc(LABEL[s.score] || s.score)}"></button></td>`;
      }).join("");
      return `<tr><th scope="row" class="sc-crit" title="${esc(k.test)}">${esc(k.label)}</th>${cells}</tr>`;
    }).join("")).join("");
    document.getElementById("sc-matrix").innerHTML = `<table class="sc-table"><thead><tr><th scope="col" class="sc-corner">Criterion</th>${head}</tr></thead><tbody>${rows}</tbody></table>`;
    document.querySelectorAll("#sc-matrix .sc-cell").forEach((b) => b.addEventListener("click", () => select(b.dataset.t, b.dataset.k)));
  }

  function select(t, k) {
    S.sel = { t, k };
    const c = S.companies.find((x) => x.ticker === t);
    const crit = S.criteria.find((x) => x.id === k);
    const s = c.scores.find((x) => x.id === k) || { score: "silent", evidence: "No public disclosure found." };
    document.getElementById("sc-panel").innerHTML = `
      <p class="eyebrow tight">${esc(crit.pillar)}</p>
      <h3>${esc(c.name)}: ${esc(crit.label)}</h3>
      <p><span class="pill ${s.score === "met" ? "open" : s.score === "partial" ? "narrowing" : "pending"}">${esc(LABEL[s.score] || s.score)}</span>${s.doc_date ? ` <span class="ticker">document dated ${esc(window.DATES.long(s.doc_date))}</span>` : ""}</p>
      <p>${esc(s.evidence || "")} ${s.url ? link(s.url, "company document") : ""}</p>
      <p class="status-note"><strong>What the recommendations ask:</strong> ${esc(crit.test)}</p>`;
    // The matrix is rebuilt: keep keyboard focus on the chosen cell.
    const had = document.activeElement && document.activeElement.classList.contains("sc-cell");
    draw();
    if (had) { const b = document.querySelector(`#sc-matrix .sc-cell[data-t="${CSS.escape(t)}"][data-k="${CSS.escape(k)}"]`); if (b) b.focus(); }
  }

  window.renderScorecard = (data) => {
    const el = document.getElementById("tab-parnassus");
    if (!data || !data.companies || !data.companies.length) {
      el.innerHTML = `<div class="coming"><h2>AI disclosure scores</h2><p>Being scored now.</p></div>`;
      return;
    }
    S = { criteria: data.criteria, companies: data.companies, pillar: "", sort: "score", sel: null };
    const pillars = [...new Set(data.criteria.map((k) => k.pillar))];
    const docs = data.companies.map((c) => `<li><strong>${esc(c.name)}:</strong> ${(c.key_documents || []).map((d) => `<a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.title)}</a>${d.date ? ` (${esc(d.date)})` : ""}`).join(", ")}</li>`).join("");
    const tl = (data.parnassus_timeline || []).map((e) => `<li><div class="date">${esc(window.DATES.long(e.date))}${e.company ? " · " + esc(e.company) : ""}</div>
      <div><strong>${esc(e.title)}.</strong> ${esc(e.summary)} ${link(e.source_url, e.source_page ? `source, ${/[,-]/.test(e.source_page) ? "pp." : "p."} ${String(e.source_page).replace("-", "–")}` : "source")}</div></li>`).join("");
    el.innerHTML = `
      <h2>AI disclosure scores</h2>
      <p class="intro">${data.companies.length} companies × ${data.criteria.length} criteria from the <a href="${esc(data.framework_url)}" target="_blank" rel="noopener">Investor Recommendations for an Effective Rights-Based Approach to AI</a> (April 2025), scored by this site against these published recommendations, on published disclosure only. Silent = no public disclosure found. Not affiliated with Parnassus Investments.</p>
      <div class="net-controls">
        <div class="seg" role="group" aria-label="Pillar">
          <button type="button" data-p="" aria-pressed="true">All</button>
          ${pillars.map((p) => `<button type="button" data-p="${esc(p)}" aria-pressed="false">${esc(p.replace(" and accountability", "").replace(" (appendix)", ""))}</button>`).join("")}
        </div>
        <div class="seg" role="group" aria-label="Sort">
          <button type="button" data-s="score" aria-pressed="true">Sort by score</button>
          <button type="button" data-s="name" aria-pressed="false">A to Z</button>
        </div>
        <!-- Key at the right end of the controls row, same on every figure (user feedback, 2026-12-14). -->
        <div class="fig-tools fig-tools-row"><button type="button" class="chip vc-keychip" popovertarget="sc-keypop" aria-label="Key: how to read the heat map">Key</button></div>
      </div>
      <div id="sc-keypop" class="vc-keypop" popover aria-labelledby="sc-keyh"><div class="vc-keyhead"><h3 id="sc-keyh">Key</h3><button type="button" class="linklike" popovertarget="sc-keypop" popovertargetaction="hide">Close</button></div>
      <div class="net-legend">
        <span class="leg static"><span class="dot sc-met"></span>Met</span>
        <span class="leg static"><span class="dot sc-partial"></span>Partial</span>
        <span class="leg static"><span class="dot sc-silent"></span>Silent</span>
      </div></div>
      <div id="sc-matrix" class="table-wrap sc-wrap"></div>
      <aside id="sc-panel" class="net-panel sc-panel" aria-live="polite"><p class="status-note">Select a square for its evidence.</p></aside>
      <h2>Documents reviewed</h2><ul class="steps">${docs}</ul>
      ${tl ? `<h2>Company changes Parnassus reports after its private engagement</h2><p class="intro">As reported by the investor in its stewardship reports.</p><ul class="timeline">${tl}</ul>` : ""}`;
    el.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => {
      S.pillar = b.dataset.p;
      el.querySelectorAll("[data-p]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      draw();
    }));
    el.querySelectorAll("[data-s]").forEach((b) => b.addEventListener("click", () => {
      S.sort = b.dataset.s;
      el.querySelectorAll("[data-s]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      draw();
    }));
    draw();
  };
})();
