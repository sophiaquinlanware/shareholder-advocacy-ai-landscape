// Plan and test › Map your engagement (owner, 2026-12-10): a map of where AI shareholder engagement is happening.
// The map is the Proposals graph (graph.js), moved into this tab by app.js: across, the company's stage in the AI
// value chain; down, the Effects of AI area. Every proposal on this site's record is on it, and so is every
// engagement posted here. A post names one company, one area of effect and, unless the poster is not affiliated, the
// investor or group behind it; the poster may also add their own name, title and public profile, which then appear
// in the People section. Posts go through the site's Supabase project (board-live.js, supabase/schema.sql) and show
// at once (owner's choice). Posts cover the poster's own plans and public facts only, never what a company said in
// confidence. This site informs; it does not coordinate votes.
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const AREAS = [
    ["frontier-safety", "AI safety and alignment of frontier models"],
    ["physical-footprint", "Data centers and the physical footprint"],
    ["people-using-ai", "User harms and misuse"],
    ["customer-use", "High-risk deployment: military, surveillance and fossil fuels"],
    ["work-economy", "Work and the economy"],
    ["information-democracy", "Information ecosystem and democracy"],
    ["governance-accountability", "Corporate governance at AI developers and deployers"],
  ];
  window.EFFECT_AREAS = AREAS; // Plan an engagement offers the same effects
  const STAGES = ["planned", "in dialogue with the company", "proposal filed", "withdrawn after a commitment", "voted on"];
  let rows = null, loading = null, effects = null, shown = -1;

  // Everyone's posts, loaded once (the map and the People section both use them).
  function load(force) {
    if (!window.BOARD_LIVE) return Promise.resolve([]);
    if (!loading || force) {
      loading = window.BOARD_LIVE.engagements().then((r) => { rows = r; publish(); return r; })
        .catch(() => { rows = rows || []; const st = document.getElementById("eg-loadnote"); if (st) st.textContent = "Engagements posted here could not be loaded just now; the map shows the record only."; return rows; });
    }
    return loading;
  }
  function publish() {
    const n = window.netPosted ? window.netPosted(rows) : -1;
    shown = n;
    const st = document.getElementById("eg-loadnote");
    if (st) st.textContent = rows.length ? `${rows.length} ${rows.length === 1 ? "engagement" : "engagements"} posted here so far, shown with a dashed edge${n < rows.length ? ` (${rows.length - Math.max(0, n)} name a company not on the map)` : ""}.` : "No engagements posted here yet.";
    if (window.peopleRefresh) window.peopleRefresh();
  }
  // People who chose to add themselves, for the People section.
  window.POSTED_PEOPLE = () => (rows || []).filter((r) => r.person_name).map((r) => ({
    id: "posted-" + r.id, name: r.person_name, org_name: r.fund_name || (r.fund_id ? r.fund_id : "Not affiliated"), title: r.person_title || "",
    ai_focus: `Posted on this site: ${r.summary}`, profile_url: r.person_url, posted: true,
  }));

  function form(el) {
    const D = window.DATA || {};
    const cos = (D.companies || []).slice().sort((a, b) => a.name.localeCompare(b.name));
    const asks = (D.asks && D.asks.asks) || [];
    const funds = ((D.graph && D.graph.nodes) || []).filter((n) => n.type === "investor" || n.type === "organization").sort((a, b) => a.label.localeCompare(b.label));
    // The plan open in Plan an engagement (?plan=company~ask~organization), if any, fills the form.
    const plan = (new URLSearchParams(location.search).get("plan") || "").split("~").map(decodeURIComponent);
    const pc = cos.find((c) => c.id === plan[0] || c.ticker === plan[0]);
    const pa = asks.find((a) => a.id === plan[1]);
    const pf = funds.find((f) => f.id === plan[2]);
    el.innerHTML = `<h2>Map your engagement</h2>
      <p class="intro">Where AI shareholder engagement is happening. The map below is the Proposals graph: across, each company's stage in the AI value chain; down, the effect of AI an engagement addresses. Every AI proposal on this site's record is on it, and so is every engagement posted here.</p>
      <details class="pl-card eg-post"${plan[0] ? " open" : ""}><summary class="bd-btn">Post your engagement to the map</summary>
        <form id="eg-form" class="eg-form" novalidate>
          <div class="eg-grid">
            <label>Company <select name="company" required><option value="">Choose a company</option>${cos.map((c) => `<option value="${esc(c.ticker)}"${pc === c ? " selected" : ""}>${esc(c.name)} (${esc(c.ticker)})</option>`).join("")}</select></label>
            <label>Shareholder ask <select name="ask"><option value="">Another or a new ask</option>${asks.map((a) => `<option value="${esc(a.id)}" data-area="${esc(a.category)}"${pa === a ? " selected" : ""}>${esc(a.label)}</option>`).join("")}</select></label>
            <label>Effect of AI it addresses <select name="area" required><option value="">Choose an area</option>${AREAS.map(([id, l]) => `<option value="${id}"${pa && pa.category === id ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
            <label>Specific effect (optional) <select name="effect"><option value="">Not specified</option></select></label>
            <label>Stage <select name="stage" required>${STAGES.map((s) => `<option>${esc(s)}</option>`).join("")}</select></label>
          </div>
          <label class="eg-wide">What you are asking the company to do <textarea name="summary" required minlength="10" maxlength="400" rows="2" placeholder="For example: report on water use at its data centers, site by site"></textarea></label>
          <fieldset class="eg-fund"><legend>Investor or group you engage for</legend>
            <label>Name <input name="fund" list="eg-funds" placeholder="Type to search, or enter a name" value="${pf ? esc(pf.label) : ""}" autocomplete="off"><datalist id="eg-funds">${funds.map((f) => `<option value="${esc(f.label)}"></option>`).join("")}</datalist></label>
            <label class="bd-check"><input type="checkbox" name="solo"> Not affiliated with a fund or group (the post shows as a single proposal)</label>
          </fieldset>
          <fieldset class="eg-me"><legend>Add yourself to the People section (optional)</legend>
            <p class="note">Shown publicly with this engagement and in the People section. Leave blank to stay off it.</p>
            <div class="eg-grid">
              <label>Your name <input name="person_name" maxlength="80" autocomplete="name"></label>
              <label>Your title <input name="person_title" maxlength="120" autocomplete="organization-title"></label>
              <label>Public profile link <input name="person_url" type="url" placeholder="https://" autocomplete="url"></label>
            </div>
          </fieldset>
          <label class="bd-check"><input type="checkbox" name="ok" required> This describes my own plan or public facts. It contains nothing a company told me in confidence.</label>
          <p class="note">Posts appear on the map at once and are public, with the name you sign in under. This site informs; it does not coordinate votes, and a post is not a call for anyone to vote a certain way. If you work at an investment firm, check your firm's policy before posting.</p>
          <div class="bd-acct" id="eg-acct"></div>
          <p><button type="submit" class="bd-btn">Post to the map</button> <span id="eg-msg" class="ticker" role="status"></span></p>
        </form>
      </details>
      <p class="ticker" id="eg-loadnote" role="status"></p>`;
    const f = el.querySelector("#eg-form");
    window.companySearch(f.querySelector('select[name="company"]'), "eg-co-q");
    const box = el.querySelector(".eg-post");
    const mount = () => { if (box.open && window.BOARD_LIVE) window.BOARD_LIVE.mountAccount(document.getElementById("eg-acct")); };
    box.addEventListener("toggle", mount);
    mount();
    // An ask fills in its area; the area lists its effects (data/ai_effects.json, loaded once).
    const fillEffects = async () => {
      if (!effects) effects = await fetch("data/ai_effects.json").then((r) => r.json()).catch(() => ({ areas: [] }));
      const a = (effects.areas || []).find((x) => x.id === f.area.value);
      f.effect.innerHTML = `<option value="">Not specified</option>${a ? a.effects.map((e) => `<option value="${esc(e.id)}">${esc(e.label)}</option>`).join("") : ""}`;
    };
    f.ask.addEventListener("change", () => { const o = f.ask.selectedOptions[0]; if (o && o.dataset.area) { f.area.value = o.dataset.area; fillEffects(); } });
    f.area.addEventListener("change", fillEffects);
    if (f.area.value) fillEffects();
    f.solo.addEventListener("change", () => { f.fund.disabled = f.solo.checked; });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("eg-msg");
      const st = window.BOARD_LIVE ? window.BOARD_LIVE.state() : {};
      const v = (k) => f[k].value.trim();
      const miss = !v("company") ? "Choose a company." : !v("area") ? "Choose the effect of AI it addresses." : v("summary").length < 10 ? "Say in a sentence what you are asking for."
        : !f.solo.checked && v("fund").length < 2 ? "Name the investor or group, or tick Not affiliated." : !f.ok.checked ? "Tick the box to confirm this contains nothing told to you in confidence."
        : v("person_url") && !/^https:\/\//.test(v("person_url")) ? "The profile link should start with https://." : !st.signedIn || !st.name ? "Sign in above first." : "";
      if (miss) { msg.textContent = miss; return; }
      const fund = f.solo.checked ? null : funds.find((x) => x.label === v("fund"));
      const row = {
        company: v("company"), ask_id: v("ask") || null, area: v("area"), effect: v("effect") || null, summary: v("summary"), stage: f.stage.value,
        fund_id: fund ? fund.id : null, fund_name: f.solo.checked ? null : fund ? fund.label : v("fund"),
        person_name: v("person_name") || null, person_title: v("person_title") || null, person_url: v("person_url") || null,
      };
      msg.textContent = "Posting…";
      try {
        await window.BOARD_LIVE.engage(row);
        msg.textContent = "Posted. It is on the map below.";
        f.summary.value = "";
        await load(true);
      } catch (err) { msg.textContent = err.message; }
    });
  }

  window.ENGAGE = {
    load,
    render() {
      const el = document.getElementById("tab-mapeng");
      if (!el) return;
      // The site's data loads after the first view is shown: wait for it (up to 20 s) before building the form.
      const D = window.DATA || {};
      if (!(D.companies && D.companies.length && D.asks && D.graph)) {
        el.dataset.waits = String(Number(el.dataset.waits || 0) + 1);
        if (Number(el.dataset.waits) < 100) setTimeout(() => window.ENGAGE.render(), 200);
        return;
      }
      if (!el.dataset.built) { el.dataset.built = "1"; form(el); }
      // The graph may be drawn after the posts arrive: add them once it exists.
      load().then(() => { if (shown < 0) publish(); });
    },
  };
})();
