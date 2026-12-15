// Posting an engagement, and Map your engagement (owner, 2026-12-10: posting belongs at the bottom of Plan an
// engagement; the map tab lists the engagements you planned, to post from there too, and shows the graph, yours or
// everyone's). A post is saved in the site's Supabase project (board-live.js, supabase/schema.sql) and drawn on the
// Proposals graph at once. Plans not posted yet are drawn only for the person who made them, in this browser.
(() => {
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // The Risks of AI areas (data/ai_effects.json), in that page's order; the posts table allows these ids.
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
  const PRIVATE = "private-investor"; // someone investing for themselves, not for a fund or group
  window.PRIVATE_INVESTOR = PRIVATE;

  // ---------- Asks with no proposal on record ----------
  // You can plan an engagement without a precedent (owner, 2026-12-10). For AI safety these are the named safety asks
  // (data/alignment_asks.json); elsewhere, each specific effect that no filed ask in its area covers
  // (data/ai_effects.json). Ids start "ask-new-", which the posts table accepts.
  const low = (t) => (/^[A-Z][a-z' ]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t); // "AI bias" keeps its capitals
  window.lowFirst = low;
  // How each safety ask reads inside a sentence ("We are writing about …").
  const SUBJECT = {
    "safety-framework": "frontier AI safety frameworks", "capability-evals": "testing AI models for dangerous capabilities",
    "independent-audit": "independent assessment of AI safety commitments", "weight-security": "the security of AI model weights",
    "incident-reporting": "the reporting of serious AI incidents", whistleblowers: "whistleblower protection on AI safety",
    "investor-due-diligence": "AI safety due diligence in deals with AI labs", "safety-spend": "spending on AI safety and alignment research",
  };
  // The example's request as a verb phrase the drafts can use: "issue a report on …", "publish …".
  const asVerb = (t) => t.replace(/^Shareholders request /, "").replace(/\.$/, "").replace(/^that the Board /, "")
    .replace(/^disclosure of /, "disclose ").replace(/^(an? (annual )?report)\b/, "issue $1, at reasonable cost and omitting proprietary information,");
  window.NEW_ASKS = {
    list: [], linked: {}, loading: null,
    load() {
      if (!this.loading) this.loading = Promise.all(["ai_effects", "alignment_asks"].map((f) => fetch(`data/${f}.json`).then((r) => r.json()).catch(() => null))).then(([E, A]) => {
        const filed = new Map((((window.DATA || {}).asks || {}).asks || []).map((a) => [a.id, a.category]));
        const out = [];
        ((E && E.areas) || []).forEach((area) => {
          if (area.id === "frontier-safety") ((A && A.asks) || []).forEach((x) => {
            // An ask that has been filed is planned under its own entry instead.
            if ((x.precedents || []).length) { this.linked[area.id] = [...(this.linked[area.id] || []), x.planner_ask]; return; }
            // Closest topics first: those that list this ask earliest, then those with the fewest asks.
            const at = (e) => (e.alignment_ask_ids || []).indexOf(x.id);
            const efs = area.effects.filter((e) => at(e) >= 0).sort((a, b) => at(a) - at(b) || a.alignment_ask_ids.length - b.alignment_ask_ids.length);
            out.push({ id: `ask-new-${x.id}`, label: x.label, subject: SUBJECT[x.id] || low(x.label), category: area.id, isNew: true, effects: efs,
              searched: x.precedents_note || "", wording: x.example, resolved: asVerb(x.example), about: x.practice, covers: [...(x.required_by || []), ...(x.committed || [])] });
          });
          area.effects.filter((e) => !(e.ask_ids || []).some((id) => filed.get(id) === area.id) && (area.id !== "frontier-safety" || !(e.alignment_ask_ids || []).length)).forEach((e) => {
            out.push({ id: `ask-new-${e.id}`, label: e.label, subject: low(e.label), category: area.id, isNew: true, effects: [e], searched: "",
              wording: "", resolved: `issue a report, at reasonable cost and omitting proprietary information, on how the Company identifies and addresses risks related to ${low(e.label)}`,
              about: e.company_levers || e.what, covers: e.policy || [] });
          });
        });
        this.list = out;
        return out;
      });
      return this.loading;
    },
  };
  const D = () => window.DATA || {};
  const askOf = (id) => ((D().asks && D().asks.asks) || []).concat(window.NEW_ASKS.list).find((a) => a.id === id);
  const coOf = (k) => (D().companies || []).find((c) => (c.id || c.ticker) === k || c.ticker === k);
  const orgName = (id) => (id === PRIVATE ? "a private investor" : (((D().graph && D().graph.nodes) || []).find((n) => n.id === id) || {}).label || "");
  const keyOf = (p) => `${p.co}~${p.ask}`;
  // A post is named like every proposal on record: "Microsoft 2026: Report on …" (owner, 2026-12-10: "make all the names
  // be in the same formatting").
  window.postedName = (co, r) => `${co} ${new Date(r.created_at || Date.now()).getFullYear()}${r.planned ? ", not posted" : ""}: ${String(r.summary || "").replace(/^./, (x) => x.toUpperCase()).replace(/\.$/, "")}`;

  // ---------- Posts ----------
  let rows = null, loading = null, shown = -1, note = "", scope = "all";
  const me = () => { const st = window.BOARD_LIVE ? window.BOARD_LIVE.state() : {}; return (st.signedIn && st.name) || ""; };
  const isMine = (r) => !!me() && r.display_name === me();

  // Everyone's posts, loaded once (the map and the People section both use them).
  function load(force) {
    if (!window.BOARD_LIVE) return Promise.resolve([]);
    if (!loading || force) {
      loading = window.BOARD_LIVE.engagements().then((r) => { rows = r; note = ""; publish(); return r; })
        .catch(() => { rows = rows || []; note = "Engagements posted here could not be loaded just now."; publish(); return rows; });
    }
    return loading;
  }
  // The engagements planned in this browser: saved ones, and the one open in Plan an engagement.
  function plans() {
    const out = window.SAVED_PLANS ? window.SAVED_PLANS.list().slice() : [];
    const g = window.PLANNER && window.PLANNER.get ? window.PLANNER.get() : null;
    if (g && g.S.co && g.S.ask && !out.some((p) => keyOf(p) === keyOf(g.S))) out.unshift({ co: g.S.co, ask: g.S.ask, mine: g.S.mine || "", open: true });
    return out.filter((p) => coOf(p.co) && askOf(p.ask));
  }
  // Planned and not posted: drawn under Yours only, from this browser.
  const unposted = () => plans().filter((p) => !p.posted && !(rows || []).some((r) => isMine(r) && r.company === coOf(p.co).ticker && r.ask_id === p.ask))
    .map((p) => ({ id: `plan-${p.co}-${p.ask}`, planned: true, company: coOf(p.co).ticker, ask_id: p.ask, area: askOf(p.ask).category, stage: "planned", summary: askOf(p.ask).label,
      fund_id: p.mine && p.mine !== PRIVATE ? p.mine : null, display_name: "you" }));
  function publish() {
    const posts = rows || [], yours = posts.filter(isMine), draft = scope === "yours" ? unposted() : [];
    shown = window.netPosted ? window.netPosted(scope === "yours" ? yours.concat(draft) : posts) : -1;
    const n = scope === "yours" ? yours.length : posts.length, st = document.getElementById("eg-loadnote");
    if (st) st.textContent = [note,
      scope === "yours" ? `${n} posted by you${draft.length ? `, and ${draft.length} planned but not posted, which only you can see` : ""}.${me() || n ? "" : " Sign in on a post form to see the ones you posted."}`
        : note ? "" : n ? `${n} ${n === 1 ? "engagement" : "engagements"} posted here so far.` : "No engagements posted here yet.",
      "Posted engagements have a dashed edge; proposals already on record are faint."].filter(Boolean).join(" ");
    drawPosted(scope === "yours" ? yours : posts);
    if (window.peopleRefresh) window.peopleRefresh();
  }
  // The same posts in words, newest first, so a poster can be found and contacted without hunting for a dot.
  function drawPosted(list) {
    const box = document.getElementById("eg-posted");
    if (!box) return;
    box.hidden = !list.length;
    if (!list.length) return;
    box.querySelector("summary").textContent = `See ${list.length === 1 ? "it" : `all ${list.length}`} as a list`;
    box.querySelector("ul").innerHTML = list.slice().reverse().map((r) => {
      const c = coOf(r.company), who = [r.fund_name, `posted by ${r.display_name}`, r.stage].filter(Boolean).join(" · ");
      return `<li><div class="eg-plan"><p><strong>${esc(window.postedName(c ? c.name : r.company, r))}</strong><br><span class="ticker">${esc(who)}</span></p>
        <p class="eg-plan-do">${r.person_url ? `<a class="bd-btn bd-btn-quiet" href="${esc(r.person_url)}" target="_blank" rel="noopener nofollow" aria-label="${esc(`Reach out to ${r.person_name || r.display_name}`)}">Reach out</a>` : ""}<button type="button" class="linklike" data-dot="posted-${esc(r.id)}">Show on the map</button></p></div></li>`;
    }).join("");
    box.querySelectorAll("[data-dot]").forEach((b) => b.addEventListener("click", () => showDot(b.dataset.dot)));
  }
  // Bring the map into view and open one post on it.
  function showDot(id) {
    const g = document.querySelector(".net-graph-wrap");
    if (g) g.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if (window.focusNetworkNode) window.focusNetworkNode(id, true); // the whole map, not zoomed in (owner, 2026-12-11)
  }
  // People who chose to add themselves, for the People section.
  window.POSTED_PEOPLE = () => (rows || []).filter((r) => r.person_name && r.person_url).map((r) => ({
    id: "posted-" + r.id, name: r.person_name, org_name: r.fund_name || (r.fund_id ? r.fund_id : "Not affiliated"), title: r.person_title || "",
    ai_focus: `Posted on this site: ${r.summary}`, profile_url: r.person_url, posted: true,
  }));

  // ---------- The emailed sign-in link opens a new tab: carry the plan and what was typed across it ----------
  // What was typed is saved as you go (plans.js WORK); this only remembers that a post was under way, so the page
  // opens at the post form. It does not depend on the sign-in code in the address: an expired link has none.
  let back = window.WORK ? window.WORK.get().posting || null : null;
  if (back) { window.WORK.set({ posting: null }); if (Date.now() - back.at > 864e5) back = null; }
  window.ENGAGE_RETURN = back;

  // ---------- The post form, at the bottom of a plan and under a plan on the map tab ----------
  // uid keeps the two forms' element ids apart; getPlan() gives { co, ask, mine } at the moment of posting.
  function postForm(box, uid, getPlan) {
    const funds = ((D().graph && D().graph.nodes) || []).filter((n) => n.type === "investor" || n.type === "coalition").sort((a, b) => a.label.localeCompare(b.label));
    const inp = `form="${uid}-form"`;
    box.innerHTML = `<p class="eg-what"></p>
      <form id="${uid}-form" class="eg-form" novalidate>
        <label class="eg-wide">What you are asking the company to do <textarea name="summary" required minlength="10" maxlength="400" rows="2"></textarea></label>
        <div class="eg-grid">
          <label>Stage <select name="stage">${STAGES.map((s) => `<option value="${esc(s)}">${esc(s[0].toUpperCase() + s.slice(1))}</option>`).join("")}</select></label>
          <label>Investor shown on the map (optional) <input name="fund" list="${uid}-funds" maxlength="120" placeholder="Blank: no investor shown" autocomplete="off"><datalist id="${uid}-funds">${funds.map((f) => `<option value="${esc(f.label)}"></option>`).join("")}</datalist></label>
        </div>
        <details class="eg-me"><summary>Let other investors reach you (optional)</summary>
          <p class="note">Lists you in the People section as open to meeting. Your name and link are public, and other investors use the link to contact you.</p>
          <div class="eg-grid">
            <label>Your name <input name="person_name" maxlength="80" autocomplete="name"></label>
            <label>Your title <input name="person_title" maxlength="120" autocomplete="organization-title"></label>
            <label>Profile link, for example LinkedIn <input name="person_url" type="url" placeholder="https://" autocomplete="url"></label>
          </div></details>
        <label class="bd-check"><input type="checkbox" name="ok"> This describes my own plan or public facts. It contains nothing a company told me in confidence.</label>
      </form>
      <div class="bd-acct" id="${uid}-acct"></div>
      <p class="note">Posts are public and appear on the map at once, with the name you give. Names are not checked by this site. A post is not a call for anyone to vote a certain way. If you work at an investment firm, check its policy first.</p>
      <p class="eg-do"><button type="submit" ${inp} class="bd-btn">Post to the map</button> <span class="ticker eg-msg" role="status"></span></p>`;
    const f = box.querySelector("form"), msg = box.querySelector(".eg-msg"), acct = box.querySelector(".bd-acct"), v = (k) => f.elements[k].value.trim();
    let key = "";
    const touched = new Set();
    f.addEventListener("input", (e) => {
      touched.add(e.target.name); msg.textContent = "";
      // Saved as you type; the confidentiality tick is asked for again each time.
      if (window.WORK) window.WORK.save(getPlan(), { fields: Object.fromEntries(FIELDS.filter((k) => touched.has(k)).map((k) => [k, f.elements[k].value])) });
    });
    const FIELDS = ["summary", "stage", "fund", "person_name", "person_title", "person_url"];
    // Follow the plan: its ask and investor fill the form until the reader types over them.
    const follow = () => {
      const p = getPlan(), c = p && coOf(p.co), a = p && askOf(p.ask);
      if (!c || !a) return;
      box.querySelector(".eg-what").innerHTML = `<strong>${esc(c.name)}: ${esc(a.label)}</strong>${p.mine ? ` <span class="ticker">for ${esc(orgName(p.mine))}</span>` : ""}`;
      if (keyOf(p) !== key) {
        key = keyOf(p); touched.delete("summary"); msg.textContent = "";
        const saved = (window.WORK && window.WORK.of(p).fields) || {};
        FIELDS.forEach((k) => { if (saved[k] != null) { f.elements[k].value = saved[k]; touched.add(k); } });
        if (["person_name", "person_title", "person_url"].some((k) => saved[k])) box.querySelector(".eg-me").open = true;
      }
      const asked = (window.WORK && window.WORK.of(p).request) || ""; // what the reader wrote above the document
      if (!touched.has("summary")) f.elements.summary.value = asked ? (asked[0].toUpperCase() + asked.slice(1)).slice(0, 400) : a.isNew ? (a.wording || `Report on how it addresses risks related to ${a.subject}`).replace(/^Shareholders request (that the Board )?/, "").replace(/^./, (x) => x.toUpperCase()).slice(0, 400) : (window.PLANNER_DOCS && window.PLANNER_DOCS.askTitle(a.id, a.label)) || a.label;
      if (!touched.has("fund")) f.elements.fund.value = p.mine && p.mine !== PRIVATE ? orgName(p.mine) : "";
    };
    follow();
    // Sign-in loads a library from outside the site, so wait until the form is nearly on screen.
    const mount = () => { if (window.BOARD_LIVE) window.BOARD_LIVE.mountAccount(acct, { quick: true }); };
    if ("IntersectionObserver" in window) { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); mount(); } }, { rootMargin: "300px" }); io.observe(box); } else mount();
    acct.addEventListener("submit", (e) => {
      if (e.target.dataset.act !== "email") return;
      const p = getPlan();
      if (!p || !p.co || !p.ask) return;
      if (window.SAVED_PLANS) window.SAVED_PLANS.add(p);
      if (window.WORK) { window.WORK.save(p, {}); window.WORK.set({ posting: { at: Date.now(), key: keyOf(p) } }); }
    }, true);
    const typedName = () => { const i = acct.querySelector("[data-quick]"); return i ? i.value.trim() : ""; };
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const p = getPlan(), c = p && coOf(p.co), a = p && askOf(p.ask), st = window.BOARD_LIVE ? window.BOARD_LIVE.state() : {};
      const miss = !c || !a ? "Choose a company and an ask first." : v("summary").length < 10 ? "Say in a sentence what you are asking for."
        : (v("person_name") || v("person_title") || v("person_url")) && !(v("person_name") && v("person_url")) ? "To let others reach you, add both your name and a profile link, or leave all three boxes blank."
        : v("person_url") && !/^https:\/\//.test(v("person_url")) ? "The profile link should start with https://."
        : !f.elements.ok.checked ? "Tick the box to confirm this contains nothing told to you in confidence."
        : st.quick && !st.name ? window.BOARD_LIVE.nameProblem(typedName())
        : !st.signedIn ? "Sign in with the box above first." : !st.name ? "Choose your display name in the box above first." : "";
      if (miss) { msg.textContent = miss; return; }
      const fund = funds.find((x) => x.label.toLowerCase() === v("fund").toLowerCase());
      msg.textContent = "Posting…";
      try {
        if (st.quick && !st.name) await window.BOARD_LIVE.postAs(typedName());
        await window.BOARD_LIVE.engage({
          company: c.ticker, ask_id: a.id, area: a.category, effect: a.isNew && a.effects.length === 1 ? a.effects[0].id : null, summary: v("summary"), stage: v("stage"),
          fund_id: fund ? fund.id : null, fund_name: v("fund") ? (fund ? fund.label : v("fund")) : null,
          person_name: v("person_name") || null, person_title: v("person_title") || null, person_url: v("person_url") || null,
        });
      } catch (err) { msg.textContent = err.message; return; }
      if (window.SAVED_PLANS) window.SAVED_PLANS.add({ co: p.co, ask: p.ask, mine: p.mine || "", posted: new Date().toLocaleDateString("en-CA") });
      const say = `Posted. <a href="#mapeng" data-seen>See it on the map</a>, where other investors can find it${v("person_url") ? " and reach you" : ""}.`;
      await load(true);
      const mine = (rows || []).filter((r) => isMine(r) && r.company === c.ticker && r.ask_id === a.id).pop();
      // The link opens the map at this post: once the tab and its graph are drawn (tried for up to 8 s).
      const tell = (el) => {
        el.innerHTML = say;
        el.querySelector("[data-seen]").addEventListener("click", () => {
          if (!mine) return;
          let n = 0;
          const go = () => {
            const g = document.querySelector(".net-graph-wrap");
            if (shown > 0 && g && g.offsetParent && document.getElementById("eg-loadnote")) setTimeout(() => showDot(`posted-${mine.id}`), 700);
            else if (n++ < 40) setTimeout(go, 200);
          };
          setTimeout(go, 200);
        });
      };
      if (msg.isConnected) tell(msg);
      // Plan an engagement clears for the next plan and repeats this message at its top (planner.js).
      document.dispatchEvent(new CustomEvent("engagementposted", { detail: { key: keyOf(p), tell } }));
    });
    const reset = () => { f.reset(); touched.clear(); key = ""; msg.textContent = ""; box.querySelector(".eg-me").open = false; };
    return { follow, reset };
  }

  // ---------- Map your engagement ----------
  let openKey = "", litKey = "";
  // Where one of your plans sits on the map: its posted dot, or, before posting, its planned dot under Yours.
  function showPlan(k) {
    const p = plans().find((x) => keyOf(x) === k);
    if (!p) return;
    litKey = k;
    document.querySelectorAll("#eg-plans li[data-key]").forEach((li) => li.classList.toggle("on", li.dataset.key === k));
    const co = coOf(p.co).ticker, row = (rows || []).find((r) => isMine(r) && r.company === co && r.ask_id === p.ask);
    if (!row && scope !== "yours") { const y = document.querySelector('#tab-mapeng [data-scope="yours"]'); if (y) y.click(); }
    showDot(row ? `posted-${row.id}` : `posted-plan-${p.co}-${p.ask}`);
  }
  // Buttons (user feedback, 2026-12-14: "the difference between edit and update doesn't make sense"): Post shares
  // a plan on the map, Post update adds a progress note once it is posted, Edit plan reopens it in the planner,
  // Remove deletes it from this browser. Each has a title saying so.
  function drawPlans() {
    const box = document.getElementById("eg-plans");
    if (!box) return;
    const list = plans(), day = (d) => (window.DATES ? window.DATES.long(d) : d);
    box.innerHTML = list.length ? `<ul class="eg-plans">${list.map((p) => {
      const k = keyOf(p), name = `${coOf(p.co).name}: ${askOf(p.ask).label}`, open = k === openKey;
      const code = window.SAVED_PLANS ? window.SAVED_PLANS.code(p) : k;
      return `<li data-key="${esc(k)}"${k === litKey ? ' class="on"' : ""}><div class="eg-plan"><p><button type="button" class="eg-plan-name" data-show="${esc(k)}" aria-label="${esc(`Show ${name} on the map`)}">${esc(name)}</button> <span class="ticker">${p.mine ? `for ${esc(orgName(p.mine))} · ` : ""}${p.posted ? `posted ${esc(day(p.posted))}` : "not posted"}</span></p>
        <p class="eg-plan-do"><button type="button" class="bd-btn bd-btn-quiet" data-post="${esc(k)}" aria-expanded="${open}" title="${p.posted ? "Add a progress note to the plan you posted" : "Share this plan on the map of everyone's engagements"}" aria-label="${esc(`${p.posted ? "Post an update to" : "Post"} ${name}`)}">${open ? "Close" : p.posted ? "Post update" : "Post"}</button>
          <a class="bd-btn bd-btn-quiet" href="?plan=${esc(code)}#planner" title="Change the company, risk or investor in Plan an engagement" aria-label="${esc(`Edit ${name}`)}">Edit plan</a>${p.open ? ` <span class="eg-slot-ph" aria-hidden="true"></span>` : ` <button type="button" class="bd-btn bd-btn-quiet" data-rm="${esc(k)}" title="Delete this plan from this browser" aria-label="${esc(`Remove ${name} from your plans`)}">Remove</button>`}</p></div>${open ? `<div class="eg-slot"></div>` : ""}</li>`;
    }).join("")}</ul>` : `<p class="status-note">None yet. <a href="#planner">Plan an engagement</a> and it appears here, ready to post.</p>`;
    const slot = box.querySelector(".eg-slot");
    if (slot) { const p = list.find((x) => keyOf(x) === openKey); postForm(slot, "egm", () => p); }
    box.querySelectorAll("[data-post]").forEach((b) => b.addEventListener("click", () => {
      openKey = openKey === b.dataset.post ? "" : b.dataset.post;
      drawPlans();
      const again = box.querySelector(`[data-post="${CSS.escape(b.dataset.post)}"]`);
      if (again) again.focus({ preventScroll: true });
    }));
    // Selecting a plan, by its name or anywhere on its box that is not a button or link, lights it on the map.
    box.querySelectorAll("li[data-key]").forEach((li) => li.addEventListener("click", (e) => {
      if (e.target.closest("a, button:not(.eg-plan-name), input, textarea, select, .eg-slot")) return;
      showPlan(li.dataset.key);
    }));
    box.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => {
      const p = list.find((x) => keyOf(x) === b.dataset.rm);
      if (p) window.SAVED_PLANS.remove(p);
      document.getElementById("eg-h-plans").focus({ preventScroll: true });
    }));
  }
  function build(el) {
    // Straight to your engagements, then the map (owner, 2026-12-14: no heading or intro above them).
    el.innerHTML = `<h2 class="visually-hidden">Map your engagement</h2>
      <section class="pl-card" aria-labelledby="eg-h-plans"><h3 id="eg-h-plans" tabindex="-1">Your planned engagements</h3>
        <div id="eg-plans"></div></section>
      <div class="eg-filter"><div class="seg" role="group" aria-label="Whose engagements the map shows">
        <button type="button" data-scope="all" aria-pressed="true">Everyone's</button><button type="button" data-scope="yours" aria-pressed="false">Yours</button></div>
        <p class="ticker" id="eg-loadnote" role="status"></p></div>
      <details class="eg-posted" id="eg-posted" hidden><summary></summary><ul class="eg-plans"></ul></details>`;
    if (back) openKey = back.key;
    el.querySelectorAll("[data-scope]").forEach((b) => b.addEventListener("click", () => {
      scope = b.dataset.scope;
      el.querySelectorAll("[data-scope]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      publish();
    }));
    // A change to the saved plans redraws the list, unless a form is open (it would lose what was typed).
    document.addEventListener("savedplans", () => { if (!document.querySelector("#eg-plans .eg-slot")) drawPlans(); if (scope === "yours") publish(); });
    if (window.BOARD_LIVE) window.BOARD_LIVE.on(() => { if (rows) publish(); });
  }

  window.ENGAGE = {
    load,
    // Leaving the tab puts everyone's posts back on the Proposals graph (app.js).
    leave() {
      if (scope === "all") return;
      const b = document.querySelector('#tab-mapeng [data-scope="all"]');
      if (b) b.click();
    },
    postForm,
    render() {
      const el = document.getElementById("tab-mapeng");
      if (!el) return;
      // The site's data loads after the first view is shown: wait for it (up to 20 s) before building the view.
      if (!(D().companies && D().companies.length && D().asks && D().graph)) {
        el.dataset.waits = String(Number(el.dataset.waits || 0) + 1);
        if (Number(el.dataset.waits) < 100) setTimeout(() => window.ENGAGE.render(), 200);
        return;
      }
      window.NEW_ASKS.load().then(() => {
        if (!el.dataset.built) { el.dataset.built = "1"; build(el); }
        if (!document.querySelector("#eg-plans .eg-slot")) drawPlans();
        // The graph may be drawn after the posts arrive: add them once it exists.
        // Posts loaded before this tab was built (after posting from the planner) still need its count and list filled in.
        load().then(() => { if (shown < 0 || scope === "yours" || !document.getElementById("eg-loadnote").textContent) publish(); });
      });
    },
  };
})();
