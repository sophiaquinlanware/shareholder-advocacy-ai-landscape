// Saved plans: the company-and-ask plans a visitor keeps from Plan an engagement, so Scenario modelling can list them
// and test one (owner, 2026-12-10: "a list ... of the proposals or engagements you have planned"). Kept in this
// browser only (localStorage); nothing is sent anywhere. A plan is { co, ask, mine, saved, posted? }: company id, ask
// id, the visitor's own organization id (optional), the date it was saved and, if suggested for the Prediction board
// from the planner, the date it was posted.
(() => {
  // The visitor's own calendar day, for "saved" and "made" dates. toISOString is UTC: a day ahead in the Americas
  // every evening.
  window.LOCAL_DAY = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const KEY = "planner-plans-v1";
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage blocked: not kept */ } };
  const same = (a, b) => a.co === b.co && a.ask === b.ask;
  // The same code the planner puts in the address (?plan=co~ask~org).
  const code = (p) => [p.co, p.ask, p.mine].map((v) => encodeURIComponent(v || "")).join("~").replace(/~+$/, "");
  const parse = (s) => { const [co, ask, mine] = String(s || "").split("~").map((x) => { try { return decodeURIComponent(x); } catch (e) { return ""; } }); return { co: co || "", ask: ask || "", mine: mine || "" }; };
  // Work in progress, saved as you go (owner, 2026-12-10: "when you come back your work is saved"): the plan open in the
  // planner and, for each company and ask, the step, the edited draft, the wording and the post form. This browser only.
  const WORK = "planner-work-v1";
  const keyOf = (p) => `${p.co}~${p.ask}`;
  const readWork = () => { try { const v = JSON.parse(localStorage.getItem(WORK) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } };
  const writeWork = (v) => { try { localStorage.setItem(WORK, JSON.stringify(v)); } catch (e) { /* storage blocked or full: kept for this visit only */ } };
  window.WORK = {
    get: readWork,
    of: (p) => (readWork().plans || {})[keyOf(p)] || {},
    setPlan(p) { const w = readWork(); w.plan = { co: p.co || "", ask: p.ask || "", mine: p.mine || "", area: p.area || "" }; writeWork(w); },
    // Add to what is kept for one company and ask; the 20 most recently edited are kept.
    save(p, patch) {
      if (!p || !p.co || !p.ask) return;
      const w = readWork(), k = keyOf(p), now = { ...((w.plans || {})[k] || {}), ...patch };
      const rest = Object.entries(w.plans || {}).filter(([x]) => x !== k).slice(0, 19);
      w.plans = Object.fromEntries([[k, now], ...rest]);
      if (!w.plan || keyOf(w.plan) !== k) w.plan = { co: p.co, ask: p.ask, mine: p.mine || "", area: p.area || "" };
      writeWork(w);
    },
    set(patch) { writeWork({ ...readWork(), ...patch }); },
    forget(p) { const w = readWork(); if (w.plans) delete w.plans[keyOf(p)]; writeWork(w); },
  };
  window.SAVED_PLANS = {
    list: read,
    has: (p) => read().some((x) => same(x, p)),
    // Newest first; saving a plan again moves it to the top and keeps its organization up to date.
    add(p) {
      if (!p || !p.co || !p.ask) return;
      const day = window.LOCAL_DAY();
      const had = read().find((x) => same(x, p)) || {};
      // posted: the day the plan was suggested for the Prediction board from Plan an engagement (kept once set).
      const posted = p.posted || had.posted || "";
      write([{ co: p.co, ask: p.ask, mine: p.mine || "", saved: day, ...(posted ? { posted } : {}) }].concat(read().filter((x) => !same(x, p))).slice(0, 30));
      document.dispatchEvent(new CustomEvent("savedplans"));
    },
    remove(p) { window.WORK.forget(p); write(read().filter((x) => !same(x, p))); document.dispatchEvent(new CustomEvent("savedplans")); },
    code,
    parse,
  };
})();
