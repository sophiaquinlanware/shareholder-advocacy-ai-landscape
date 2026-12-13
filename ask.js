// Ask the site, part 1: reads a plain-language question and answers it from data/ (owner, 2026-12-10; plan
// docs/plans/2026-12-10-ask-the-site.md). It runs in the visitor's browser; the question is sent nowhere and not stored.
//
// How it stays honest:
//   1. Every sentence is filled in from records, and every record comes back with its source and its review label.
//   2. Every kind of answer lists the words and names it uses (KINDS). A word it does not use, and that its records do
//      not mention, turns the reply into "closest matches" or "not in the data", so no part of a question is dropped
//      quietly.
//   3. Questions about how to vote, what to buy or what will happen are declined.
//
// window.ASK.find(question, D) returns { kind, read, lines, records } and touches no page element, so a later version
// can hand the same records to an AI model. kind: "answer", "closest", "none" (the data lacks it), "unread" (a word it could not use) or "declined". ask-view.js draws it.
(() => {
  const low = (s) => String(s ?? "").toLowerCase();
  const uniq = (a) => [...new Set(a)];
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
  const some = (a, n = 6) => (a.length > n ? `${a.slice(0, n).join(", ")} and ${a.length - n} more` : list(a));
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const day = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? window.DATES.long(iso.slice(0, 10)) : /^\d{4}-\d{2}$/.test(iso || "") ? window.DATES.long(iso) : iso || "");
  const today = () => window.RULES.todayISO();
  const money = (v) => (v >= 1e9 ? `$${(v / 1e9).toFixed(1)} billion` : `$${(v / 1e6).toFixed(1)} million`);
  const end = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);

  // ---------- Names ----------
  // Everyday names for companies whose record uses another one.
  const NICK = { google: "alphabet", youtube: "alphabet", "google deepmind": "alphabet", deepmind: "alphabet", facebook: "meta-platforms", instagram: "meta-platforms", xai: "spacex", "x.ai": "spacex", grok: "spacex", chatgpt: "openai", aws: "amazon", disney: "walt-disney", cisco: "cisco-systems", palantir: "palantir-technologies", axon: "axon-enterprise", verisk: "verisk-analytics", samsung: "samsung-electronics", softbank: "softbank-group", tencent: "tencent-holdings", alibaba: "alibaba-group", mistral: "mistral-ai", a16z: "andreessen-horowitz" };
  const PART = new Set(["youtube", "google deepmind", "deepmind", "instagram", "grok", "chatgpt", "aws"]); // part of the company, not another name for it
  // Names that are also ordinary words. CAPS ones count only in capitals ("ARE", "SHARE"); PROPER ones only with a
  // capital letter and not as the first word ("Rest", "Nest").
  const CAPS = new Set(["are", "share", "now", "so", "ho", "mn", "fir"]);
  const PROPER = new Set(["arm", "magic", "writer", "rest", "nest", "advance", "inspire", "reflection", "thorn", "ceres"]);
  const TRIM = /\s+(asset management|investment management|capital management|investment managers|impact investments|social investment|investment strategies|investments|investing|capital|holdings|technologies|group|systems|inc|llc|corp)\.?$/i;

  let names = null, namesFor = null;
  // { alias, ent, re }, longest first, so "Mercy Investment Services" wins over a shorter name inside it.
  function buildNames(D) {
    if (names && namesFor === D.graph) return names;
    const out = new Map();
    const put = (alias, ent) => {
      const a = low(alias).replace(/[’]/g, "'").trim();
      if (a.length < 2) return;
      const had = out.get(a);
      if (!had) out.set(a, { alias: a, ent });
      else if (had.ent.id !== ent.id && had.short) out.delete(a); // a shortened name two groups share names neither
      return out.get(a);
    };
    const companies = [...D.companies, ...((D.value_chain_companies || {}).companies || [])];
    const byId = new Map();
    companies.forEach((c) => {
      const ent = { type: "company", id: c.id, ticker: c.ticker || null, name: c.name, c };
      byId.set(c.id, ent);
      put(c.name, ent);
      put(c.name.replace(/\s*\(.*\)$/, ""), ent);
      if (c.ticker && /^[A-Z]{2,5}$/.test(c.ticker)) put(c.ticker, ent);
    });
    Object.entries(NICK).forEach(([a, id]) => { if (byId.has(id)) put(a, byId.get(id)); });
    const orgs = D.graph.nodes.filter((n) => ["investor", "coalition", "organization"].includes(n.type));
    orgs.forEach((n) => {
      const ent = { type: "org", id: n.id, name: n.label, n };
      put(n.label, ent);
      put(n.label.replace(/\s*\(.*$/, "").replace(/^the /i, ""), ent);
      const inner = (n.label.match(/\(([^)]+)\)/) || [])[1] || "";
      if (/^[A-Za-z0-9-]{2,9}$/.test(inner) && /[A-Z].*[A-Z]/.test(inner)) put(inner, ent);
      if (/^formerly /.test(inner)) put(inner.slice(9), ent);
    });
    // Second pass, so a shortened name never hides a full one: "Trillium Asset Management" also answers to "Trillium".
    orgs.forEach((n) => {
      const base = n.label.replace(/\s*\(.*$/, "").replace(/^the /i, ""), short = base.replace(TRIM, "");
      const a = low(short);
      if (short === base || a.length < 4 || (out.has(a) && !out.get(a).short)) return;
      const e = put(short, { type: "org", id: n.id, name: n.label, n });
      if (e) e.short = true;
    });
    const org = (id) => { const n = orgs.find((x) => x.id === id); return n && { type: "org", id, name: n.label, n }; };
    const extra = (re, ...aliases) => { const n = orgs.find((x) => re.test(x.label)); if (n) aliases.forEach((a) => put(a, org(n.id))); };
    extra(/^National Legal and Policy/, "nlpc");
    extra(/^National Center for Public Policy/, "ncppr");
    extra(/^Norges Bank/, "nbim", "norges", "norges bank");
    extra(/^Legal & General/, "l&g", "lgim", "legal and general");
    extra(/^State Street/, "state street");
    extra(/^FMR LLC/, "fidelity", "fidelity investments");
    extra(/^AFL-CIO \(/, "afl-cio", "afl cio");
    extra(/^Nuveen/, "tiaa", "tiaa-cref", "nuveen");
    D.graph.nodes.filter((n) => n.type === "lab" && !out.has(low(n.label))).forEach((n) => {
      const lab = { type: "company", id: n.id, ticker: null, name: n.label, c: { id: n.id, name: n.label } };
      put(n.label, lab);
      const inner = (n.label.match(/\(([A-Z]{2,5})\)/) || [])[1];
      if (inner) put(inner, lab);
      put(n.label.replace(/\s*\(.*$/, ""), lab);
    });
    D.people.people.forEach((p) => put(p.name, { type: "person", id: p.id, name: p.name, p }));
    names = [...out.values()].sort((a, b) => b.alias.length - a.alias.length).map((x) => ({ ...x, re: new RegExp(`(^|[^a-z0-9])${reEsc(x.alias)}(?:'s|s')?(?=$|[^a-z0-9])`, "i") }));
    namesFor = D.graph;
    return names;
  }

  // ---------- Subjects ----------
  // ask: how people put it in a question. rec: how records put it. effects: the site's own Effects of AI tags, which
  // data/instruments.json uses to say what each law covers.
  const SUBJECTS = [
    { label: "deepfakes", ask: /\b(deep ?fakes?|synthetic (media|content|images?)|digital forger\w+)\b/, rec: /deep ?fake|deep synthesis|synthetic|digital forger|ai-generated (and|image|content|media)|generated or manipulated|latent disclosure/i, effects: ["election-deepfakes"] },
    { label: "child safety", ask: /\b(child(ren)?('?s)?( online)? safety|child(ren)?|minors|kids?|teens?|teenagers?|csam)\b/, rec: /\bchild|\bminors?\b|teen|csam/i, effects: ["child-sexual-abuse-material"] },
    { label: "bias and discrimination", ask: /\b(bias(ed)?|discriminat\w+|civil rights|racial|fairness)\b/, rec: /\bbias|discriminat|civil rights|racial/i, effects: ["bias-discrimination"] },
    { label: "privacy and training data", ask: /\b(privacy|personal data|training data|data (usage|use|sourcing|protection|collection))\b/, rec: /privacy|training data|data usage|data sourcing|data protection|data acquisition|personal (data|information)/i, effects: ["privacy-training-data"] },
    { label: "water", ask: /\bwater( use| usage| consumption)?\b/, rec: /\bwater\b/i, effects: ["water"] },
    { label: "energy and climate", ask: /\b(climate( change)?|emissions?|carbon|greenhouse|energy( use| demand)?|electricity|power (use|demand|bills?)|net.?zero)\b/, rec: /climate|emission|carbon|greenhouse|energy|electricity|net.?zero/i, effects: ["electricity-demand", "emissions", "grid-costs"] },
    { label: "data centers", ask: /\bdata.?cent(er|re)s?\b/, rec: /data.?cent(er|re)|cloud region/i, effects: ["electricity-demand", "water", "grid-costs", "local-communities"] },
    { label: "misinformation", ask: /\b(mis-?information|dis-?information|false information|fake news|elections?)\b/, rec: /misinformation|disinformation|false information|election/i, effects: ["chatbot-misinformation"] },
    { label: "jobs and workers", ask: /\b(jobs?|workers?|workforce|labou?r|employment|layoffs?)\b/, rec: /\bjobs?\b|worker|workforce|\blabor|employment|layoff/i, effects: ["job-displacement", "worker-monitoring", "data-workers"] },
    { label: "military use", ask: /\b(military|militaries|weapons?|war|defen[cs]e)\b/, rec: /militar|weapon|defense|armed conflict|humanitarian law/i, effects: ["military-weapons"] },
    { label: "facial recognition", ask: /\b(facial recognition|face recognition|biometrics?)\b/, rec: /facial recognition|biometric|rekognition/i, effects: [] },
    { label: "surveillance and policing", ask: /\b(surveillance|polic(e|ing)|immigration)\b/, rec: /surveillance|policing|law enforcement|immigration/i, effects: ["state-surveillance", "immigration-policing"] },
    { label: "fossil fuels", ask: /\b(fossil fuels?|oil( and gas)?|gas production)\b/, rec: /fossil|oil and gas|\boil\b/i, effects: ["fossil-fuel-extraction"] },
    { label: "copyright", ask: /\b(copyright\w*|creators?|artists?|intellectual property)\b/, rec: /copyright|creator|artist|intellectual property/i, effects: ["creators-copyright"] },
    { label: "chatbots and mental health", ask: /\b(chatbots?|companions?|mental health|suicide|self-harm)\b/, rec: /chatbot|companion|mental|self-harm|suicid/i, effects: ["companions-mental-health"] },
    { label: "targeted advertising", ask: /\b(targeted )?(ads?|advertis\w+)\b/, rec: /advertis|targeted ad/i, effects: [] },
    { label: "human rights", ask: /\bhuman rights( due diligence| impacts?)?\b/, rec: /human rights/i, effects: ["value-chain-due-diligence"] },
    { label: "board oversight", ask: /\b(board oversight|oversight|governance|board)\b/, rec: /oversight|governance|board/i, effects: ["board-oversight"] },
    { label: "incident reporting", ask: /\bincidents?( reporting| tracking)?\b/, rec: /incident/i, effects: ["incident-tracking"] },
    { label: "frontier AI safety", ask: /\b((frontier )?(ai |model )?safety|frontier (models?|ai)|superintelligence|loss of control|catastroph\w+)\b/, rec: /frontier|safety framework|catastroph|loss of control|superintelligence/i, effects: ["safety-framework-gaps", "loss-of-control", "bio-chem-misuse"] },
    { label: "cybersecurity", ask: /\bcyber ?(security|attacks?)?\b/, rec: /cyber/i, effects: ["cyber-misuse"] },
    { label: "fraud and scams", ask: /\b(fraud|scams?)\b/, rec: /fraud|scam/i, effects: ["fraud-scams"] },
    { label: "competition", ask: /\b(antitrust|competition|monopol\w+)\b/, rec: /antitrust|competition|monopol/i, effects: ["market-concentration"] },
    { label: "whistleblowers", ask: /\bwhistle-?blow\w+\b/, rec: /whistleblow/i, effects: ["insider-warnings"] },
  ];
  const PLACES = [
    ["the European Union", /\b(eu|e\.u\.|europe(an)?( union)?)\b/, (i) => i.jurisdictions.includes("EU")],
    ["California", /\bcalifornia('s)?\b/, (i) => /california/i.test(i.jurisdiction_detail)],
    ["Texas", /\btexas\b/, (i) => /texas/i.test(i.jurisdiction_detail)],
    ["Colorado", /\bcolorado\b/, (i) => /colorado/i.test(i.jurisdiction_detail)],
    ["New York", /\bnew york\b/, (i) => /new york/i.test(i.jurisdiction_detail)],
    ["China", /\b(china|chinese)\b/, (i) => i.jurisdictions.includes("China")],
    ["the United Kingdom", /\b(uk|u\.k\.|united kingdom|britain|british)\b/, (i) => i.jurisdictions.includes("UK")],
    ["South Korea", /\b(south )?korean?\b/, (i) => /korea/i.test(i.jurisdiction_detail + i.name)],
    ["Japan", /\bjapan(ese)?\b/, (i) => /japan/i.test(i.jurisdiction_detail + i.name)],
    ["India", /\bindian?\b/, (i) => /india/i.test(i.jurisdiction_detail + i.name)],
    ["Canada", /\bcanad(a|ian)\b/, (i) => /canad/i.test(i.jurisdiction_detail + i.name)],
    ["Brazil", /\bbrazil(ian)?\b/, (i) => /brazil/i.test(i.jurisdiction_detail + i.name)],
    ["US federal law", /\bfederal\b/, (i) => /federal/i.test(i.jurisdiction_detail)],
    ["US states", /\b(us |u\.s\. )?states?\b(?! street)/, (i) => i.jurisdictions.includes("US") && !/federal/i.test(i.jurisdiction_detail)],
    ["the United States", /\b(us|u\.s\.|usa|united states|america|american)\b/, (i) => i.jurisdictions.includes("US")],
  ];
  const FAMILY = [["BlackRock (iShares)", /\b(blackrock|ishares)\b/], ["Vanguard", /\bvanguard\b/], ["Parnassus", /\bparnassus\b/], ["Calvert", /\bcalvert\b/], ["Domini", /\bdomini\b/], ["Green Century", /\bgreen century\b/], ["Impax (Pax)", /\b(impax|pax)\b/], ["TIAA-CREF", /\b(tiaa|cref|nuveen)\b/], ["Praxis", /\bpraxis\b/]];

  // Words that carry no meaning of their own here. Everything else has to be used by the answer (KINDS, below).
  const NEUTRAL = new Set(`a about after again ai all also am among an and any anyone are artificial as ask at be been being both by came can come comes could current currently data did do does doing done during each either else ever everything far find for from gave get gets getting give given go going got had happened happening has have having he held her his how i if in intelligence into is issue issues it its itself just kind know let like list listed look made make many may me mention mentions might much my name named names now number of on one ones or other others our out over part please put question questions record recorded records regarding related relates relating s say says season see seen shall show shows since site so some still take taken tell than that the their them then there these they thing things this those through to today together too total track tracked under up us use used-in was we went were what what's whats which who who's whom whose will with within would you your`.split(/\s+/));
  // Words that change what a question asks in ways this search can't follow, so it says so instead of ignoring them.
  const CANT = new Set(["not", "no", "never", "without", "except", "why", "compare", "compared", "comparison", "versus", "vs", "difference", "trend", "trends", "cause", "caused", "because", "double", "twice", "half", "third", "quarter", "between", "reason", "reasons", "explain"]);

  // A word counts as found only from the start of a word in the record ("sued" must not match "issued").
  const has = (text, words) => words.every((w) => new RegExp(`(^|[^a-z0-9])${reEsc(w.length > 4 ? w.replace(/(ings?|ed|es|s)$/, "") : w)}`).test(low(text)));

  // ---------- Reading a question ----------
  function parse(question, D) {
    const raw = ` ${String(question).replace(/[’‘]/g, "'").replace(/[“”"]/g, " ").replace(/[?!;:]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 300)} `;
    const Q = { raw: raw.trim(), q: low(raw), companies: [], orgs: [], people: [], subjects: [], places: [], years: [], words: [], fams: [], at: new Map(), said: new Map() };
    let rest = raw;
    for (const n of buildNames(D)) {
      const m = n.re.exec(rest);
      if (!m) continue;
      const at = m.index + m[1].length, said = rest.slice(at, at + n.alias.length);
      if (CAPS.has(n.alias) && said !== said.toUpperCase()) continue;
      if (PROPER.has(n.alias) && (!/^[A-Z]/.test(said) || !rest.slice(0, at).trim())) continue;
      rest = `${rest.slice(0, m.index)} ${m[1] || " "} ${rest.slice(m.index + m[0].length)}`;
      const box = { company: Q.companies, org: Q.orgs, person: Q.people }[n.ent.type];
      if (!box.some((e) => e.id === n.ent.id)) { box.push(n.ent); Q.at.set(n.ent.id, Q.q.indexOf(n.alias)); Q.said.set(n.ent.id, n.alias); }
    }
    rest = low(rest);
    const take = (re) => { const m = re.exec(rest); if (m) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`; return m; };
    // "above 30%", "at least 20 percent"
    const pct = take(/\b(over|above|more than|at least|under|below|less than)\s+(\d+(?:\.\d+)?)\s*(%|percent)/);
    if (pct) Q.pct = { over: !/under|below|less/.test(pct[1]), n: Number(pct[2]), said: pct[0].trim() };
    // "from 2023 to 2025", "2023-2026", "between 2023 and 2025" mean every year in the range.
    const range = take(/\b(?:(?:from|between) )?(20[1-3]\d) ?(?:to|through|until|and|-|–|—) ?(20[1-3]\d)\b/);
    if (range) {
      const [a, b] = [Number(range[1]), Number(range[2])].sort();
      if (b - a === 1 || !/ and /.test(range[0]) || /between/.test(range[0])) { Q.span = (t) => t >= a && t <= b; Q.spanSaid = `from ${a} to ${b}`; }
      else Q.years.push(a, b);
    }
    const span = !range && take(/\b(since|after|before|until)\s+(20\d\d)\b/);
    if (span) { const y = Number(span[2]); Q.span = { since: (t) => t >= y, after: (t) => t > y, before: (t) => t < y, until: (t) => t <= y }[span[1]]; Q.spanSaid = `${span[1]} ${y}`; }
    for (let m = take(/(?<!\$)\b(20[1-3]\d)\b/); m; m = take(/(?<!\$)\b(20[1-3]\d)\b/)) Q.years.push(Number(m[1]));
    if (Q.years.length || Q.span) take(/\byears?\b/);
    const rel = !Q.years.length && take(/\b(this|last) year\b/);
    if (rel) Q.years.push(Number(today().slice(0, 4)) - (/last/.test(rel[0]) ? 1 : 0));
    if (!Q.pct && take(/\b(more than|over|above) (a )?half\b/)) Q.pct = { over: true, n: 50, said: "over 50%" };
    if (take(/\b(did not|didn't|not|never) (pass|get a majority|win)\w*\b|\b(failed|rejected|voted down|defeated|lost|lose)\b/)) Q.failed = true;
    if (take(/\bdual.?class\b/)) Q.dual = true;
    FAMILY.forEach(([f, re]) => { if (take(re)) Q.fams.push(f); }); // fund families the graph does not list by that name
    if (take(/\b(anti-?esg|against esg|critical of esg|critics? of esg|conservative)\b/)) Q.critical = true;
    // A withdrawn or excluded proposal carries its reason in the data, so "why" can be answered there.
    if (/\b(proposals?|resolutions?|filings?)\b/.test(rest) && take(/\b(most recent|latest|newest)\b/)) Q.latest = true;
    if (/withdr|exclu/.test(rest)) take(/\b(why|reasons?)\b/);
    if (take(/\b(sec )?rule 14a-?8\b|\b14a-?8\b/) || take(/\b(the )?sec('s)? (shareholder[- ])?(proposal )?(rules?|rule changes?|changes?|rulemaking)\b|\b(shareholder[- ])?proposal rules?\b/)) Q.rule = "14a-8";
    if (take(/\bai act\b/)) Q.aiAct = true;
    SUBJECTS.forEach((s) => { if (take(s.ask)) Q.subjects.push(s); });
    PLACES.forEach((p) => { if (p[0] === "the United States" ? / (in the|the|which|any|what) (us|u\.s\.|united states)\b|\b(u\.s\.|usa|united states|america|american)\b|\bus (ai )?(laws?|rules?|regulation)/.test(Q.q) && take(p[1]) : take(p[1])) Q.places.push(p); });
    if (Q.places.length && !Q.places.some((p) => p[0] === "the European Union")) Q.aiAct = false; // Colorado's AI Act is not the EU's
    // "child safety or misinformation", "California and Texas": either one counts. "Both" and "with" ask for all.
    Q.any = /\b(or|and)\b|,/.test(Q.q) && !/\b(both|together|jointly|with)\b/.test(Q.q);
    if (Q.places.some((p) => p[0] === "US federal law")) Q.places = Q.places.filter((p) => p[0] !== "the United States");
    Q.words.push(...uniq(rest.replace(/'s\b/g, "").replace(/[^a-z0-9&.'-]+/g, " ").split(" ").map((w) => w.replace(/^[.'-]+|[.'-]+$/g, "")).filter((w) => w && !NEUTRAL.has(w))));
    return Q;
  }

  // ---------- Records ----------
  // { title, facts: [text], tags: [label], sources: [{label, url}], open: {label, how, id}, type }
  const AUTO = "matched automatically, not yet reviewed";
  const nameOf = (D, key) => {
    const hit = [...D.companies, ...((D.value_chain_companies || {}).companies || [])].find((x) => x.ticker === key || x.id === key);
    if (hit) return hit.name;
    const n = D.graph.nodes.find((x) => x.id === key || x.id === `co-${key}` || x.id === `lab-${key}` || x.ticker === key);
    return n ? n.label : key;
  };
  const FILES_IT = new Set(["lead-filer", "co-filer", "filed-named-in-proxy"]);
  let filerFor = null, filerMap = null;
  // Proposal id -> its filers on record, from the relationship graph's sourced filing links.
  function filers(D) {
    if (filerFor === D.graph) return filerMap;
    const node = new Map(D.graph.nodes.map((n) => [n.id, n]));
    filerMap = new Map();
    D.graph.edges.forEach((e) => {
      if (!FILES_IT.has(e.relation)) return;
      const p = node.get(e.target), f = node.get(e.source);
      if (!p || !f) return;
      const key = p.sec_id || p.id, at = filerMap.get(key) || filerMap.set(key, []).get(key);
      const had = at.find((x) => x.id === f.id);
      if (!had) at.push({ id: f.id, name: f.label, lead: e.relation === "lead-filer", critical: f.org_type === "anti-ESG proponent" });
      else if (e.relation === "lead-filer") had.lead = true;
    });
    filerFor = D.graph;
    return filerMap;
  }
  const unnamed = (p) => !p.proponent || /UNVERIFIED/i.test(p.proponent);
  const critical = (D, p) => (filers(D).get(p.id) || []).some((f) => f.critical);
  const notApproved = (p) => /not approved/i.test(p.notes || "");
  const pct = (p) => `${p.support_pct}%`;

  function proposalRec(D, p) {
    const facts = [];
    facts.push(p.support_pct != null ? `${window.statusLabel(p)}: ${pct(p)} support` : end(window.statusLabel(p)).slice(0, -1));
    if (unnamed(p)) facts.push("Filer: not verified");
    else facts.push(`Filed by ${p.proponent}`);
    const on = (filers(D).get(p.id) || []).filter((f) => !low(p.proponent).includes(low(f.name.replace(/\s*\(.*$/, ""))));
    if (on.length && /co-filer|others/i.test(p.proponent || "")) facts.push(`Filers on record here: ${some(filers(D).get(p.id).map((f) => f.name), 12)}`);
    if (notApproved(p)) facts.splice(1, 0, "Reported by the company as not approved, because abstentions count as against", p.notes);
    if (p.support_note) facts.push(p.support_note);
    if (p.status_reason) facts.push(p.status_reason);
    const tags = [];
    if (critical(D, p)) tags.push("filed from a critical stance on ESG");
    if (p.reviewed === false) tags.push("found automatically in the SEC record, not yet reviewed");
    return { type: "Proposal", title: `${nameOf(D, p.company)} ${p.year}: ${p.title}`, facts, tags,
      sources: [["Proxy statement", p.proxy_url], ["Vote result", p.results_url], ["Outcome", p.status_source_url], ["Filer", p.proponent_source_url]].filter((s) => s[1]).filter((s, i, a) => a.findIndex((x) => x[1] === s[1]) === i).map(([label, url]) => ({ label, url })),
      open: { label: "Open in Proposals", how: "proposal", id: p.id, company: p.company } };
  }
  const LAW_STATUS = { in_force: "In force", proposed: "Proposed, not law", withdrawn: "Withdrawn or repealed", adopted_not_yet_in_force: "Adopted, not yet in force" };
  const LAW_KIND = { binding_law: "Binding law", soft_law: "Guideline or standard", voluntary_commitment: "Voluntary commitment", investor_action: "Investor action" };
  function lawRec(D, i, subs) {
    const eff = subs.flatMap((s) => s.effects);
    const notes = (i.areas || []).filter((a) => !subs.length || (a.effect_ids || []).some((e) => eff.includes(e)) || subs.some((s) => s.rec.test(a.coverage_note || ""))).map((a) => a.coverage_note).filter(Boolean);
    const ev = (i.event_ids || []).find((id) => D.causality.events.some((e) => e.id === id));
    return { type: LAW_KIND[i.instrument_type], title: i.name,
      facts: [`${LAW_STATUS[i.status]}${i.date ? `, ${i.date_kind === "effective" ? "effective" : i.date_kind || "dated"} ${day(i.date)}` : ""}`, i.jurisdiction_detail || i.jurisdictions.join(", "), ...notes.slice(0, 2)], tags: [],
      sources: [{ label: "Text", url: i.url }, ...(i.status_source && i.status_source !== i.url ? [{ label: "Status", url: i.status_source }] : [])],
      open: ev ? { label: "Open in AI governance", how: "event", id: ev } : { label: "Open Effects of AI", how: "tab", id: "topics" } };
  }
  const companyOpen = (c, label = "Open company profile") => ({ label, how: "company", id: c.ticker || c.id });
  const nodeOpen = (id) => ({ label: "Show in the stakeholder graph", how: "node", id });
  function dependRec(D, r) {
    return { type: "Reliance", title: r.statement, facts: [r.period, r.quote ? `“${r.quote}”` : "", r.note || ""].filter(Boolean), tags: r.reviewed ? [] : ["not yet reviewed"],
      sources: r.source_url ? [{ label: r.source_kind === "company filing" ? "Company filing" : "Source", url: r.source_url }] : [], open: { label: "Open in AI value chain", how: "power", id: r.company } };
  }
  function tieRec(D, t) {
    const conf = window.RULES.edgeConfidence({ type: t.type, source_url: t.source_url, description: t.description });
    return { type: "Company tie", title: `${nameOf(D, t.from)} ${TIE_SAY[t.type] || `(${t.type})`} ${nameOf(D, t.to)}`, facts: [t.description, t.as_of ? `As of ${day(t.as_of)}` : ""].filter(Boolean), tags: conf.level === "verified" ? [] : [conf.text],
      sources: t.source_url ? [{ label: "Source", url: t.source_url }] : [], open: { label: "Open in AI value chain", how: "tab", id: "value-chain" } };
  }
  const TIE_SAY = { "supplies chips": "supplies chips to", "chip supplier": "supplies chips to", "manufactures for": "manufactures for", "leases capacity to": "leases capacity to", "supplies power to": "supplies power to", "provides compute to": "provides computing to", "cloud/compute provider": "provides computing to", "supplies equipment to": "supplies equipment to", "distributes models": "offers models from", "distribution partner": "distributes models from", "equity stake": "has an equity tie to", "revenue share/commercial agreement": "has a commercial agreement with", "parent company": "is the parent of" };
  const personRec = (p) => ({ type: "Person", title: p.name, facts: [`${p.title}, ${p.org_name}`], tags: [], sources: p.profile_url ? [{ label: "Profile", url: p.profile_url }] : [], open: nodeOpen(`person-${p.id}`) });

  // ---------- Answers, one function per kind of question ----------
  const A = {};
  const result = (read, lines, records, kind = "answer") => ({ kind, read, lines: lines.filter(Boolean), records });
  const about = (Q) => [...Q.companies.map((c) => c.name), ...Q.orgs.map((o) => o.name), ...Q.subjects.map((s) => s.label), ...Q.places.map((p) => p[0]), ...Q.years, Q.rule && "Rule 14a-8", Q.critical && "filed from a critical stance on ESG", Q.spanSaid, Q.pct && Q.pct.said, ...Q.words.map((w) => `“${w}”`)].filter(Boolean);
  const read = (what, Q) => [what, ...about(Q)].join(" · ");
  const inYears = (Q, y) => (!Q.years.length || Q.years.includes(y)) && (!Q.span || Q.span(y));
  const propText = (p) => [p.title, p.subtopic, p.plain_summary, p.proponent, p.topic].join(" ");

  // Several subjects, filers or places in one question: all of them, or any of them when joined by "or" or "and".
  const every = (Q, a, test) => (Q.any && a.length > 1 ? a.some(test) : a.every(test));
  const joined = (Q, a) => (Q.any ? a.join(" or ") : list(a));

  // The proposals a question is about: every company, filer, subject, year, share and leftover word narrows the list.
  function pickProposals(D, Q) {
    const F = filers(D), tick = Q.companies.map((c) => c.ticker || c.id);
    return D.proposals.proposals.filter((p) =>
      (!tick.length || tick.includes(p.company)) && inYears(Q, p.year)
      && every(Q, Q.orgs, (o) => (F.get(p.id) || []).some((f) => f.id === o.id))
      && every(Q, Q.subjects, (s) => s.rec.test([p.title, p.subtopic, p.plain_summary].join(" ")))
      && (!Q.critical || critical(D, p))
      && (!Q.pct || (p.support_pct != null && (Q.pct.over ? p.support_pct >= Q.pct.n : p.support_pct < Q.pct.n)))
      && has(propText(p), Q.words));
  }
  const scope = (Q) => [Q.orgs.length ? `from ${joined(Q, Q.orgs.map((o) => o.name))}` : "", Q.companies.length ? `at ${list(Q.companies.map((c) => c.name))}` : "", Q.subjects.length ? `on ${joined(Q, Q.subjects.map((s) => s.label))}` : "", Q.years.length ? `for ${list(Q.years)} meetings` : Q.spanSaid || "", Q.critical ? "with a filer critical of ESG" : "", Q.pct ? `with ${Q.pct.said} support` : ""].filter(Boolean).join(" ");
  const none = (Q, what, noun = "AI proposal") => result(read(what, Q), [`The site’s data does not answer this: it has no ${noun} on record${scope(Q) ? ` ${scope(Q)}` : ""}.`, "That means none is recorded here, not that none exists. The site’s proposal records start with 2023 meetings."], [], "none");

  A.support = (D, Q) => {
    const down = /\b(least|lowest|fewest)\b/.test(Q.q), asc = /\b(against|opposition)\b/.test(Q.q) ? !down : down; // most votes against = least support
    const all = pickProposals(D, Q), v = all.filter((p) => p.support_pct != null).sort((a, b) => (asc ? a.support_pct - b.support_pct : b.support_pct - a.support_pct));
    const what = `${asc ? "Least" : "Most"} support`;
    if (!v.length) return all.length ? result(read(what, Q), [`The site’s data does not answer this: ${plural(all.length, "matching proposal")} on record, none with a support figure.`], all.map((p) => proposalRec(D, p)), "none") : none(Q, what);
    const t = v[0], n = v[1];
    return result(read(what, Q), [
      Q.pct ? `${plural(v.length, "AI proposal")} ${v.length === 1 ? "has" : "have"} a recorded result of ${Q.pct.said}${scope({ ...Q, pct: null }) ? `, ${scope({ ...Q, pct: null })}` : ""}.` : "",
      `The ${asc ? "lowest" : "highest"} support on record${scope({ ...Q, pct: null }) ? ` ${scope({ ...Q, pct: null })}` : ""} is ${pct(t)}, for “${t.title}” at ${nameOf(D, t.company)} in ${t.year}.${notApproved(t) ? " The company’s filing reports it as not approved, because its bylaws count abstentions as votes against." : ""}`,
      n ? `Next is ${pct(n)}, for “${n.title}” at ${nameOf(D, n.company)} in ${n.year}.` : "",
      `Ranked by this site from ${plural(v.length, "recorded vote")}. Companies count votes differently, so read the note on each record.`,
    ], v.map((p) => proposalRec(D, p)));
  };
  A.average = (D, Q) => {
    const v = pickProposals(D, Q).filter((p) => p.support_pct != null);
    if (!v.length) return none(Q, "Average support");
    const avg = v.reduce((s, p) => s + p.support_pct, 0) / v.length;
    return result(read("Average support", Q), [`Average support${scope(Q) ? ` ${scope(Q)}` : ""} is ${avg.toFixed(1)}% across ${plural(v.length, "recorded vote")}, computed by this site.`, "It is a simple average. It includes companies with dual-class shares, where founders hold most of the votes, and companies that count abstentions differently."], v.sort((a, b) => b.support_pct - a.support_pct).map((p) => proposalRec(D, p)));
  };
  A.passed = (D, Q) => {
    const all = pickProposals(D, Q), voted = all.filter((p) => p.status === "voted" && p.support_pct != null);
    if (!voted.length) return none(Q, "Proposals that passed");
    const maj = voted.filter((p) => p.outcome === "majority"), ok = maj.filter((p) => !notApproved(p)), no = maj.filter(notApproved);
    return result(read(Q.failed ? "Proposals that did not pass" : "Proposals that passed", Q), [
      Q.failed ? `Of ${plural(voted.length, "AI proposal")} voted on${scope(Q) ? ` ${scope(Q)}` : ""} with a recorded result, ${voted.length - ok.length} did not pass.` : ok.length ? `${plural(ok.length, "AI proposal")} got a majority${scope(Q) ? ` ${scope(Q)}` : ""}.` : `No. Of ${plural(voted.length, "AI proposal")} voted on${scope(Q) ? ` ${scope(Q)}` : ""} with a recorded result, none is recorded as approved.`,
      ...no.map((p) => `“${p.title}” at ${nameOf(D, p.company)} in ${p.year} got more votes for than against (${pct(p)}), but the company’s filing reports it as not approved, because its bylaws count abstentions as votes against.`),
      "Below are the matching votes, most support first.",
    ], voted.filter((p) => !Q.failed || !ok.includes(p)).sort((a, b) => b.support_pct - a.support_pct).map((p) => proposalRec(D, p)));
  };
  const STATUS = [["withdrawn", /\bwithdr(a|e)w\w*/], ["excluded", /\bexclu\w+|\bblocked\b|\bomitted\b/], ["upcoming", /\bupcoming\b|\bpending\b/]];
  A.proposals = (D, Q) => {
    const st = STATUS.find(([, re]) => re.test(Q.q));
    const lead = Q.orgs.length && /\b(lead|led|leads|leading)\b/.test(Q.q), F0 = filers(D);
    const base = pickProposals(D, Q).filter((p) => !lead || Q.orgs.some((o) => (F0.get(p.id) || []).some((f) => f.id === o.id && f.lead))), rows = base.filter((p) => !st || p.status === st[0]).sort((a, b) => b.year - a.year || low(b.meeting_date).localeCompare(low(a.meeting_date)));
    const who = /\b(who|whose|filers?|(which|what|how many) (investors?|filers?|groups?|organi[sz]ations?|funds?))\b/.test(Q.q) && !Q.orgs.length;
    const what = `${st ? `${window.statusLabel({ status: st[0] })} AI` : "AI"} proposals${who ? ", by filer" : ""}`;
    if (!rows.length && st && base.length) return result(read(what, Q), [`The site’s data does not answer this: it has no ${st[0]} AI proposal on record ${scope(Q)}.`, `${plural(base.length, "AI proposal")} ${base.length === 1 ? "is" : "are"} on record there with another outcome; ${base.length === 1 ? "it is" : "they are"} below.`], base.map((p) => proposalRec(D, p)), "none");
    if (!rows.length) return none(Q, what, lead ? "AI proposal led by that filer" : st ? `${st[0]} AI proposal` : undefined);
    const recs = rows.map((p) => proposalRec(D, p)), where = scope(Q);
    const by = {};
    rows.forEach((p) => { const s = window.statusLabel(p); by[s] = (by[s] || 0) + 1; });
    const split = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${n} ${low(s)}`);
    const where2 = lead ? scope({ ...Q, orgs: [] }) : where;
    const head = `${plural(rows.length, `${st ? `${st[0]} ` : ""}AI proposal`)} ${rows.length === 1 ? "is" : "are"} on record${lead ? ` with ${list(Q.orgs.map((o) => o.name))} as lead filer` : ""}${where2 ? ` ${where2}` : lead ? "" : ` across ${plural(uniq(rows.map((p) => p.company)).length, "company", "companies")}, for meetings since 2023`}${st || split.length < 2 ? "" : `: ${list(split)}`}.`;
    // "Who co-filed with Trillium?": the other filers named on the same proposals.
    if (Q.orgs.length && /\bco-?fil\w*\b|\bwith whom\b|\bwho\b.*\b(filed with|alongside|partners?|joined)\b/.test(Q.q)) {
      const F = filers(D), n = new Map(), mine = new Set(Q.orgs.map((o) => o.id));
      rows.forEach((p) => (F.get(p.id) || []).filter((f) => !mine.has(f.id)).forEach((f) => n.set(f.name, (n.get(f.name) || 0) + 1)));
      const top = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      return result(read(`${what}, other filers`, Q), [head, top.length ? `${plural(top.length, "other filer")} ${top.length === 1 ? "is" : "are"} named on the same proposals: ${some(top.map(([f, c]) => `${f} (${c})`), 10)}.` : "No other filer is named on these proposals in the site’s records.", "Filings do not always name every co-filer. A shared filing does not mean the filers agreed how to vote or act on anything else."], recs);
    }
    if (who) {
      const F = filers(D), n = new Map();
      rows.forEach((p) => (F.get(p.id) || []).forEach((f) => n.set(f.name, (n.get(f.name) || 0) + 1)));
      const top = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const other = rows.filter((p) => !(F.get(p.id) || []).length && !unnamed(p)).map((p) => p.proponent), gap = rows.filter(unnamed).length;
      return result(read(what, Q), [head,
        top.length ? `${plural(top.length, "filer")} ${top.length === 1 ? "is" : "are"} named, counting leads and co-filers: ${some(top.map(([f, c]) => `${f} (${c})`), 8)}.` : "",
        other.length ? `${top.length ? "Also filed by" : "Filed by"}: ${list(uniq(other))}.` : "",
        gap ? `${plural(gap, "proposal")} ${gap === 1 ? "has" : "have"} no verified filer.` : "",
        "Filings do not always name every co-filer, so the list may be incomplete."], recs);
    }
    return result(read(what, Q), [head, Q.latest ? `The most recent by meeting date is “${rows[0].title}” at ${nameOf(D, rows[0].company)}, ${day(rows[0].meeting_date) || rows[0].year}.` : "", ...(rows.length <= 5 ? rows.map((p) => `“${p.title}” at ${nameOf(D, p.company)} in ${p.year}: ${p.support_pct != null ? `${pct(p)} support` : low(window.statusLabel(p))}${notApproved(p) ? ", reported by the company as not approved" : ""}.`) : []), Q.orgs.length ? "Counts proposals where the organization is named as lead filer or co-filer." : ""], recs);
  };
  // "Which investor has filed the most?" and "Which company has had the most proposals?"
  A.mostFiled = (D, Q) => {
    const st = STATUS.find(([, re]) => re.test(Q.q)), kind = `${st ? `${st[0]} ` : ""}AI proposals`;
    const rows = pickProposals(D, Q).filter((p) => !st || p.status === st[0]), co = /\b(company|companies|firms?)\b/.test(Q.q);
    if (!rows.length) return none(Q, "Most proposals");
    const F = filers(D), n = new Map();
    rows.forEach((p) => (co ? [nameOf(D, p.company)] : (F.get(p.id) || []).map((f) => f.name)).forEach((k) => n.set(k, (n.get(k) || 0) + 1)));
    const top = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (!top.length) return none(Q, "Most proposals");
    const lead = top.filter((x) => x[1] === top[0][1]).map((x) => x[0]);
    const hit = rows.filter((p) => (co ? lead.includes(nameOf(D, p.company)) : (F.get(p.id) || []).some((f) => lead.includes(f.name))));
    return result(read(`${co ? "Companies" : "Investors"} with the most ${kind}`, Q), [`${list(lead)}${co ? (lead.length > 1 ? " have had" : " has had") : lead.length > 1 ? " have filed" : " has filed"} the most ${kind} on record${scope(Q) ? ` ${scope(Q)}` : ""}: ${top[0][1]}${lead.length > 1 ? " each" : ""}.`, top.length > lead.length ? `Next: ${list(top.slice(lead.length, lead.length + 4).map(([k, c]) => `${k} (${c})`))}.` : "", co ? "Counted by this site from its records." : "Counted by this site from its records, as lead filer or co-filer."], hit.sort((a, b) => b.year - a.year).map((p) => proposalRec(D, p)));
  };
  const VOTE = { FOR: "For", AGAINST: "Against", SPLIT: "Split (its funds voted different ways)", ABSTAIN: "Abstain", NEEDS_CHECK: "Needs checking" };
  A.fundVotes = (D, Q) => {
    const fam = FAMILY.filter(([, re]) => re.test(Q.q)).map((f) => f[0]);
    const want = /\b(against|oppose[ds]?|opposing)\b/.test(Q.q) ? "AGAINST" : /\b(voted? (for|yes)|in favou?r|support(ed|s)?|back(ed|s)?)\b/.test(Q.q) ? "FOR" : "";
    const P = new Map(D.proposals.proposals.map((p) => [p.id, p]));
    const ok = new Set(pickProposals(D, { ...Q, orgs: [] }).map((p) => p.id)), held = new Set(D.fund_votes.held_back_proposals || []);
    const rows = D.fund_votes.summary.filter((r) => (!fam.length || fam.includes(r.family)) && ok.has(r.proposal_id) && !held.has(r.proposal_id)).sort((a, b) => low(b.meeting_date).localeCompare(low(a.meeting_date)));
    const what = `Fund votes${fam.length ? `: ${list(fam)}` : ""}`, rq = { ...Q, orgs: fam.length ? [] : Q.orgs };
    if (!rows.length || (Q.orgs.length && !fam.length)) return result(read(what, rq), [`The site’s data does not answer this: it has no fund votes on record ${Q.orgs.length && !fam.length ? `for ${list(Q.orgs.map((o) => o.name))}` : scope(rq) || "that match"}.`, `Fund votes are recorded for ${list(uniq(D.fund_votes.summary.map((r) => r.family)))}, from SEC Form N-PX.`], [], "none");
    const one = uniq(rows.map((r) => r.proposal_id)).length === 1 && rows.length > 1 && P.get(rows[0].proposal_id);
    const lines = one ? [`“${one.title}” at ${nameOf(D, one.company)} in ${one.year}:`, ...uniq(rows.map((r) => r.vote)).map((v) => `${VOTE[v]}: ${list(rows.filter((r) => r.vote === v).map((r) => r.family))}.`)]
      : uniq(rows.map((r) => r.family)).map((f) => {
      const mine = rows.filter((r) => r.family === f), c = {};
      mine.forEach((r) => { c[r.vote] = (c[r.vote] || 0) + 1; });
      return `${f}, ${plural(mine.length, "AI proposal")}${scope(rq) ? ` ${scope(rq)}` : ""}: ${list(Object.entries(c).sort((a, b) => b[1] - a[1]).map(([v, n]) => `${n} ${low(VOTE[v]).replace(/ \(.*/, "")}`))}.`;
    });
    const un = rows.filter((r) => !r.reviewed).length, hit = want ? rows.filter((r) => r.vote === want) : rows;
    return result(read(what, rq), [...lines, want ? (hit.length ? `${plural(hit.length, "record")} below ${hit.length === 1 ? "is" : "are"} the votes ${low(VOTE[want])}.` : `No plain vote ${low(VOTE[want])} is on record here. All the matching votes are below.`) : "", "Counted from the funds’ own filings (SEC Form N-PX). No vote is rated, and nothing here suggests how to vote.", un ? `${un} of these ${rows.length} ${un === 1 ? "was" : "were"} matched automatically and not yet reviewed.` : ""], (hit.length ? hit : rows).map((r) => {
      const p = P.get(r.proposal_id);
      return { type: "Fund vote", title: `${r.family}: ${VOTE[r.vote] || r.vote}`, facts: [`${nameOf(D, p.company)} ${p.year}: ${p.title}`, `Meeting of ${day(r.meeting_date)}`], tags: r.reviewed ? [] : [AUTO], sources: r.sources.slice(0, 3).map((url, i, a) => ({ label: a.length > 1 ? `Form N-PX ${i + 1}` : "Form N-PX", url })), open: { label: "Open in Proposals", how: "proposal", id: p.id, company: p.company } };
    }));
  };
  A.control = (D, Q) => {
    const VH = D.value_chain_dependence.vote_holders || {}, cos = Q.companies.length ? Q.companies : D.companies.filter((c) => VH[c.id] && (!Q.dual || /\bClass [A-Z]\b/.test(VH[c.id].how))).map((c) => ({ id: c.id, ticker: c.ticker, name: c.name, c }));
    const recs = [], lines = [];
    cos.forEach((e) => {
      const h = VH[e.id], t = e.c.control;
      if (h) lines.push(`${e.name}: ${h.holder}, ${low(h.share[0]) + h.share.slice(1)} of the vote. ${end(h.how)}`);
      else if (t) lines.push(`${e.name}: ${end(t.text)}`);
      if (h || t) recs.push({ type: "Voting power", title: `${e.name}: who holds the votes`, facts: [t ? t.text : "", h ? `${h.holder}: ${h.share}. ${end(h.how)}` : ""].filter(Boolean), tags: h && !t && !h.source_url ? ["source pending"] : [], sources: [t && t.url, h && h.source_url].filter(Boolean).map((url) => ({ label: "Source", url })), open: companyOpen(e) });
    });
    if (!recs.length) return result(read("Who holds the votes", Q), [`The site’s data does not answer this: who controls the votes at ${list(cos.map((c) => c.name))} is not on record.`], cos.map((e) => ({ type: "Company", title: e.name, facts: [], tags: [], sources: [], open: companyOpen(e) })), "none");
    return result(read(Q.dual ? "More than one class of shares" : "Who holds the votes", Q), [Q.dual && !Q.companies.length ? `${plural(cos.length, "company", "companies")} on record where a named holder’s power comes from a special class of shares. There may be others.` : "", ...lines.slice(0, 12)], recs);
  };
  A.deadline = (D, Q) => {
    const t = today(), cos = Q.companies.length ? Q.companies.map((e) => e.c) : D.companies.filter((c) => c.next_proposal_deadline >= t).sort((a, b) => a.next_proposal_deadline.localeCompare(b.next_proposal_deadline));
    const have = cos.filter((c) => c.next_proposal_deadline && (!Q.years.length || Q.years.includes(Number(c.next_proposal_deadline.slice(0, 4)))));
    const rec = (c) => ({ type: "Filing deadline", title: `${c.name}: ${day(c.next_proposal_deadline)}`, facts: [c.next_proposal_deadline < t ? "This date has passed" : "Next deadline to submit a shareholder proposal", c.deadline_quote || c.next_proposal_deadline_quote || ""].filter(Boolean), tags: [], sources: c.next_proposal_deadline_source ? [{ label: "Proxy statement", url: c.next_proposal_deadline_source }] : [], open: { label: "Open deadlines", how: "tab", id: "upcoming" } });
    if (!have.length) return result(read("Filing deadline", Q), [`The site’s data does not answer this: it has no proposal deadline on record${Q.companies.length ? ` for ${list(cos.map((c) => c.name))}` : ""}${Q.years.length ? ` in ${list(Q.years)}` : ""}.`], [], "none");
    const lines = Q.companies.length ? have.map((c) => (c.next_proposal_deadline < t ? `${c.name}’s last recorded deadline to submit a shareholder proposal, ${day(c.next_proposal_deadline)}, has passed. The next one is not on record yet.` : `The next deadline to submit a shareholder proposal at ${c.name} is ${day(c.next_proposal_deadline)}.`))
      : [`${plural(have.length, "company has", "companies have")} a deadline still ahead. The next: ${list(have.slice(0, 4).map((c) => `${c.name} (${day(c.next_proposal_deadline)})`))}.`];
    return result(read("Filing deadlines", Q), [...lines, "Dates come from each company’s proxy statement. Check it before relying on one."], have.map(rec));
  };
  A.upcoming = (D, Q) => {
    const t = today(), ids = Q.companies.map((c) => c.ticker), mine = (k) => !ids.length || ids.includes(k);
    const M = D.upcoming.meetings.filter((m) => mine(m.ticker) && inYears(Q, Number(m.sort.slice(0, 4)))), soon = M.filter((m) => m.sort.length === 10 && m.sort >= t), later = M.filter((m) => m.sort.length < 10 && m.sort >= t.slice(0, 4));
    const props = pickProposals(D, Q).filter((p) => p.status === "upcoming" && !window.voteHeld(p));
    if (!M.length && !props.length) return result(read("Coming votes", Q), [`The site’s data does not answer this: it has no coming meeting on record${ids.length ? ` for ${list(Q.companies.map((c) => c.name))}` : ""}.`], [], "none");
    const recs = soon.map((m) => ({ type: "Meeting", title: `${m.company}: ${m.meeting_label}`, facts: [m.note, ...m.items.map((i) => `Item ${i.number}: ${i.title}`)], tags: [], sources: m.proxy_url ? [{ label: "Proxy statement", url: m.proxy_url }] : [], open: { label: "Open upcoming ballots", how: "tab", id: "upcoming" } }));
    return result(read("Coming votes", Q), [
      soon.length ? `${plural(soon.length, "annual meeting")} ahead with a ballot out: ${list(soon.map((m) => `${m.company} (${m.meeting_label}, ${m.items.length ? plural(m.items.length, "AI proposal") : "no AI proposals"})`))}.` : `No meeting with a ballot out is still ahead${ids.length ? ` at ${list(Q.companies.map((c) => c.name))}` : ""}.`,
      later.length ? `Expected, with no ballot yet: ${list(later.map((m) => `${m.company} (${m.meeting_label})`))}.` : "", "This is information, not advice. The site does not suggest how anyone should vote."], [...recs, ...props.filter((p) => !soon.some((m) => m.ticker === p.company)).map((p) => proposalRec(D, p))]);
  };
  A.depends = (D, Q) => {
    const ids = new Set(Q.companies.map((c) => c.id)), side = /\b(suppliers?|supplies|purchases|buys?)\b/.test(Q.q) ? "supplier" : /\b(customers?|revenues?|sales)\b/.test(Q.q) ? "customer" : "";
    const own = D.value_chain_dependence.rows.filter((r) => ids.has(r.company));
    // "Which companies depend on Nvidia?" asks for the others, not for Nvidia's own reliance.
    const back = ids.size === 1 && /\b(who|which companies|what companies|companies that)( most)? (depends?|rel(y|ies))\b/.test(Q.q);
    let rows = back ? D.value_chain_dependence.rows.filter((r) => ids.has(r.counterparty)) : own.filter((r) => !side || r.side === side);
    const what = back ? "Companies that rely on it" : "Reliance on one customer or supplier";
    // Two companies named: the question is about the pair, so the named counterparty has to be there.
    if (ids.size > 1) {
      const pair = D.value_chain_dependence.rows.filter((r) => ids.has(r.company) && ids.has(r.counterparty));
      if (!pair.length) return result(read(what, Q), [`The site’s data does not answer this: it has no figure for what ${list(Q.companies.map((c) => c.name))} make up of each other’s business.`, rows.length ? "Below is what is on record for each." : ""], rows.map((r) => dependRec(D, r)), "none");
      // A later row for the same company can change the picture, so it is always shown with the pair.
      const cos = new Set(pair.map((r) => r.company));
      rows = [...pair, ...own.filter((r) => cos.has(r.company) && !pair.includes(r) && pair.some((x) => x.side === r.side))];
    }
    if (!rows.length) return result(read(what, Q), [`The site’s data does not answer this: it has no customer or supplier share on record for ${list(Q.companies.map((c) => c.name))}.`], own.map((r) => dependRec(D, r)), "none");
    return result(read(what, Q), [...uniq(rows.flatMap((r) => [r.statement, ids.size > 1 ? r.note : ""]).filter(Boolean).map(end)).slice(0, 6), rows.some((r) => !r.reviewed) ? "No person has reviewed these rows yet, so check each one against its source." : ""], rows.map((r) => dependRec(D, r)));
  };
  const SUPPLY = new Set(["supplies chips", "chip supplier", "manufactures for", "leases capacity to", "supplies power to", "provides compute to", "cloud/compute provider", "supplies equipment to"]);
  // Does the question look out of the company ("What does Nvidia own?", "Who buys from Nvidia?") or into it ("Who owns
  // Nvidia?", "Who are Nvidia's suppliers?")? Read from whether the name comes before the verb, and which verb it is.
  function outward(q, at) {
    const before = q.slice(0, at), after = q.slice(at), own = /^[^']{1,40}'s? (biggest |largest |main |top )?(stakes?|shares?|investors?|shareholders?|owners?|backers?|suppliers?)/.test(after);
    // Getting something: "Who gets chips from Nvidia?", "Which companies use Nvidia chips?" / "Who does Meta lease from?"
    if (/\bfrom (the )?$/.test(before)) return true;
    const taking = /\b(gets?|uses?|using|buys?|bought|purchases?|leases?|leased|rents?|sources?)\b/;
    if (/\b(gets?|uses?|using|rents?|sources?) $/.test(before)) return true;
    if (taking.test(after) && !/\b(leases?|leased|rents?) .*\bto\b|\b(leases?|leased) to\b/.test(after)) return false;
    if (/\b(have|has) $/.test(before) && /\bas (a |an |its |their )?(supplier|investor|owner|shareholder)/.test(after)) return true;
    const v = /\b(owned|bought|backed|funded|supplied|held|sold|made|invested in) by\b|\b(own|owns|owned|invest|invests|invested|back|backs|backed|fund|funds|funded|hold|holds|buy|buys|bought|sell|sells|sold|supply|supplies|supplied|provides?|provided|makes?|made|manufactures?|leases?|leased)\b/.exec(q);
    if (v) {
      const subject = (at < v.index) !== Boolean(v[1]);
      return /^(buy|buys|bought)/.test(v[0]) ? !subject : subject;
    }
    if (/\b(customers?|investments?)\b/.test(q) && !/\bcustomers? of\b/.test(after)) return true;
    // "Is Microsoft an investor in OpenAI?", "Does Nvidia have shares in CoreWeave?", not "Nvidia's investors".
    return !own && /\b(stakes?|shares?|holdings?|investors?|shareholders?|owners?|backers?|suppliers?)\b.*\b(in|of|to)\b|\b(have|has)\b/.test(after);
  }
  const STAKE = /\b(stakes?|invest\w*|own|owns|owned|owners?|fund(s|ed|ers)?|back(s|ed|ers)?|parent|shares|holds?|holdings?|shareholders?)\b/;
  const firstNamed = (Q) => [...Q.companies].sort((a, b) => Q.at.get(a.id) - Q.at.get(b.id))[0];
  A.ties = (D, Q) => {
    const stake = STAKE.test(Q.q), ids = Q.companies.map((c) => c.id);
    // "Who sells chips to Nvidia?" is about chips only; "who supplies Nvidia?" is about every supply tie.
    const only = /\bchips?\b/.test(Q.q) && /\b(makes?|made|manufactur\w+)\b/.test(Q.q) && !outward(Q.q, Q.at.get(firstNamed(Q).id)) ? ["manufactures for"] : /\bchips?\b/.test(Q.q) ? ["supplies chips", "chip supplier", "manufactures for"] : /\bpower|electricity\b/.test(Q.q) ? ["supplies power to"] : /\b(compute|computing|cloud|leas\w+|rents?)\b/.test(Q.q) ? ["provides compute to", "cloud/compute provider", "leases capacity to"] : null;
    const type = (t) => (stake ? t.type === "equity stake" || t.type === "parent company" : only ? only.includes(t.type) : SUPPLY.has(t.type));
    const all = D.value_chain.all_ties.filter((t) => type(t) && t.from !== t.to), // a lab inside its own company is not a tie
      e = firstNamed(Q), out = outward(Q.q, Q.at.get(e.id));
    const rows = ids.length > 1 ? all.filter((t) => ids.includes(t.from) && ids.includes(t.to)) : all.filter((t) => (out ? t.from : t.to) === e.id);
    // "Who owns Apple?" has no lab tie to show, but the investors whose holdings the site reads may list it.
    if (stake && !out && !rows.length && ids.length === 1 && D.holdings.holdings.some((h) => h.company === e.ticker)) return A.holdings(D, Q);
    const what = stake ? (out ? "Equity ties held" : "Who has an equity tie") : out ? "Who it supplies" : "Suppliers";
    if (!rows.length) return result(read(what, Q), [`The site’s data does not answer this: no ${stake ? "ownership tie" : only ? "supply tie of that kind" : "supply tie"} is on record ${ids.length > 1 ? `between ${list(Q.companies.map((c) => c.name))}` : `${out ? "from" : "to"} ${e.name}`}.`], [], "none");
    const other = uniq(rows.map((t) => nameOf(D, out ? t.to : t.from)));
    const lead = ids.length > 1 ? `${plural(rows.length, "tie")} on record between ${list(Q.companies.map((c) => c.name))}: ${list(uniq(rows.map((t) => `${nameOf(D, t.from)} ${TIE_SAY[t.type]} ${nameOf(D, t.to)}`)))}.`
      : stake ? (out ? `${e.name} has an equity tie to ${plural(other.length, "company", "companies")} on record: ${list(other)}.` : `${plural(other.length, "investor")} on record with an equity tie to ${e.name}: ${list(other)}.`)
        : out ? `${e.name} supplies ${plural(other.length, "company", "companies")} on record: ${list(other)}.` : `${plural(other.length, "company", "companies")} on record supplying ${e.name}: ${list(other)}.`;
    return result(read(what, Q), [lead, ...(ids.length > 1 && rows.length <= 3 ? uniq(rows.map((t) => `${end(t.description[0].toUpperCase() + t.description.slice(1))} As of ${day(t.as_of)}.`)) : []), stake ? "An equity tie can be a stake held, or one announced and not yet closed. Read the record before relying on it." : "", "The site records ties that a public source states. There may be others."], rows.map((t) => tieRec(D, t)));
  };
  A.holdings = (D, Q) => {
    const H = D.holdings, inv = new Map(H.investors.map((i) => [i.id, i]));
    // holdings.json names some investors by a longer id than the organization list ("parnassus-investments" for "parnassus").
    const oid = Q.orgs.map((o) => (H.investors.find((i) => i.id === o.id) || H.investors.find((i) => i.name.toLowerCase() === String(o.name).toLowerCase()) || H.investors.find((i) => i.id.startsWith(`${o.id}-`)) || o).id);
    const tick = Q.companies.map((c) => c.ticker || c.id);
    const rows = H.holdings.filter((h) => (!oid.length || oid.includes(h.investor)) && (!tick.length || tick.includes(h.company))).sort((a, b) => b.value_usd - a.value_usd);
    const what = "Shares held";
    if (!rows.length) return result(read(what, Q), [`The site’s data does not answer this: it has no holding on record ${Q.orgs.length ? `for ${list(Q.orgs.map((o) => o.name))}` : ""}${Q.companies.length ? ` in ${list(Q.companies.map((c) => c.name))}` : ""}.`, `That does not mean none exists. The site reads the holdings of ${H.investors.length} investors, mostly from quarterly SEC filings (Form 13F).`], [], "none");
    const part = (h) => (h.ownership_pct == null ? "" : h.ownership_pct < 0.01 ? ", under 0.01% of the company’s shares" : `, about ${h.ownership_pct}% of the company’s shares`);
    const count = (h) => (h.shares ? ` (${Number(h.shares).toLocaleString("en-US")} shares)` : "");
    const say = (h) => { const i = inv.get(h.investor); return `${i.name} reported ${money(h.value_usd)}${count(h)} in ${nameOf(D, h.company)}${part(h)}, as of ${day(i.report_period)}`; };
    const one = rows.length === 1;
    return result(read(what, Q), [one ? `${say(rows[0])}.` : Q.companies.length && !oid.length ? `${plural(rows.length, "holding")} on record in ${list(Q.companies.map((c) => c.name))}, among the ${H.investors.length} investors whose holdings this site reads. The largest: ${say(rows[0])}.` : Q.orgs.length === 1 && !Q.companies.length ? `${Q.orgs[0].name} reports holdings in ${rows.length} of the companies this site covers. The largest: ${say(rows[0]).replace(/^.*? reported /, "")}.` : `${plural(rows.length, "holding")} on record. The largest: ${say(rows[0])}.`, "From the investor’s own filing for that date; holdings may have changed since. Listing a holding is not advice."], rows.map((h) => ({ type: "Holding", title: `${inv.get(h.investor).name}: ${nameOf(D, h.company)}`, facts: [`${money(h.value_usd)}${count(h)}${part(h)}`, `As of ${day(inv.get(h.investor).report_period)}${inv.get(h.investor).not_current ? " (the investor’s latest filing on record is older than the current quarter)" : ""}`], tags: [], sources: h.source_url ? [{ label: "Filing", url: h.source_url }] : [], open: companyOpen({ ticker: h.company, id: h.company }) })));
  };
  const inLaw = (i, Q) => every(Q, Q.subjects, (s) => (i.areas || []).some((a) => (a.effect_ids || []).some((e) => s.effects.includes(e))) || s.rec.test([i.name, i.applies_to, ...(i.areas || []).map((a) => a.coverage_note)].join(" ")));
  const sharp = (i, subs) => subs.some((s) => s.rec.test([i.name, i.applies_to, ...(i.areas || []).map((a) => a.coverage_note)].join(" ")));
  A.laws = (D, Q) => {
    const ORDER = ["in_force", "adopted_not_yet_in_force", "proposed", "withdrawn"];
    const text = (i) => [i.name, i.issuer, i.applies_to, i.jurisdiction_detail, ...(i.areas || []).map((a) => a.coverage_note)].join(" ");
    const starts = /\b(effect|apply|applies|force|start|starts)\b/.test(Q.q); // "which laws take effect in 2027?": the site's notes can hold a later date than the record's own
    const found = D.instruments.instruments.filter((i) => i.instrument_type !== "investor_action" && inLaw(i, Q) && every(Q, Q.places, (p) => p[2](i)) && has(text(i), Q.words) && (!Q.aiAct || /\bAI Act\b/.test(i.name)) && (!Q.rule || has(text(i), [Q.rule])) && (inYears(Q, Number(low(i.date).slice(0, 4))) || (starts && Q.years.some((y) => has(text(i), [String(y)])))));
    const st = Q.rule ? null : /\b(withdrawn|repealed|rescinded|revoked)\b/.test(Q.q) ? ["withdrawn"] : /\b(coming|upcoming|next|pending|soon)\b/.test(Q.q) ? ["adopted_not_yet_in_force", "proposed"] : /\b(proposed|bills?)\b/.test(Q.q) ? ["proposed"] : /\b(in force|in effect|force)\b/.test(Q.q) ? ["in_force"] : /\b(passed|enacted|adopted)\b/.test(Q.q) ? ["in_force", "adopted_not_yet_in_force"] : null;
    const kept = st ? found.filter((i) => st.includes(i.status)) : found, all = kept.length ? kept : found;
    const laws = all.filter((i) => i.instrument_type === "binding_law"), soft = all.filter((i) => i.instrument_type !== "binding_law");
    const sort = (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || sharp(b, Q.subjects) - sharp(a, Q.subjects) || low(b.date).localeCompare(low(a.date));
    const bits = [Q.subjects.length ? `covering ${joined(Q, Q.subjects.map((s) => s.label))}` : "", Q.places.length ? `${Q.places.map((p) => p[0]).join() === "US federal law" ? "in US federal law" : `in ${joined(Q, Q.places.map((p) => p[0]))}`}` : ""].filter(Boolean).join(" ");
    if (!all.length) return result(read("AI laws and rules", Q), [`The site’s data does not answer this: it has no law or rule on record ${bits || "that matches"}.`, "The site tracks laws and rules that reach AI. One may exist that is not recorded here."], [], "none");
    if (Q.rule) return result(read("AI laws and rules", Q), [`The site holds ${plural(all.length, "record")} about Rule 14a-8, the existing SEC rule on shareholder proposals, but not the text of the rule.`,
      ...all.sort((a, b) => low(b.date).localeCompare(low(a.date))).map((i) => `${end(`${i.name}: ${low(LAW_STATUS[i.status])}, ${day(i.date)}`)}`), "This is not legal advice."], all.map((i) => lawRec(D, i, [])));
    const n = (s) => laws.filter((i) => i.status === s).length;
    const newest = /\b(latest|newest|recent|new(?! (york|jersey|mexico|hampshire|zealand|delhi)))\b/.test(Q.q) ? laws.filter((i) => i.date && i.date <= today()).sort((a, b) => b.date.localeCompare(a.date)) : [];
    if (newest.length) return result(read("Newest AI laws and rules", Q), [`The most recent by recorded date${bits ? ` ${bits}` : ""} is ${newest[0].name}: ${low(LAW_STATUS[newest[0].status])}, ${day(newest[0].date)}.`, "The date can be when a rule was adopted, took effect or was announced.", "This is not legal advice."], newest.map((i) => lawRec(D, i, Q.subjects)));
    const parts = [[n("in_force"), "in force"], [n("adopted_not_yet_in_force"), "adopted but not yet in force"], [n("proposed"), "proposed and not law"], [n("withdrawn"), "withdrawn or repealed"]].filter((x) => x[0]).map(([c, s]) => `${c} ${s}`);
    const force = laws.filter((i) => i.status === "in_force").sort(sort);
    return result(read("AI laws and rules", Q), [
      st && !kept.length ? "None of the matching rules is on record with that status. Here is what is recorded." : "",
      Q.years.length || Q.span ? starts ? "Counts rules dated that year, and rules whose notes here mention it. Read the notes on each one for what starts when." : "The year is the date recorded for each rule, which can be when it was adopted, took effect or was announced." : "",
      laws.length ? `${plural(laws.length, "binding law or rule", "binding laws and rules")} on record${bits ? ` ${bits}` : ""}: ${list(parts)}.` : `No binding law is on record${bits ? ` ${bits}` : ""}.`,
      ...(all.length <= 4 ? all.map((i) => `${i.name}: ${low(LAW_STATUS[i.status])}${i.date ? `, ${i.date_kind === "effective" ? "effective" : i.date_kind || "dated"} ${day(i.date)}` : ""}.`) : []),
      force.length && all.length > 4 ? `In force: ${some(force.map((i) => i.name.replace(/\s*\((?=[^)]*\d).*$/, "")), 6)}.` : "",
      soft.length ? `${plural(soft.length, "guideline, standard or voluntary commitment", "guidelines, standards and voluntary commitments")} also matched; these are not binding and are listed after the laws.` : "",
      Q.subjects.length ? "Matched on the parts of each law this site has recorded. This is not legal advice." : "This is not legal advice."], [...laws.sort(sort), ...soft.sort(sort)].map((i) => lawRec(D, i, Q.subjects)), starts && Q.years.length ? "closest" : "answer");
  };
  A.commitments = (D, Q) => {
    const tick = Q.companies.map((c) => c.ticker), all = D.commitments.commitments.filter((c) => (!tick.length || tick.includes(c.company)) && has(JSON.stringify([c.promised, c.engaged_by, c.notes]), Q.words) && every(Q, Q.subjects, (s) => s.rec.test([c.promised, c.notes].join(" "))));
    if (!all.length) return result(read("Company commitments", Q), [`The site’s data does not answer this: it has no company commitment to investors on record${tick.length ? ` at ${list(Q.companies.map((c) => c.name))}` : " that matches"}.`], [], "none");
    const by = {};
    all.forEach((c) => { by[c.status] = (by[c.status] || 0) + 1; });
    return result(read("Company commitments", Q), [`${plural(all.length, "commitment")} companies made to investors on AI on record${tick.length ? ` at ${list(Q.companies.map((c) => c.name))}` : ""}: ${list(Object.entries(by).map(([s, n]) => `${n} ${s}`))}.`, "The status is this site’s reading of the public evidence on each record."], all.map((c) => ({ type: "Commitment", title: `${c.company_name || nameOf(D, c.company)}: ${c.status}`, facts: [c.promised, `Engaged by ${c.engaged_by}`, ...(c.evidence || []).slice(0, 2).map((e) => e.text), c.checked ? `Checked ${day(c.checked)}` : ""].filter(Boolean), tags: [], sources: [{ label: "Commitment", url: c.commitment_source_url }, ...(c.evidence || []).map((e, i) => ({ label: `Evidence ${i + 1}`, url: e.url || e.source_url }))].filter((s) => s.url), open: companyOpen({ ticker: c.company }) })));
  };
  A.people = (D, Q) => {
    const at = new Map(D.graph.edges.filter((e) => e.relation === "works-at").map((e) => [e.source, e.target]));
    const ids = Q.orgs.map((o) => o.id), rows = D.people.people.filter((p) => ids.includes(at.get(`person-${p.id}`)) && has(`${p.title} ${p.name}`, Q.words));
    if (!rows.length) return result(read("People", Q), [`The site’s data does not answer this: it lists no ${Q.words.length ? "matching person" : "one"} at ${list(Q.orgs.map((o) => o.name))}.`], Q.orgs.map((o) => orgRec(o)), "none");
    return result(read("People", Q), [`The site lists ${plural(rows.length, "person", "people")} at ${list(Q.orgs.map((o) => o.name))}: ${rows.slice(0, 5).map((p) => `${p.name} (${p.title})`).join("; ")}${rows.length > 5 ? `; and ${rows.length - 5} more` : ""}.`, "Titles are as the organization publishes them. The site lists people working on stewardship and engagement, not all staff."], rows.map(personRec));
  };
  const orgRec = (o) => ({ type: "Organization", title: o.name, facts: [o.n.description || ""].filter(Boolean), tags: [], sources: o.n.source_url ? [{ label: "Source", url: o.n.source_url }] : [], open: nodeOpen(o.id) });
  A.route = (D, Q) => {
    const recs = [], lines = [];
    Q.companies.forEach((e) => {
      const c = e.c, act = window.ACT_LABEL[c.route_status];
      const say = c.shareholder_route === "US proxy rules apply" && act ? `its shares trade publicly and US proxy rules apply. Can shareholders act there? ${act}. ${end(c.route_status_reason || "")}` : c.shareholder_route === "private" ? "it is recorded as privately held, so there is no shareholder-proposal route." : c.shareholder_route ? `it is recorded as ${/^listed/.test(c.shareholder_route) ? c.shareholder_route : `a ${c.shareholder_route}`}, so the US shareholder-proposal rule may not apply.` : "source pending. The site has not confirmed whether it is privately held or whether shareholders can file there.";
      lines.push(`${e.name}: ${say}`);
      recs.push({ type: "Shareholder route", title: e.name, facts: [c.route_note || "", c.bylaw ? c.bylaw.text : "", c.source_note || ""].filter(Boolean), tags: c.shareholder_route ? [] : ["source pending"], sources: [c.route_source_url, c.bylaw && c.bylaw.url].filter(Boolean).map((url) => ({ label: "Source", url })), open: companyOpen(e) });
    });
    return result(read("Can shareholders act there", Q), [...lines, "This is information, not legal advice."], recs);
  };
  A.guide = (D, Q) => result(read("How-to, definition or eligibility", Q), ["The site’s data does not answer this: it holds records, not definitions, eligibility rules or step-by-step guides.", "The federal rule on shareholder proposals is SEC Rule 14a-8; ask “Rule 14a-8” for its records here. For a filing date, ask “When is the filing deadline at” and the company’s name."],
    [{ type: "Page", title: "Plan an engagement", facts: ["Choose a company and a topic, and see what past proposals on it did."], tags: [], sources: [], open: { label: "Open Plan an engagement", how: "tab", id: "planner" } }], "none");
  const pollRec = (p) => ({ type: "Poll", title: p.result, facts: [p.question, `${p.pollster}, ${p.fielded}`, `${p.population}${p.n ? `, ${p.n} people` : ""}`], tags: [], sources: [{ label: "Poll", url: p.url }], open: { label: "Open Effects of AI", how: "tab", id: "topics" } });
  A.polls = (D, Q) => {
    const words = Q.words.filter((w) => !/^(think|thinks|feel|opinions?|americans?|adults?|worried|worry|survey\w*)$/.test(w));
    const rows = D.public_opinion.polls.filter((p) => every(Q, Q.subjects, (s) => s.rec.test(`${p.question} ${p.result}`)) && has(JSON.stringify(p), words));
    if (rows.length && !Q.subjects.length && !words.length && !/\b(polls?|polling|surveys?)\b/.test(Q.q)) return result(read("Public opinion", Q), [`The site has no direct answer to this: its ${plural(rows.length, "poll")} each ask about one use or effect of AI.`], rows.map(pollRec), "closest");
    if (!rows.length) return result(read("Public opinion", Q), ["The site’s data does not answer this: it has no poll on record that matches."], [], "none");
    return result(read("Public opinion", Q), [`${plural(rows.length, "poll")} on record. ${rows.length > 1 ? "For example, from " : ""}${rows[0].pollster}: ${end(rows[0].result)}`, "Each poll asked a different question of a different group, so the figures are not comparable."], rows.map(pollRec));
  };
  // A name or a subject on its own: what the site holds on it, with no claim to answer more.
  A.profile = (D, Q) => {
    const recs = [], lines = [];
    Q.people.forEach((e) => { lines.push(`${e.name} is listed as ${e.p.title}, ${e.p.org_name}.`); recs.push(personRec(e.p)); });
    Q.orgs.forEach((o) => {
      const props = pickProposals(D, { ...Q, orgs: [o], words: [] });
      lines.push(`${o.name}: ${o.n.description ? end(o.n.description) : "on record."} Named as a filer on ${plural(props.length, "AI proposal")}.`);
      recs.push(orgRec(o), ...props.map((p) => proposalRec(D, p)));
    });
    Q.companies.forEach((e) => {
      const props = pickProposals(D, { ...Q, companies: [e], orgs: [], words: [] }), dep = D.value_chain_dependence.rows.filter((r) => r.company === e.id), dl = e.c.next_proposal_deadline;
      lines.push(`${e.name}: ${props.length ? plural(props.length, "AI proposal") : "no AI proposals"} on record${Q.subjects.length ? ` on ${list(Q.subjects.map((s) => s.label))}` : ""}${dl && dl >= today() ? `; next filing deadline ${day(dl)}` : ""}${dep.length ? `; ${plural(dep.length, "record")} of reliance on a customer or supplier` : ""}.`);
      recs.push({ type: "Company", title: e.name, facts: [e.c.engagement_basis ? e.c.engagement_basis.text : e.c.why_included || ""].filter(Boolean), tags: [], sources: [(e.c.engagement_basis || {}).url || e.c.source_url].filter(Boolean).map((url) => ({ label: "Source", url })), open: companyOpen(e) }, ...props.map((p) => proposalRec(D, p)), ...(Q.subjects.length ? [] : dep.map((r) => dependRec(D, r))));
    });
    return result(read("What the site holds", Q), lines, recs);
  };
  A.subject = (D, Q) => {
    const eff = new Set(Q.subjects.flatMap((s) => s.effects)), props = pickProposals(D, Q), laws = D.instruments.instruments.filter((i) => i.instrument_type === "binding_law" && i.status === "in_force" && inLaw(i, Q));
    const E = D.ai_effects.areas.flatMap((a) => a.effects).filter((e) => eff.has(e.id));
    // Two subjects ("child labor") need evidence on both at once, not evidence on either.
    const both = (...t) => Q.subjects.length < 2 || Q.subjects.every((s) => s.rec.test(t.join(" ")));
    const ev = E.flatMap((e) => [...(Q.subjects.length > 1 ? [] : [{ type: "Effect of AI", title: e.label, facts: [e.what], tags: [], sources: [], open: { label: "Open Effects of AI", how: "tab", id: "topics" } }]), ...(e.evidence || []).filter((x) => both(x.text)).map((x) => ({ type: "Evidence", title: x.text, facts: [`${x.source}, ${day(x.date)}`], tags: [], sources: x.url ? [{ label: "Source", url: x.url }] : [], open: { label: "Open Effects of AI", how: "tab", id: "topics" } }))]);
    if (!props.length && !laws.length && !ev.length) return result(read("What the site holds", Q), [`The site’s data does not answer this: it has no record on ${list(Q.subjects.map((s) => s.label))} together.`], [], "none");
    return result(read("What the site holds", Q), [`On ${list(Q.subjects.map((s) => s.label))}, the site holds ${plural(props.length, "AI proposal")}, ${plural(laws.length, "binding law")} in force and ${plural(ev.filter((x) => x.type === "Evidence").length, "piece")} of evidence.`, "Ask “who filed”, “which laws” or “most support” for a direct answer."], [...ev, ...props.map((p) => proposalRec(D, p))], "closest");
  };
  // No known kind of question: records that contain every word that carries meaning.
  A.search = (D, Q) => {
    const words = [...Q.words, ...Q.companies.map((c) => low(c.name)), ...Q.orgs.map((o) => low(o.name))], recs = [];
    const fits = (t) => has(t, words) && Q.subjects.every((s) => s.rec.test(t));
    if (words.length || Q.subjects.length) {
      D.proposals.proposals.forEach((p) => { if (fits(`${nameOf(D, p.company)} ${propText(p)} ${p.notes || ""}`)) recs.push(proposalRec(D, p)); });
      D.instruments.instruments.forEach((i) => { if (i.instrument_type !== "investor_action" && fits([i.name, i.issuer, i.applies_to, i.notes, ...(i.areas || []).map((a) => a.coverage_note)].join(" "))) recs.push(lawRec(D, i, [])); });
      D.causality.events.slice().reverse().forEach((e) => { if (!recs.some((r) => r.open.id === e.id) && fits(`${e.title} ${e.summary} ${e.actor}`)) recs.push({ type: "Event", title: e.title, facts: [day(e.date), e.summary], tags: [], sources: e.source_url ? [{ label: "Source", url: e.source_url }] : [], open: { label: "Open in AI governance", how: "event", id: e.id } }); });
      D.ai_effects.areas.flatMap((a) => a.effects).forEach((e) => (e.evidence || []).forEach((x) => { if (fits(`${e.label} ${x.text}`)) recs.push({ type: "Evidence", title: x.text, facts: [`${x.source}, ${day(x.date)}`], tags: [], sources: x.url ? [{ label: "Source", url: x.url }] : [], open: { label: "Open Effects of AI", how: "tab", id: "topics" } }); }));
    }
    if (recs.length) return result(read("Records that mention", Q), ["The site has no direct answer to this.", `${plural(recs.length, "record mentions", "records mention")} what you asked about.`], recs, "closest");
    return result(read("Not matched", Q), [`The site’s data does not answer this${Q.words.length ? `. Nothing on record matches ${list(Q.words.map((w) => `“${w}”`))}` : ""}.`, "It covers AI shareholder proposals and votes, who files them, the companies across the AI value chain, and the laws that reach AI."], [], "none");
  };


  // The layers of the AI value chain, and which companies the site puts in each.
  const TIER_ASK = [["chips", /\b(chips?|semiconductors?|hardware|memory|gpus?|foundr(y|ies))\b/], ["datacenters", /\bdata.?cent(er|re)s?\b|\bpower\b/], ["compute", /\b(cloud|compute|computing|hyperscalers?|platforms?)\b/], ["labs", /\b(frontier )?labs?\b|\bmodel (makers?|developers?)\b|\btrain\w*\b/], ["capital", /\b(strategic )?investors?\b|\bcapital\b/], ["deployers", /\b(deployers?|products?|apps?|applications?)\b/]];
  A.chain = (D, Q) => {
    const T = D.value_chain.tiers, want = TIER_ASK.filter(([, re]) => re.test(Q.q)).map((t) => t[0]), co = new Set(Q.companies.map((c) => c.id));
    const tiers = co.size ? T.filter((t) => t.companies.some((id) => co.has(id))) : want.length ? T.filter((t) => want.includes(t.id)) : T;
    const recs = tiers.map((t) => ({ type: "Value chain layer", title: t.label, facts: [t.what_it_is, `Companies here: ${some(t.companies.map((id) => nameOf(D, id)), 12)}`], tags: [], sources: [], open: { label: "Open in AI value chain", how: "tab", id: "value-chain" } }));
    const lines = co.size ? Q.companies.map((c) => { const in_ = T.filter((t) => t.companies.includes(c.id)).map((t) => t.label); return in_.length ? `${c.name} is in ${plural(in_.length, "layer")} of the value chain: ${list(in_)}.` : `${c.name} is not placed in a layer of the value chain here.`; })
      : tiers.length === T.length ? [`The site splits the AI value chain into ${T.length} layers: ${list(T.map((t) => t.label))}.`] : tiers.map((t) => `${t.label}: ${end(t.what_it_is)} The site places ${plural(t.companies.length, "company", "companies")} here: ${some(t.companies.map((id) => nameOf(D, id)), 8)}.`);
    return result(read("AI value chain", Q), [...lines, "A company can sit in more than one layer. The layers are this site’s own grouping."], recs);
  };
  A.regulators = (D, Q) => {
    const R = D.regulators?.bodies || [], code = (p) => ({ "the European Union": "EU", China: "China", "the United Kingdom": "UK", "the United States": "US", "US federal law": "US" })[p[0]];
    const want = Q.places.map(code).filter(Boolean), rows = R.filter((b) => !want.length || want.includes(b.jurisdiction));
    if (!rows.length) return result(read("Regulators and public bodies", Q), [`The site’s data does not answer this: it lists no public body ${Q.places.length ? `in ${list(Q.places.map((p) => p[0]))}` : "that matches"}.`], [], "none");
    return result(read("Regulators and public bodies", Q), [`The site lists ${plural(rows.length, "public body", "public bodies")} that issue AI rules or policy${want.length ? ` in ${list(Q.places.map((p) => p[0]))}` : ""}: ${some(rows.map((b) => b.name), 8)}.`, "Being listed means the body issues AI rules or policy that the site tracks. It does not rank them or say which one has the final say."], rows.map((b) => ({ type: "Public body", title: b.name, facts: [b.jurisdiction], tags: [], sources: b.url ? [{ label: "Website", url: b.url }] : [], open: D.graph.nodes.some((n) => n.id === `gov-${b.id}`) ? nodeOpen(`gov-${b.id}`) : { label: "Open in Stakeholders", how: "tab", id: "network" } })));
  };
  // A campaign is one ask at one company, followed from filing to vote and any commitment.
  A.campaigns = (D, Q) => {
    const C = (D.campaigns?.campaigns || []), tick = Q.companies.map((c) => c.ticker || c.id), F = filers(D);
    const rows = C.filter((c) => (!tick.length || tick.includes(c.company)) && every(Q, Q.orgs, (o) => c.proposals.some((id) => (F.get(id) || []).some((f) => f.id === o.id))) && every(Q, Q.subjects, (s) => s.rec.test(`${c.ask_label} ${c.states.map((x) => x.title).join(" ")}`)));
    const what = "Campaigns (one ask at one company)";
    if (!rows.length) return result(read(what, Q), [`The site’s data does not answer this: it has no campaign on record ${scope(Q) || "that matches"}.`], [], "none");
    const say = (c) => `${nameOf(D, c.company)}, ${/^.[A-Z]/.test(c.ask_label) ? c.ask_label : low(c.ask_label[0]) + c.ask_label.slice(1)}: ${plural(c.filings, "filing")}${c.best_support != null ? `, best support ${c.best_support}%` : ""}; stage “${c.stage_label}”`;
    return result(read(what, Q), [`${plural(rows.length, "campaign")} on record ${scope(Q) || "across the companies this site covers"}.`, ...rows.slice(0, 5).map((c) => `${end(say(c))}`), "The stage is this site’s reading of the public record: concern raised, company engaged, commitment made or commitment delivered."],
      rows.sort((a, b) => b.filings - a.filings).map((c) => ({ type: "Campaign", title: `${nameOf(D, c.company)}: ${c.ask_label}`, facts: [`Stage: ${c.stage_label} (based on ${c.stage_basis})`, `${plural(c.filings, "filing")}, ${plural(c.votes, "vote")}${c.best_support != null ? `, best support ${c.best_support}%` : ""}`, ...c.states.slice(-3).map((x) => `${x.date}: ${x.label}${x.title ? `, “${x.title}”` : ""}`)], tags: c.critical_only ? ["filed from a critical stance on ESG"] : [], sources: uniq(c.states.map((x) => x.source_url).filter(Boolean)).slice(-3).map((url, i) => ({ label: `Source ${i + 1}`, url })), open: companyOpen({ ticker: c.company, id: c.company }) })));
  };
  A.passThrough = (D, Q) => {
    const P = D.pass_through_voting?.families || [], fam = FAMILY.filter(([, re]) => re.test(Q.q)).map((f) => f[0]);
    const rows = P.filter((f) => !fam.length || fam.some((x) => low(f.family).startsWith(low(x).split(" ")[0])));
    if (!rows.length) return result(read("Pass-through voting", Q), ["The site’s data does not answer this: it has no pass-through voting record for that fund family."], [], "none");
    const yes = rows.filter((f) => f.offered === true);
    return result(read("Pass-through voting", Q), [/\bwhat (is|are|does)\b/.test(Q.q) ? "Pass-through voting, or voting choice, lets the people who own a fund choose how the fund votes their share at company meetings." : "", `Of ${plural(rows.length, "fund family", "fund families")} checked, ${yes.length ? `${list(yes.map((f) => f.family))} ${yes.length === 1 ? "offers" : "offer"} fund shareholders a choice in how their share of fund votes is cast` : "none was found to offer fund shareholders a choice in how their share of fund votes is cast"}.`, rows.length > yes.length ? `No program was found on the pages checked for ${list(rows.filter((f) => f.offered !== true).map((f) => f.family))}. That is not the same as a no.` : "", "Checked as of November 2026."], rows.map((f) => ({ type: "Pass-through voting", title: `${f.family}: ${f.offered === true ? "offered" : "no program found"}`, facts: [f.note], tags: [], sources: f.source_url ? [{ label: "Source", url: f.source_url }] : [], open: { label: "Open fund votes", how: "tab", id: "votes" } })));
  };
  // Board members, executives and staff counts are not records this site keeps.
  A.notHeld = (D, Q) => {
    const held = Q.companies.length || Q.orgs.length ? A.profile(D, { ...Q, words: [], years: [], span: null, subjects: [] }).records.slice(0, 1) : [];
    return result(read("Not held", Q), ["The site’s data does not answer this: it does not list company boards, executives or staff.", "It lists people who work on stewardship and engagement at investors and advocacy groups."], held, "none");
  };

  // ---------- Declined questions ----------
  const DECLINE = [
    [/\b(should|shall|ought|recommend\w*|advise|advice|best way|better to|right way|best)\b.*\b(vote|voting|support|oppose|abstain|back|ballot)\b|\b(which way|how) to vote\b|\bdeserves?\b|\bhow (should|would you|do you think)\b.*\bvote/, "The site does not recommend how to vote. It informs, and it does not coordinate votes."],
    [/\b(should|shall|ought|recommend\w*|advise|advice|good|bad|safe|worth|smart)\b.*\b(buy|buying|sell|selling|divest\w*|invest|investment|investing|stocks?|shares|portfolio|hold)\b|\b(stock|share) price\b|\bprice target\b|\b(over|under)valued\b/, "The site gives no investment advice and holds no share-price forecasts."],
    [/\b(will|would|going to|likely|likelihood|chances?|odds|predict\w*|forecast\w*|expect(ed)? to|probability)\b.*\b(pass|win|succeed|fail|lose|approved?|support|majority|happen|get|adopted|vote)\b/, "This search does not forecast. It can only show what is on record."],
    [/\b(should|shall|ought|recommend\w*|advise|advice|best|better|smartest)\b.*\b(target\w*|re-?file|file|filing|co-?fil\w*|engage|engaging|partner\w*|join|approach|focus|prioriti[sz]e|pick|choose|next)\b|\bwho (to|should we|should i) (work|partner|file|co-?file)\b/, "The site does not suggest where to file, whom to file with or what to do next. It shows what is on record, so each reader can decide."],
    [/\b(coordinat\w+|collu\w+|acting together|act together|working together|team up|conspir\w+)\b/, "The site informs and does not coordinate. A shared filing is recorded only where a source names the co-filers, and it does not mean investors agreed how to vote."],
  ];

  // Which kind of question it is, most specific first.
  function route(Q, D) {
    const q = Q.q, t = (re) => re.test(q), co = Q.companies.length, org = Q.orgs.length, rest = Q.words.filter((w) => !VOCAB.has(w));
    const fam = FAMILY.some(([, re]) => re.test(q)), filed = t(/\b(fil(e|ed|es|er|ers|ing|ings)|proposals?|resolutions?|co-?fil\w+|submitted|sponsor\w*)\b/);
    const law = Q.aiAct || Q.rule || t(/\b(laws?|legislation|regulat\w+|rules?|acts?|bills?|polic(y|ies)|legal|illegal|statutes?)\b/);
    if (t(/\b(polls?|polling|survey\w*|public opinion)\b|\b(americans?|public|people|voters|adults)\b.*\b(think|feel|worr\w+|support|favou?r|want|trust|concerned)\b/)) return "polls";
    if (t(/\b(commitments?|committed|pledges?|pledged|promises?|promised)\b/)) return "commitments";
    if (t(/\bpass.?through\b|\b(investor|voting) choice\b/)) return "passThrough";
    if (t(/\b(who('s| is| are| sits?)? on (the |its )?board|board members?|directors\b|ceo|chief executive|executives?|employees|staff count|headcount)\b/) && !filed && !org) return "notHeld";
    if (t(/\bcampaigns?\b/)) return "campaigns";
    if (Q.rule && !co) return "laws";
    if (t(/\b(regulators?|agenc(y|ies)|public bodies|government bodies|supervisors?)\b/) && !filed && !co) return "regulators";
    if (t(/\bvalue chain\b|\blayers?\b|\btiers?\b/) || (!co && !org && !filed && !law && t(/^ ?(who|which companies|what companies)\b/) && t(/\b(makes?|make|build|builds|provides?|runs?|are the|owns?)\b/) && TIER_ASK.some(([, re]) => re.test(q)))) return "chain";
    if (t(/\b(need|needed|eligib\w+|threshold|minimum|requirements?|qualify|required)\b/) && filed) return "guide";
    if (t(/\b(deadlines?|last day|due dates?)\b/) || t(/\b(when|by when)\b.*\b(file|submit)\b/)) return "deadline";
    if (co && t(/\bwhen\b/) && !t(/\bwhen (was|were|did)\b/) && t(/\b(meetings?|votes?|ballots?|meet)\b/) && !t(/\b(voted|filed)\b/)) return "upcoming";
    if (co && t(/\bmeeting\b/) && t(/\bdates?\b/)) return "upcoming";
    if (t(/\bwho (holds?|has|have|controls?)\b.*\bvotes\b/)) return "control";
    if (!co && !org && (t(/\bhow (do|can|could|to|would|does)\b.*\b(file|submit|vote|engage)\b/) || (t(/^ ?(what is|what's|what are|what does|define)\b.*\b(proposals?|proxy|shareholders?|resolutions?|co-?filers?|stewardship|mean)\b/) && !Q.subjects.length && !Q.years.length && t(/^ ?(what is|what's|define|what does)\b| are (shareholder )?(proposals|resolutions) ?$/)))) return "guide";
    if (co && t(/\b(privately held|private|public(ly)?( traded| listed)?|listed)\b/) && !filed) return "route";
    if (co && t(/\b(can|could|may|able|allowed)\b.*\b(file|submit|shareholders?|act|vote|investors?)\b/)) return "route";
    if ((t(/\b(who|control\w*|founders?|how much)\b/) && t(/\b(votes|voting power|voting control|vote share|voting rights)\b/) && !t(/\b(voted|most votes)\b/) && !filed) || (t(/\b(controls?|controlled|dual.class)\b/) && !filed)) return "control";
    if (co && t(/\b(revenues?|sales|rel(y|ies|iant)|depends?|depended|dependent|purchases|biggest customers?|main customers?|largest customers?)\b/)) return "depends";
    if (law && !filed) return "laws";
    if (Q.failed || t(/\b(passed|pass|passes|majority|won|win|approved?|succeeded|succeed)\b/)) return "passed";
    if (t(/\b(upcoming|coming up|next|ahead|this month|this week|on the ballot)\b/) && t(/\b(votes?|voting|meetings?|ballots?|proposals?|up)\b/)) return "upcoming";
    if (co && org && t(/\bhow (much|many)\b.*\bvotes?\b.*\b(have|has|hold|holds|control|controls)\b/)) return "holdings";
    if (((fam || t(/\b(funds?|fund famil\w+)\b/) || org) && t(/\b(votes?|voted|voting|supported|opposed|back(ed)?)\b/) && !t(/\b(filed?|filers?)\b/)) || t(/\bwho (voted|supported|opposed|backed)\b/)) return "fundVotes";
    if (fam && t(/\b(did|does|do|has|have)\b.*\b(support(ed)?|oppose[ds]?|against)\b/) && !t(/\bsupport (did|does|do|has|have)\b/)) return "fundVotes";
    if (Q.latest) return "proposals";
    if (t(/\baverage|\bmean\b|\btypical/) && t(/\b(support|votes?)\b/)) return "average";
    if (t(/\b(who|which|what)\b.*\b(most|biggest|top)\b/) && (filed || t(/\bwithdrew\b/)) && !t(/\b(support|votes?|supported|backing|popular|successful)\b/)) return "mostFiled";
    if (Q.pct || (!Q.latest && t(/\b(most|highest|top|biggest|largest|least|lowest|fewest|popular)\b/) && t(/\b(support\w*|votes?|voted|backing|backed|popular|proposals?)\b/))) return "support";
    if (!Q.latest && t(/\bhow much support\b/) && !(co && (org || Q.subjects.length))) return "average";
    if (filed || t(/\b(withdr[ae]w\w*|exclu\w+)\b/) || (t(/\b(results?|votes?|voted)\b/) && (co || Q.subjects.length) && !org)) return "proposals";
    if (co && !rest.length && (org || Q.years.length) && !t(/\b(own\w*|holds?|shares|stakes?|invest\w*|holdings|suppl\w+)\b/)) return "proposals";
    if (org && t(/\b(who|people|contacts?|team|works?|leads?|runs?|heads?|stewardship|staff)\b/) && !t(/\b(own|owns|holds?|shares|stake)\b/)) return "people";
    if (co && !org && t(STAKE) && outward(q, Q.at.get(firstNamed(Q).id)) && (co > 1 || t(/\b(shares|holdings?|invested in by)\b/))) return "ties";
    const listed = !co || Q.companies.some((c) => D.holdings.holdings.some((h) => h.company === c.ticker));
    if ((org || (co && listed && t(/\b(shares|shareholders?|stockholders?|holdings|holders?|investors?|owns the most|owners?)\b/) && !t(/\b(stakes?|invested)\b/))) && t(/\b(own\w*|hold\w*|shares|stakes?|invest\w*|shareholders?|stockholders?|holdings|much)\b/)) return "holdings";
    if (co && t(/\b(suppl\w+|buys?|bought|customers?|chips?|makes?|manufactur\w+|sells?|compute|computing|stakes?|invest\w*|own\w*|fund(s|ed|ers|ing)?|back(s|ed|ers)?|parent|leases?|power)\b/)) return "ties";
    if ((co || org || Q.people.length) && !rest.length) return "profile";
    if (Q.subjects.length && !rest.length) return "subject";
    return "search";
  }

  // What each kind of answer really uses: names (c companies, o organizations, p people, s subjects, l places,
  // y years, % support level, k filers critical of ESG), and the question words it acts on. Any other word or name is
  // "unused", and stops the reply from being given as a direct answer. Words may depend on the question (a function).
  const W = (t) => new Set(t.split(" "));
  const LAW_WORDS = "require requires required requirement requirements say says mean means when start starts law laws legislation regulation regulations regulate regulates regulated regulating rule rules act acts bill bills policy policies statute statutes cover covers covering covered apply applies force effect enacted passed adopted proposed pending withdrawn repealed rescinded revoked coming upcoming next soon new newest latest recent exist";
  const PROP = "proponent proponents proposal proposals resolution resolutions shareholder shareholders shareowner shareowners stockholder stockholders company companies file filed files filing filings";
  // Kinds whose words are everyday ones ("make", "power", "run"); elsewhere they still narrow records by their text.
  const OWN_WORDS = new Set(["chain", "regulators", "campaigns", "passThrough"]);
  const KINDS = {
    support: ["cosy%k", W(`${PROP} most highest top greatest biggest largest least lowest fewest popular support supported supports supporting backing backed vote votes voted voting percent percentage receive received result results level levels against opposition`)],
    average: ["cosy%k", W(`${PROP} average mean typical support vote votes voting level percent percentage`)],
    passed: ["cosyk", W(`${PROP} pass passed passes majority won win approve approved succeed succeeded vote votes voted voting support`)],
    proposals: ["cosy%k", W(`${PROP} submit submitted submits sponsor sponsors sponsored filer filers co-filer co-filers co-filed cofiler cofilers propose proposed proposes investor investors group groups organization organizations firm firms vote votes voted voting support result results outcome outcomes withdraw withdrawn withdrew exclude excluded blocked omitted upcoming pending ballot ballots annual meeting meetings new recent recently co-file lead led leads leading alongside partner partners cover covers covered covering address addresses addressing ask asks asking concern concerning sec let allowed allow`)],
    mostFiled: ["cosyk", W(`${PROP} most biggest top filer filers investor investors group groups organization organizations firm firms submitted sponsored withdraw withdrawn withdrew excluded receive received`)],
    fundVotes: ["cosykf", W(`${PROP} fund funds family families vote votes voted voting support supported supports back backed oppose opposed opposes against favor favour yes asset manager managers`)],
    control: ["c", W("control controls controlled controlling hold holds holder holders vote votes voting power rights share shares most majority percent percentage company companies shareholder shareholders class stock")],
    deadline: ["cy", W(`${PROP} when submit co-file deadline deadlines date dates next due day annual meeting`)],
    upcoming: ["cy", W(`${PROP} when upcoming coming next ahead vote votes voting meeting meetings ballot ballots annual date dates hold meet soon scheduled`)],
    depends: ["c", (Q) => W(`customer customers supplier suppliers rely relies reliant reliance depend depends depended dependent biggest main largest top most percent percentage share company companies${Q.companies.length > 1 || /\b(customers?|suppliers?|rel(y|ies)|depend\w*)\b/.test(Q.q) ? " revenue revenues sales buy purchases" : ""}`)],
    ties: ["c", W("supply supplies supplied supplier suppliers chip chips buy buys bought sell sells sold manufacture manufactures manufacturer manufacturers makes maker makers provide provides provider providers compute computing cloud power electricity lease leases customer customers own owns owned owner owners stake stakes equity invest invests invested investing investment investments investor investors fund funds funded funding funder funders shares share holding holdings holder holders shareholder shareholders back backs backed backer backers parent company companies hold holds tie ties")],
    holdings: ["co", W("how many much own owns owned owner owners hold holds holding holdings holder holders share shares stock stocks stake stakes invest invests invested investment investments investor investors shareholder shareholders stockholder stockholders biggest largest top most percent percentage company companies")],
    laws: ["sly", (Q) => W(`${Q.rule ? `${PROP} changed change changes changing still after can sec propose proposals rescind rescinded rescission repeal ` : ""}${LAW_WORDS}`)],
    commitments: ["cs", W("commitment commitments committed commit pledge pledges pledged promise promises promised kept keep deliver delivered status company companies investor investors shareholder shareholders")],
    people: ["o", W("people person contact contacts team work works lead leads run runs head heads stewardship staff engagement responsible")],
    route: ["c", W(`${PROP} submit act vote investor investors private privately public publicly traded listed company stock exchange`)],
    polls: ["s", W("poll polls polling survey surveys surveyed public opinion opinions americans american people voters adults think thinks feel worried worry concerned support want trust favor")],
    chain: ["cs", W("value chain layer layers tier tiers part parts who makes make made build builds provide provides provider providers run runs own owns are company companies chip chips semiconductor semiconductors hardware memory gpu gpus foundry foundries data center centers centre centres datacenter datacenters power cloud compute computing hyperscaler hyperscalers platform platforms lab labs frontier model models maker makers developer developers train trains training strategic investor investors capital deployer deployers product products app apps application applications sit sits")],
    regulators: ["l", W("regulator regulators regulate regulates regulating oversee oversees overseeing agency agencies public bodies body government supervisor supervisors issue issues rules policy charge responsible")],
    campaigns: ["cosy", W(`${PROP} campaign campaigns target targets targeting targeted run running stage stages status progress engagement engagements`)],
    passThrough: ["f", W("pass-through pass through voting vote votes choice investor investors fund funds family families offer offers offered program programs let lets allow allows shareholder shareholders")],
    notHeld: ["co", null],
    profile: ["cops", W("company")],
    subject: ["s", W("effect effects impact impacts risk risks harm harms")],
    guide: ["cospl%ykf", null], // never answers, so there is nothing to leave out
    search: ["cos", W("")],
  };
  const VOCAB = new Set(Object.entries(KINDS).filter(([k]) => !OWN_WORDS.has(k)).map((e) => e[1]).flatMap((k) => (k[1] instanceof Set ? [...k[1]] : [])).concat(LAW_WORDS.split(" ")).concat("first earliest last latest newest oldest old best worst greatest smallest fewer less more over under before after until since management manager need lost legal illegal leads owner older early late good bad important main successful average next last against top revenue revenues sales purchases enforce enforces enforced enforcement down year years zero second exactly way different topic topics often when where".split(" ")));

  // Splits the question into what this kind of answer uses (a copy of Q) and the words and names it would ignore.
  function fit(Q, kind) {
    const [takes, uses] = KINDS[kind], used = typeof uses === "function" ? uses(Q) : uses, U = { ...Q }, left = [];
    const drop = (code, key, say) => { if (!takes.includes(code) && Q[key].length) { left.push(...Q[key].map(say)); U[key] = []; } };
    drop("c", "companies", (c) => c.name); drop("o", "orgs", (o) => o.name); drop("p", "people", (p) => p.name);
    drop("s", "subjects", (s) => s.label); drop("l", "places", (p) => p[0]); drop("f", "fams", (f) => f); drop("y", "years", String);
    if (!takes.includes("y") && Q.span) { left.push(Q.spanSaid); U.span = null; U.spanSaid = ""; }
    if (!takes.includes("%") && Q.pct) { left.push(Q.pct.said); U.pct = null; }
    if (!takes.includes("k") && Q.critical) { left.push("critical of ESG"); U.critical = false; }
    if ((kind === "profile" || kind === "subject") && /\bhow (many|much)\b/.test(Q.q)) left.push(/\bhow (many|much)\b/.exec(Q.q)[0]);
    if (Q.latest && kind !== "proposals") left.push("latest");
    // Forms of question whose words look usable but ask for something this kind of answer does not give.
    const odd = (re) => { const m = re.exec(Q.q); if (m) left.push(m[0].trim()); };
    if (kind === "laws" && !Q.rule) odd(/^ ?who\b|\bwhom\b|\bwho does\b/);
    if (kind === "people") odd(/\bhow many\b/);
    if (kind === "holdings") odd(/\bhow many (shareholders?|stockholders?|investors?|owners?|holders?)\b/); // a count of every shareholder is not on record
    if (kind === "ties") odd(/\b(sells?|who has) \S+ chips\b/); // who sells Nvidia's chips on is not who supplies Nvidia
    if (kind === "people" && !/\b(stewardship|engagement|team)\b/.test(Q.q)) odd(/\b(runs?|leads?|heads?)\b/);
    const named = [...Q.at].filter(([id]) => Q.companies.some((c) => c.id === id)).map(([id, at]) => ({ id, before: Q.q.slice(0, at), after: Q.q.slice(at + Q.said.get(id).length) }));
    // "Did Meta lose?" is about the company, and a proposal that fails is a result the company asked for.
    if (kind === "passed" && named.some((n) => !/\b(at|against) $/.test(n.before) && !/^'s/.test(n.after))) odd(/\b(won|wins?|lost|loses?)\b/);
    // "Did Meta support the proposal?" asks for the company's position; the records hold its shareholders' votes.
    named.forEach((n) => { const m = /^ (ever )?(support|back|oppose|vote|approve|favou?r|endorse|recommend)s?\b/.exec(n.after); if (m && /\b(did|does|do|has|will|would) $/.test(n.before)) left.push(`${Q.said.get(n.id)}${m[0]}`); });
    // A product or a company it owns is read as the owner, so "Who owns Instagram?" must not name Meta's shareholders.
    if (["ties", "holdings", "control", "route", "people"].includes(kind)) named.forEach((n) => { if (PART.has(Q.said.get(n.id))) left.push(Q.said.get(n.id)); });
    U.words = [];
    const words = used ? Q.words.filter((w) => !used.has(w)) : [];
    return { U, left, words };
  }

  function find(question, D) {
    const Q = parse(question, D);
    if (!Q.raw) return null;
    // "When will Apple meet?" and "Will there be a vote?" ask about the calendar, not for a forecast.
    const dated = /^ ?when\b|\bwill there be\b/.test(Q.q);
    const no = DECLINE.find(([re], i) => re.test(Q.q) && !((i === 2 || i === 3) && dated));
    if (no) {
      const past = no !== DECLINE[1] && (Q.companies.length || Q.orgs.length || Q.subjects.length) ? pickProposals(D, { ...Q, words: [], years: [], span: null, pct: null }).sort((a, b) => b.year - a.year) : [];
      return { kind: "declined", read: "", lines: [no[1], past.length ? `Here is the past record: ${plural(past.length, "AI proposal")} ${scope({ ...Q, years: [], spanSaid: "", pct: null })}.` : ""].filter(Boolean), records: past.map((p) => proposalRec(D, p)) };
    }
    const quote = (a) => list(a.map((w) => `“${w}”`));
    // What the site holds on the names in the question, when the question itself can't be answered.
    const instead = (lines, kind = "unread") => {
      const held = Q.companies.length || Q.orgs.length || Q.people.length ? A.profile(D, { ...Q, words: [], years: [], span: null, spanSaid: "", pct: null, subjects: [] }).records : [];
      return result("", [...lines, held.length ? "Below is what the site does hold on the names you asked about." : "The site covers AI shareholder proposals and votes, who files them, the companies across the AI value chain, and the laws that reach AI."], held, kind);
    };
    const cant = Q.words.filter((w) => CANT.has(w));
    if (cant.length) return instead([`This search can’t follow the word ${quote(cant)}, so it has not answered. Ask for one fact at a time, such as “Which AI proposals got the most support?”`]);

    const kind = route(Q, D), { U, left, words } = fit(Q, kind), plain = words.filter((w) => !VOCAB.has(w));
    // Ordinary words may narrow the records ("proposals about Rekognition"); words with a job in another kind of
    // question ("first", "against") never do, because finding them in a record's text would prove nothing.
    if (!left.length && plain.length === words.length) {
      const r = A[kind](D, { ...U, words });
      if (!words.length) return r;
      if (r.records.length && r.kind !== "none") {
        // A law's text mentioning a word ("Germany", "ban") doesn't show the law is about it, so that is only a close match.
        if (kind === "laws") return { ...r, kind: "closest", lines: [`${plural(r.records.length, "law, rule or guideline mentions", "laws, rules and guidelines mention")} ${quote(words)}. Mentioning it does not mean the rule is about it.`] };
        if (NARROWS.has(kind)) return kind === "search" ? r : { ...r, lines: [...r.lines, `Counts only records that mention ${quote(words)}.`] };
        const hit = r.records.filter((x) => has([x.title, ...x.facts].join(" "), words));
        if (hit.length === r.records.length) return r; // every record holds the word ("How much of Tesla does Elon Musk control?")
        if (hit.length) return { ...r, kind: "closest", lines: [`The site has no direct answer to this. ${plural(hit.length, "record")} of this kind ${hit.length === 1 ? "mentions" : "mention"} ${quote(words)}.`], records: hit };
      }
    }
    const unused = [...left, ...words];
    const narrow = U.companies.length || U.orgs.length || U.subjects.length || U.places.length || U.years.length || U.span || U.pct || U.critical || Q.aiAct || Q.rule || Q.fams.length;
    if (plain.length) {
      const r = A.search(D, { ...Q, words: plain });
      if (r.kind === "closest") return unused.length > plain.length ? { ...r, lines: [`This search could not use ${quote(unused.filter((w) => !plain.includes(w)))}, so it has not answered directly.`, r.lines.at(-1)] } : r;
    }
    if (narrow && kind !== "search" && kind !== "profile") {
      const r = A[kind](D, U);
      if (r.records.length && r.kind !== "none") return result(r.read, [`This search could not use ${quote(unused)}, so it has not answered directly. The closest records are below.`], r.records, "closest");
    }
    // Nothing on record mentions the word: the data lacks it. A word the search can't act on says nothing about the data.
    return plain.length && !left.length ? instead([`The site’s data does not answer this. Nothing on record matches ${quote(plain)}.`], "none") : instead([`This search could not use ${quote(unused)}, so it has not answered. Try asking for one fact another way.`]);
  }
  // Kinds that can narrow their own records by an ordinary word in the question.
  const NARROWS = new Set(["support", "average", "passed", "proposals", "mostFiled", "fundVotes", "laws", "commitments", "people", "polls", "search"]);

  // Only companies with a profile page can open one; the rest open the value chain.
  function ask(question, D) {
    const r = find(question, D);
    (r ? r.records : []).forEach((x) => { if (x.open.how === "company" && !D.companies.some((c) => c.ticker === x.open.id || c.id === x.open.id)) x.open = { label: "Open in AI value chain", how: "tab", id: "value-chain" }; });
    return r;
  }
  window.ASK = { find: ask };
})();
