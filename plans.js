// Saved plans: the company-and-ask plans a visitor keeps from Plan an engagement, so Scenario modelling can list them
// and test one (owner, 2026-12-10: "a list ... of the proposals or engagements you have planned"). Kept in this
// browser only (localStorage); nothing is sent anywhere. A plan is { co, ask, mine, saved, posted? }: company id, ask
// id, the visitor's own organization id (optional), the date it was saved and, if suggested for the Prediction board
// from the planner, the date it was posted.
(() => {
  const KEY = "planner-plans-v1";
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage blocked: not kept */ } };
  const same = (a, b) => a.co === b.co && a.ask === b.ask;
  // The same code the planner puts in the address (?plan=co~ask~org).
  const code = (p) => [p.co, p.ask, p.mine].map((v) => encodeURIComponent(v || "")).join("~").replace(/~+$/, "");
  const parse = (s) => { const [co, ask, mine] = String(s || "").split("~").map((x) => { try { return decodeURIComponent(x); } catch (e) { return ""; } }); return { co: co || "", ask: ask || "", mine: mine || "" }; };
  window.SAVED_PLANS = {
    list: read,
    has: (p) => read().some((x) => same(x, p)),
    // Newest first; saving a plan again moves it to the top and keeps its organization up to date.
    add(p) {
      if (!p || !p.co || !p.ask) return;
      const day = new Date().toISOString().slice(0, 10);
      const had = read().find((x) => same(x, p)) || {};
      // posted: the day the plan was suggested for the Prediction board from Plan an engagement (kept once set).
      const posted = p.posted || had.posted || "";
      write([{ co: p.co, ask: p.ask, mine: p.mine || "", saved: day, ...(posted ? { posted } : {}) }].concat(read().filter((x) => !same(x, p))).slice(0, 30));
      document.dispatchEvent(new CustomEvent("savedplans"));
    },
    remove(p) { write(read().filter((x) => !same(x, p))); document.dispatchEvent(new CustomEvent("savedplans")); },
    code,
    parse,
  };
})();
