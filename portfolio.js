// Your portfolio on the AI value chain (owner, 2026-12-14: "insert your portfolio and then see where you are on the
// value chain, power dynamics there, and how that connects ... if you're invested in different layers of the value
// chain"). Built on the model valuechain.js exposes (window.VC_MODEL); it adds no data of its own.
//
// The list never leaves the browser: it is parsed here, kept in localStorage on this device, and sent nowhere.
// Everything shown is arithmetic on the reader's own list plus the site's sourced ties and values. No scores, no
// targets, nothing that says what to hold (PRODUCT.md, Never claim 2 and 5).
(() => {
  const KEY = "vc-portfolio-v1";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const src = (u) => (u ? ` <a class="src" href="${esc(u)}" target="_blank" rel="noopener">[source]</a>` : "");
  const pct = (x) => (x > 0 && x < 0.005 ? "<1%" : `${Math.round(x * 100)}%`);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  const store = {
    get() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } },
    set(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* storage blocked: this visit only */ } },
  };
  // A made-up list for trying the tool; it is no investor's holdings.
  const SAMPLE = "Ticker, weight %, manager\nMSFT, 9, Manager A\nNVDA, 7, Manager A\nAMZN, 6, Manager B\nGOOGL, 6, Manager B\nTSM, 4, Manager A\nAVGO, 3, Manager C\nEQIX, 2, Manager C\nNEE, 2, Manager C\nCRM, 2, Manager B\nAcme Robotics (private), 3, Manager D";

  // Names written several ways in holdings files.
  const ALIAS = { goog: "alphabet", google: "alphabet", fb: "meta-platforms", facebook: "meta-platforms", meta: "meta-platforms", xai: "spacex", "taiwan semiconductor manufacturing": "tsmc", "taiwan semiconductor": "tsmc", tsmc: "tsmc", "2330": "tsmc", nextera: "nextera-energy", "samsung": "samsung-electronics", hynix: "sk-hynix", "alibaba": "alibaba-group", tencent: "tencent-holdings", softbank: "softbank-group", disney: "walt-disney", "warner bros": "warner-bros-discovery", palantir: "palantir-technologies" };
  const SUFFIX = /\b(incorporated|inc|corporation|corp|company|co|ltd|limited|plc|sa|ag|nv|se|group|holdings?|technolog(y|ies)|platforms|class [abc]|cl [abc]|common stock|ordinary shares|ord|adrs?|ads|shares?)\b/g;
  const norm = (s) => String(s).toLowerCase().replace(/&/g, " and ").replace(/\(.*?\)/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(SUFFIX, " ").replace(/\s+/g, " ").trim();
  const NUM = /^\$?\s*-?[\d,]*\.?\d+\s*(%|k|m|mm|mn|million|b|bn|billion)?$/i;
  const num = (s) => {
    const m = String(s).trim().match(/^\$?\s*(-?[\d,]*\.?\d+)\s*(%|k|m|mm|mn|million|b|bn|billion)?$/i);
    if (!m) return null;
    const x = Number(m[1].replace(/,/g, "")), u = (m[2] || "").toLowerCase();
    return x * ({ k: 1e3, m: 1e6, mm: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9 }[u] || 1);
  };
  const TICKERISH = /^\$?[A-Z0-9.]{1,7}$/;

  // One row per holding: "MSFT", "MSFT, 4.2", "Microsoft, $12m, Manager A", or a single line of tickers.
  function parse(text) {
    const out = [];
    const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    lines.forEach((line, i) => {
      let cells = line.split(/\t|,(?=\s*\S)|;/).map((c) => c.trim()).filter(Boolean);
      if (i === 0 && /^(ticker|symbol|name|holding|company|security|issuer)\b/i.test(cells[0] || "")) return;
      // A single line of tickers separated by spaces or commas.
      if (cells.length === 1 && /\s/.test(line) && line.split(/\s+/).every((t) => TICKERISH.test(t))) cells = line.split(/\s+/);
      if (cells.length > 1 && cells.every((c) => TICKERISH.test(c) && !NUM.test(c))) { cells.forEach((c) => out.push({ raw: c, weight: null, manager: null })); return; }
      // The holding comes first (a numeric ticker such as 2330 stays a holding); then a weight and a manager.
      const [first, ...rest] = cells;
      const w = rest.find((c) => NUM.test(c));
      out.push({ raw: first, weight: w != null ? num(w) : null, manager: rest.find((c) => c !== w) || null });
    });
    return out;
  }

  function matcher(M) {
    const byTicker = new Map(), byName = new Map();
    M.ids().forEach((id) => {
      const c = M.co(id);
      if (c.ticker) byTicker.set(String(c.ticker).toUpperCase(), id);
      byName.set(norm(c.name), id);
      byName.set(norm(String(c.name).replace(/\s*\(.*\)\s*$/, "")), id);
    });
    const names = [...byName.keys()];
    return (raw) => {
      const t = raw.replace(/^\$/, "").toUpperCase(), n = norm(raw);
      if (byTicker.has(t)) return byTicker.get(t);
      if (ALIAS[n] && M.co(ALIAS[n])) return ALIAS[n];
      if (byName.has(n)) return byName.get(n);
      if (n.length >= 4) { const hit = names.filter((k) => k.startsWith(n + " ") || n.startsWith(k + " ")); if (hit.length === 1) return byName.get(hit[0]); }
      return null;
    };
  }

  // The reader's list against the model: holdings found and not found, shares by stage, ties among holdings,
  // routes to the frontier labs, and reliance on one customer.
  function analyse(M, rows) {
    const match = matcher(M);
    const weighted = rows.length && rows.every((r) => r.weight != null && r.weight > 0);
    const held = new Map(), missing = new Map();
    rows.forEach((r) => {
      const id = match(r.raw), w = weighted ? r.weight : 1;
      const into = id ? held : missing, k = id || r.raw;
      if (!into.has(k)) into.set(k, { w: 0, managers: new Set(), raw: r.raw });
      const h = into.get(k);
      h.w += w;
      if (r.manager) h.managers.add(r.manager);
    });
    const total = [...held.values(), ...missing.values()].reduce((s, h) => s + h.w, 0) || 1;
    const stage = (id) => M.roleOf(id);
    const label = (role) => (window.ROLES ? window.ROLES.label(role) : role) || role;
    // The map's own spread: market value of every company in the model at each stage, from the sourced values.
    const mv = new Map(M.flow.map((r) => [r, 0]));
    M.ids().forEach((id) => { const v = M.val(id); const r = stage(id); if (v && v.usd_bn && mv.has(r)) mv.set(r, mv.get(r) + v.usd_bn); });
    const mvTotal = [...mv.values()].reduce((s, x) => s + x, 0) || 1;
    const stages = M.flow.map((r) => {
      const ids = [...held.keys()].filter((id) => stage(id) === r);
      return { r, label: label(r), ids, share: ids.reduce((s, id) => s + held.get(id).w, 0) / total, map: mv.get(r) / mvTotal };
    });
    const isHeld = (id) => held.has(id);
    const inside = M.ties.filter((t) => isHeld(t.from) && isHeld(t.to));
    // One tie from a holding to a frontier lab, or a holding that is a lab.
    const labs = new Map();
    held.forEach((_, id) => {
      if (stage(id) === "labs") { if (!labs.has(id)) labs.set(id, []); labs.get(id).push({ direct: true, via: id }); }
      M.ties.forEach((t) => {
        const other = t.from === id ? t.to : t.to === id ? t.from : null;
        if (!other || stage(other) !== "labs" || other === id) return;
        if (!labs.has(other)) labs.set(other, []);
        labs.get(other).push({ via: id, t });
      });
    });
    const reliance = [...held.keys()].map((id) => ({ id, mc: M.mainCustomer(id) })).filter((x) => x.mc).sort((a, b) => b.mc.share_pct - a.mc.share_pct);
    const managers = new Map();
    [...held.entries(), ...missing.entries()].forEach(([k, h]) => h.managers.forEach((m) => {
      if (!managers.has(m)) managers.set(m, { w: 0, found: [], missing: 0 });
      const g = managers.get(m);
      g.w += h.w / h.managers.size;
      if (held.has(k) && held.get(k) === h) g.found.push(k); else g.missing++;
    }));
    return { weighted, held, missing, total, stages, inside, labs, reliance, managers };
  }

  // Marks on the chart: a green ring on each holding, the rest faded, ties between two holdings drawn strongly.
  function mark(A) {
    if (typeof d3 === "undefined") return;
    const on = !!(A && A.held.size);
    d3.select("#vc-flow").classed("vc-port-on", on);
    d3.selectAll("#vc-flow g.vc-co").each(function ([id]) {
      const g = d3.select(this);
      g.selectAll("circle.vc-held").remove();
      const mine = on && A.held.has(id);
      g.classed("vc-mine", mine).classed("vc-faint", on && !mine);
      if (mine) g.insert("circle", ":first-child").attr("class", "vc-held").attr("r", Number(g.select("circle.vc-dot").attr("r")) + 9);
    });
    d3.selectAll("#vc-flow path.vc-tie").classed("vc-tie-mine", (t) => on && A.held.has(t.from) && A.held.has(t.to));
  }

  let A = null;
  function render(text) {
    const box = document.getElementById("vc-port-body"), M = window.VC_MODEL;
    if (!box || !M) return;
    const rows = parse(text);
    A = rows.length ? analyse(M, rows) : null;
    mark(A);
    const short = (id) => String(M.name(id)).replace(/\s*\(.*\)\s*$/, "");
    const go = (id) => `<button type="button" class="linklike" data-port-co="${esc(id)}">${esc(short(id))}</button>`;
    const intro = `<p class="status-note">Paste a list of holdings: tickers or company names, one per line, with a weight (percent or dollars) and the manager who holds it if you like. It stays on this device: nothing is uploaded or sent anywhere. Holdings in the model get a green ring on the chart above; ties between two of them are drawn darker.</p>`;
    const form = `<div class="vc-port-form"><label for="vc-port-in" class="visually-hidden">Your holdings</label>
      <textarea id="vc-port-in" rows="6" spellcheck="false" placeholder="MSFT, 4.2, Manager A&#10;NVDA, 3.1&#10;Taiwan Semiconductor, $12m">${esc(text)}</textarea>
      <div class="vc-port-btns"><button type="button" class="chip" id="vc-port-go">Show on the chart</button><button type="button" class="chip" id="vc-port-sample">Try a made-up sample</button><button type="button" class="chip" id="vc-port-clear"${text ? "" : " hidden"}>Clear</button></div></div>`;
    let res = "";
    if (A) {
      const nHeld = A.held.size, nMiss = A.missing.size;
      const missShare = [...A.missing.values()].reduce((s, h) => s + h.w, 0) / A.total;
      const basis = A.weighted ? "by the weights you gave" : "by number of holdings (give every row a weight to use weights)";
      const top = Math.max(0.01, ...A.stages.map((s) => Math.max(s.share, s.map)));
      const bar = (x, cls) => `<span class="vc-port-bar ${cls}" style="--w:${Math.max(x > 0 ? 1.5 : 0, (x / top) * 100).toFixed(1)}"></span>`;
      const stageRows = A.stages.map((s) => `<tr><th scope="row">${esc(s.label)}</th>
        <td>${bar(s.share, "you")}<span class="vc-port-n">${pct(s.share)}</span></td>
        <td>${bar(s.map, "map")}<span class="vc-port-n">${pct(s.map)}</span></td>
        <td class="vc-port-who">${s.ids.length ? s.ids.map(go).join(", ") : "none"}</td></tr>`).join("");
      // One line per lab, then each holding that reaches it with the kinds of tie, each kind linked to its source.
      const labRows = [...A.labs.entries()]
        .map(([lab, vs]) => {
          const by = new Map();
          vs.forEach((v) => {
            if (!by.has(v.via)) by.set(v.via, []);
            if (!v.direct) by.get(v.via).push(v.t);
          });
          return { lab, by };
        })
        .sort((a, b) => b.by.size - a.by.size || short(a.lab).localeCompare(short(b.lab)))
        .map(({ lab, by }) => `<li><strong>${esc(short(lab))}</strong> <span class="ticker">through ${plural(by.size, "holding")}</span><span class="vc-port-via">${[...by.entries()].map(([h, ts]) => (ts.length ? `${go(h)}: ${ts.map((t) => `${esc(t.type)}${src(t.source_url)}`).join(", ")}` : `${go(h)}: you hold it directly`)).join("<br>")}</span></li>`)
        .join("");
      const insideRows = A.inside.map((t) => `<li>${go(t.from)} ${esc(M.phrase(t.type))} ${go(t.to)}${t.amt ? `, ${esc(M.amtText(t.amt))}` : ""}${src(t.source_url)}</li>`).join("");
      const relRows = A.reliance.map(({ id, mc }) => `<li>${go(id)}: ${esc(mc.share_pct)}% of ${esc(mc.measure || "revenue")} from ${esc(String(mc.counterparty_label || "one unnamed customer").replace(/^One /, "one "))}${mc.period ? ` (${esc(mc.period)})` : ""}${src(mc.source_url)}</li>`).join("");
      const mgrRows = [...A.managers.entries()].sort((a, b) => b[1].w - a[1].w).map(([m, g]) => {
        const st = [...new Set(g.found.map((id) => (A.stages.find((s) => s.ids.includes(id)) || {}).label).filter(Boolean))];
        return `<tr><th scope="row">${esc(m)}</th><td>${pct(g.w / A.total)}</td><td>${g.found.length ? g.found.map(go).join(", ") : "none in the model"}${g.missing ? ` <span class="ticker">+${g.missing} not in the model</span>` : ""}</td><td>${st.length ? esc(st.join("; ")) : "none"}</td></tr>`;
      }).join("");
      res = `<div class="vc-port-res" aria-live="polite">
        <p class="vc-port-sum"><strong>${plural(nHeld, "holding")} in the model</strong>${nMiss ? `, ${plural(nMiss, "not")} (${pct(missShare)} of the list)` : ""}. Shares are ${esc(basis)}.</p>
        <h4>Where the list sits along the value chain</h4>
        <div class="table-wrap"><table class="vc-port-t vc-port-stage"><thead><tr><th scope="col">Stage</th><th scope="col">Your list</th><th scope="col">All companies in the model<span class="vc-port-wide">, by market value</span></th><th scope="col">Your holdings there</th></tr></thead><tbody>${stageRows}</tbody></table></div>
        <p class="note">The second column is the share of market value at each stage among the companies in this model, from the values on the chart. It is a reference point, not a benchmark or a target. A holding counts at its main stage only.</p>
        <h4>Routes from the list to the frontier labs <span class="ticker">${plural(A.labs.size, "lab")}</span></h4>
        ${labRows ? `<ul class="vc-port-l vc-port-labs">${labRows}</ul><p class="note">Each line is one sourced tie from a holding to the lab; for ownership, the holding owns or invests in the lab. A tie is a route for engagement to travel, not evidence of influence.</p>` : `<p class="note">No holding has a sourced tie to a frontier lab in this model.</p>`}
        <h4>Ties between your own holdings <span class="ticker">${A.inside.length}</span></h4>
        ${insideRows ? `<ul class="vc-port-l">${insideRows}</ul><p class="note">Where you hold both ends of a tie, you are on both sides of that supply or ownership relationship.</p>` : `<p class="note">None of your holdings has a sourced tie to another of them.</p>`}
        <h4>Holdings that rely on one customer <span class="ticker">${A.reliance.length}</span></h4>
        ${relRows ? `<ul class="vc-port-l">${relRows}</ul>` : `<p class="note">None of your holdings reports one customer above 10% of revenue in the filings read here.</p>`}
        ${mgrRows ? `<h4>By manager</h4><div class="table-wrap"><table class="vc-port-t"><thead><tr><th scope="col">Manager</th><th scope="col">Share of the list</th><th scope="col">Holdings in the model</th><th scope="col">Stages</th></tr></thead><tbody>${mgrRows}</tbody></table></div>` : ""}
        ${nMiss ? `<h4>Not in the model <span class="ticker">${nMiss}</span></h4><p class="note">${[...A.missing.values()].map((h) => esc(h.raw)).join("; ")}. The model covers ${M.ids().length} companies chosen to show how influence reaches the frontier labs (see Scope below), so most private companies and many listed ones are not in it. Not being in the model says nothing about a company's ties to AI.</p>` : ""}
        <p class="note">Computed by this site from your list and the sourced ties and values on the chart. Not investment advice, and not a view on what to hold.</p></div>`;
    }
    box.innerHTML = intro + form + res;
    const area = box.querySelector("#vc-port-in");
    const apply = (v) => { store.set(v.trim()); render(v.trim()); };
    box.querySelector("#vc-port-go").addEventListener("click", () => apply(area.value));
    box.querySelector("#vc-port-sample").addEventListener("click", () => apply(SAMPLE));
    box.querySelector("#vc-port-clear").addEventListener("click", () => apply(""));
    box.querySelectorAll("[data-port-co]").forEach((b) => b.addEventListener("click", () => {
      // Same as clicking the company on the chart: lights its ties and opens it in the company view.
      const g = [...document.querySelectorAll("#vc-flow g.vc-co")].find((n) => d3.select(n).datum()[0] === b.dataset.portCo);
      if (g) { g.dispatchEvent(new MouseEvent("click", { bubbles: true })); g.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
    }));
  }

  const start = () => { if (document.getElementById("vc-port-body") && window.VC_MODEL) render(store.get()); };
  document.addEventListener("vcdrawn", () => { if (document.getElementById("vc-port-body") && !document.querySelector("#vc-port-in")) start(); else mark(A); });
  document.addEventListener("vcmodel", () => setTimeout(start, 0));
  if (window.VC_MODEL) start();
  // "Map your portfolio" on the Principles page: once the tab is open, unfold this section and bring it into view.
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-open-port]")) return;
    setTimeout(() => {
      const d = document.getElementById("vc-port");
      if (!d) return;
      d.open = true;
      d.scrollIntoView({ block: "start" });
    }, 400);
  });
  // For tests: the parser and matcher on their own.
  window.VC_PORTFOLIO = { parse, analyse: (rows) => analyse(window.VC_MODEL, rows) };
})();
