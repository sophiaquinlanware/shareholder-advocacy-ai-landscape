// Ask the site, part 1: reads a plain-language question and answers it from data/ (owner, 2026-12-10; plan
// docs/plans/2026-12-10-ask-the-site.md). It runs in the visitor's browser; the question is sent nowhere and not stored.
//
// How it stays honest:
//   1. Every sentence is filled in from records, and every record comes back with its source and its review label.
//   2. Every word of the question must be understood or be found in a record. A word that is neither turns the answer
//      into "the data does not answer this", so a question is never quietly answered without part of it.
//   3. Questions about how to vote, what to buy or what will happen are declined.
//
// window.ASK.find(question, D) returns { kind, read, lines, records } and touches no page element, so a later version
// can hand the same records to an AI model. kind: "answer", "closest", "none" or "declined". ask-view.js draws it.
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
      else if (had.ent !== ent && had.short) out.delete(a); // a shortened name two groups share names neither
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
    ["the United States", /\b(us|u\.s\.|usa|united states|america|american)\b/, (i) => i.jurisdictions.includes("US")],
  ];
  const FAMILY = [["BlackRock (iShares)", /\b(blackrock|ishares)\b/], ["Vanguard", /\bvanguard\b/], ["Parnassus", /\bparnassus\b/], ["Calvert", /\bcalvert\b/], ["Domini", /\bdomini\b/], ["Green Century", /\bgreen century\b/], ["Impax (Pax)", /\b(impax|pax)\b/], ["TIAA-CREF", /\b(tiaa|cref|nuveen)\b/], ["Praxis", /\bpraxis\b/]];

  // Words the reader understands or that carry no meaning of their own. Anything else must be found in a record.
  // "not", "why", "before", "compare" and "trend" are left out on purpose: they change a question in ways it can't follow.
  const KNOWN = new Set(`a about above across act action actions active acts address adopted after again against agreed ahead ai all allow allowed also am among an and annual any applies apply approved are around artificial as ask asked asking asks at average away back backed backers backs ballot ballots be been being best big biggest bill bills board buy buys by came can cast chip chips close co cofiled cofiler cofilers combined come comes coming co-filer co-filers co-filed co-filing commit commitment commitments commits committed companies company concerning contact contacts contains control controlled controlling controls could count cover covered covering covers current currently customer customers data date dates deadline deadlines deal dealing deals delivered depend depended dependent depends did directors do does doing done due during each either ever every exclude excluded exist existing exists face faced faces far fewest field file filed filer filers files filing filings find firm firms first for force founder founders from fund funded funders funding funds gave get gets getting give given go going got group groups had happening has have having heads held help her highest his hold holder holders holding holdings holds how i if impact in influence information intelligence into invest invested investing investment investor investors invests involve involved involving is issue issues it its join just keep kept kind know lab labs largest last latest law laws lead leading leads least led legislation let level like linked list listed lists look lost low lower lowest made main major majority make makes many may me meeting meetings meets member members mention mentions met money more most much my name named names need new newest next no now number of off on one ones ongoing only open oppose opposed opposes opposing or other others our out outcome over own owned owner owners ownership owns page part pass passed passes past pending people per percent percentage place places pledge pledged pledges please promise promised promises policies policy poll polls position power powers privately proposal proposals propose proposed protect protections provide provided provider providers provides proxy public publicly purchases put question questions rate received recent recently record recorded records regarding regulate regulated regulates regulating regulation regulations regulator relate related relates relies rely reliant report reported reporting reports requests resolution resolutions responsible result results revenue revenues right rights rule rules run runs sale sales say says season see sell sells set share shareholder shareholders shareowner shares should show shows site so some sponsor sponsored stake stakes stand state states status stewardship still stock stockholder stockholders stocks submit submitted submits succeed succeeded succeeds such supplied supplier suppliers supplies supply support supported supporting supports table take taken team tell than that the their them there these they thing things this those through tied ties to today together top total track tracked trackers under up upcoming us use used uses vote voted votes voting want was we were what what's whats when where whether which who who's whos whose will win wins with withdraw withdrawn within won work worked working works would year years you your`.split(/\s+/));

  // A word counts as found only from the start of a word in the record ("sued" must not match "issued").
  const has = (text, words) => words.every((w) => new RegExp(`(^|[^a-z0-9])${reEsc(w.length > 4 ? w.replace(/(ings?|ers?|ed|es|s)$/, "") : w)}`).test(low(text)));
  // Words that change what a question asks in ways this search can't follow, so it says so instead of ignoring them.
  const CANT = new Set(["not", "never", "without", "except", "why", "compare", "compared", "comparison", "versus", "vs", "difference", "trend", "trends", "cause", "caused", "because", "double", "twice", "half", "third", "quarter", "between", "reason", "reasons", "explain"]);

  // ---------- Reading a question ----------
  function parse(question, D) {
    const raw = ` ${String(question).replace(/[’‘]/g, "'").replace(/[“”"]/g, " ").replace(/[?!;:]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 300)} `;
    const Q = { raw: raw.trim(), q: low(raw), companies: [], orgs: [], people: [], subjects: [], places: [], years: [], words: [] };
    let rest = raw;
    for (const n of buildNames(D)) {
      const m = n.re.exec(rest);
      if (!m) continue;
      const at = m.index + m[1].length, said = rest.slice(at, at + n.alias.length);
      if (CAPS.has(n.alias) && said !== said.toUpperCase()) continue;
      if (PROPER.has(n.alias) && (!/^[A-Z]/.test(said) || !rest.slice(0, at).trim())) continue;
      rest = `${rest.slice(0, m.index)} ${m[1] || " "} ${rest.slice(m.index + m[0].length)}`;
      const box = { company: Q.companies, org: Q.orgs, person: Q.people }[n.ent.type];
      if (!box.some((e) => e.id === n.ent.id)) box.push(n.ent);
    }
    rest = low(rest);
    const take = (re) => { const m = re.exec(rest); if (m) rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`; return m; };
    // "above 30%", "at least 20 percent"
    const pct = take(/\b(over|above|more than|at least|under|below|less than)\s+(\d+(?:\.\d+)?)\s*(%|percent)/);
    if (pct) Q.pct = { over: !/under|below|less/.test(pct[1]), n: Number(pct[2]), said: pct[0].trim() };
    const span = take(/\b(since|after|before|until)\s+(20\d\d)\b/);
    if (span) { const y = Number(span[2]); Q.span = { since: (t) => t >= y, after: (t) => t > y, before: (t) => t < y, until: (t) => t <= y }[span[1]]; Q.spanSaid = `${span[1]} ${y}`; }
    for (let m = take(/\b(20\d\d)\b/); m; m = take(/\b(20\d\d)\b/)) Q.years.push(Number(m[1]));
    const rel = !Q.years.length && take(/\b(this|last) year\b/);
    if (rel) Q.years.push(Number(today().slice(0, 4)) - (/last/.test(rel[0]) ? 1 : 0));
    if (!Q.pct && take(/\b(more than|over|above) (a )?half\b/)) Q.pct = { over: true, n: 50, said: "over 50%" };
    if (take(/\b(did not|didn't|not|never) (pass|get a majority|win)\w*\b|\b(failed|rejected|voted down|defeated)\b/)) Q.failed = true;
    take(/\bdual.?class\b/);
    if (take(/\b(anti-?esg|against esg|critical of esg|critics? of esg|conservative)\b/)) Q.critical = true;
    // A withdrawn or excluded proposal carries its reason in the data, so "why" can be answered there.
    if (/withdr|exclu/.test(rest)) take(/\b(why|reasons?)\b/);
    if (take(/\brule 14a-8\b|\b14a-8\b/)) Q.words.push("14a-8");
    if (take(/\bai act\b/)) Q.aiAct = true;
    SUBJECTS.forEach((s) => { if (take(s.ask)) Q.subjects.push(s); });
    PLACES.forEach((p) => { if (p[0] === "the United States" ? / (in the|the|which|any|what) (us|u\.s\.|united states)\b|\b(u\.s\.|usa|united states|america|american)\b|\bus (ai )?(laws?|rules?|regulation)/.test(Q.q) && take(p[1]) : take(p[1])) Q.places.push(p); });
    if (Q.places.some((p) => p[0] === "US federal law")) Q.places = Q.places.filter((p) => p[0] !== "the United States");
    Q.words.push(...uniq(rest.replace(/'s\b/g, "").replace(/[^a-z0-9&.'-]+/g, " ").split(" ").map((w) => w.replace(/^[.'-]+|[.'-]+$/g, "")).filter((w) => w && !KNOWN.has(w))));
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
  const about = (Q) => [...Q.companies.map((c) => c.name), ...Q.orgs.map((o) => o.name), ...Q.subjects.map((s) => s.label), ...Q.places.map((p) => p[0]), ...Q.years, Q.critical && "filed from a critical stance on ESG", Q.spanSaid, Q.pct && Q.pct.said, ...Q.words.map((w) => `“${w}”`)].filter(Boolean);
  const read = (what, Q) => [what, ...about(Q)].join(" · ");
  const inYears = (Q, y) => (!Q.years.length || Q.years.includes(y)) && (!Q.span || Q.span(y));
  const propText = (p) => [p.title, p.subtopic, p.plain_summary, p.proponent, p.topic].join(" ");

  // The proposals a question is about: every company, filer, subject, year, share and leftover word narrows the list.
  function pickProposals(D, Q) {
    const F = filers(D), tick = Q.companies.map((c) => c.ticker || c.id);
    return D.proposals.proposals.filter((p) =>
      (!tick.length || tick.includes(p.company)) && inYears(Q, p.year)
      && Q.orgs.every((o) => (F.get(p.id) || []).some((f) => f.id === o.id))
      && Q.subjects.every((s) => s.rec.test([p.title, p.subtopic, p.plain_summary].join(" ")))
      && (!Q.critical || critical(D, p))
      && (!Q.pct || (p.support_pct != null && (Q.pct.over ? p.support_pct >= Q.pct.n : p.support_pct < Q.pct.n)))
      && has(propText(p), Q.words));
  }
  const scope = (Q) => [Q.orgs.length ? `from ${list(Q.orgs.map((o) => o.name))}` : "", Q.companies.length ? `at ${list(Q.companies.map((c) => c.name))}` : "", Q.subjects.length ? `on ${list(Q.subjects.map((s) => s.label))}` : "", Q.years.length ? `for ${list(Q.years)} meetings` : Q.spanSaid || "", Q.critical ? "with a filer critical of ESG" : "", Q.pct ? `with ${Q.pct.said} support` : ""].filter(Boolean).join(" ");
  const none = (Q, what, noun = "AI proposal") => result(read(what, Q), [`The site’s data does not answer this: it has no ${noun} on record${scope(Q) ? ` ${scope(Q)}` : ""}${Q.words.length ? ` that mentions ${list(Q.words.map((w) => `“${w}”`))}` : ""}.`, "That means none is recorded here, not that none exists. The site’s proposal records start with 2023 meetings."], [], "none");

  A.support = (D, Q) => {
    const asc = /\b(least|lowest|fewest)\b/.test(Q.q);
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
    const base = pickProposals(D, Q), rows = base.filter((p) => !st || p.status === st[0]).sort((a, b) => b.year - a.year || low(b.meeting_date).localeCompare(low(a.meeting_date)));
    const who = /\b(who|whose|filers?|which (investors?|groups?|organi[sz]ations?|funds?))\b/.test(Q.q) && !Q.orgs.length;
    const what = `${st ? `${window.statusLabel({ status: st[0] })} AI` : "AI"} proposals${who ? ", by filer" : ""}`;
    if (!rows.length) return none(Q, what, st ? `${st[0]} AI proposal` : undefined);
    const recs = rows.map((p) => proposalRec(D, p)), where = scope(Q);
    const by = {};
    rows.forEach((p) => { const s = window.statusLabel(p); by[s] = (by[s] || 0) + 1; });
    const split = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([s, n]) => `${n} ${low(s)}`);
    const head = `${plural(rows.length, `${st ? `${st[0]} ` : ""}AI proposal`)} ${rows.length === 1 ? "is" : "are"} on record${where ? ` ${where}` : ` across ${plural(uniq(rows.map((p) => p.company)).length, "company", "companies")}, for meetings since 2023`}${st || split.length < 2 ? "" : `: ${list(split)}`}.`;
    if (who) {
      const F = filers(D), n = new Map();
      rows.forEach((p) => (F.get(p.id) || []).forEach((f) => n.set(f.name, (n.get(f.name) || 0) + 1)));
      const top = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const other = rows.filter((p) => !(F.get(p.id) || []).length && !unnamed(p)).map((p) => p.proponent), gap = rows.filter(unnamed).length;
      return result(read(what, Q), [head,
        top.length ? `${plural(top.length, "filer")} ${top.length === 1 ? "is" : "are"} named, counting leads and co-filers: ${some(top.map(([f, c]) => `${f} (${c})`), 12)}.` : "",
        other.length ? `Also filed by: ${list(uniq(other))}.` : "",
        gap ? `${plural(gap, "proposal")} ${gap === 1 ? "has" : "have"} no verified filer.` : "",
        "Filings do not always name every co-filer, so the list may be incomplete."], recs);
    }
    return result(read(what, Q), [head, ...(rows.length <= 5 ? rows.map((p) => `“${p.title}” at ${nameOf(D, p.company)} in ${p.year}: ${p.support_pct != null ? `${pct(p)} support` : low(window.statusLabel(p))}${notApproved(p) ? ", reported by the company as not approved" : ""}.`) : []), Q.orgs.length ? "Counts proposals where the organization is named as lead filer or co-filer." : ""], recs);
  };
  // "Which investor has filed the most?" and "Which company has had the most proposals?"
  A.mostFiled = (D, Q) => {
    const rows = pickProposals(D, Q), co = /\b(company|companies|firms?)\b/.test(Q.q);
    if (!rows.length) return none(Q, "Most proposals");
    const F = filers(D), n = new Map();
    rows.forEach((p) => (co ? [nameOf(D, p.company)] : (F.get(p.id) || []).map((f) => f.name)).forEach((k) => n.set(k, (n.get(k) || 0) + 1)));
    const top = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (!top.length) return none(Q, "Most proposals");
    const lead = top.filter((x) => x[1] === top[0][1]).map((x) => x[0]);
    const hit = rows.filter((p) => (co ? lead.includes(nameOf(D, p.company)) : (F.get(p.id) || []).some((f) => lead.includes(f.name))));
    return result(read(co ? "Companies with the most AI proposals" : "Investors with the most AI proposals", Q), [`${list(lead)}${co ? (lead.length > 1 ? " have had" : " has had") : lead.length > 1 ? " have filed" : " has filed"} the most AI proposals on record: ${top[0][1]}${lead.length > 1 ? " each" : ""}.`, top.length > lead.length ? `Next: ${list(top.slice(lead.length, lead.length + 4).map(([k, c]) => `${k} (${c})`))}.` : "", co ? "Counted by this site from its records." : "Counted by this site from its records, as lead filer or co-filer."], hit.sort((a, b) => b.year - a.year).map((p) => proposalRec(D, p)));
  };
  const VOTE = { FOR: "For", AGAINST: "Against", SPLIT: "Split (its funds voted different ways)", ABSTAIN: "Abstain", NEEDS_CHECK: "Needs checking" };
  A.fundVotes = (D, Q) => {
    const fam = FAMILY.filter(([, re]) => re.test(Q.q)).map((f) => f[0]);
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
    const un = rows.filter((r) => !r.reviewed).length;
    return result(read(what, rq), [...lines, "Counted from the funds’ own filings (SEC Form N-PX). No vote is rated, and nothing here suggests how to vote.", un ? `${un} of these ${rows.length} ${un === 1 ? "was" : "were"} matched automatically and not yet reviewed.` : ""], rows.map((r) => {
      const p = P.get(r.proposal_id);
      return { type: "Fund vote", title: `${r.family}: ${VOTE[r.vote] || r.vote}`, facts: [`${nameOf(D, p.company)} ${p.year}: ${p.title}`, `Meeting of ${day(r.meeting_date)}`], tags: r.reviewed ? [] : [AUTO], sources: r.sources.slice(0, 3).map((url, i, a) => ({ label: a.length > 1 ? `Form N-PX ${i + 1}` : "Form N-PX", url })), open: { label: "Open in Proposals", how: "proposal", id: p.id, company: p.company } };
    }));
  };
  A.control = (D, Q) => {
    const VH = D.value_chain_dependence.vote_holders || {}, cos = Q.companies.length ? Q.companies : D.companies.filter((c) => VH[c.id]).map((c) => ({ id: c.id, ticker: c.ticker, name: c.name, c }));
    const recs = [], lines = [];
    cos.forEach((e) => {
      const h = VH[e.id], t = e.c.control;
      if (h) lines.push(`${e.name}: ${h.holder}, ${low(h.share[0]) + h.share.slice(1)} of the vote. ${end(h.how)}`);
      else if (t) lines.push(`${e.name}: ${end(t.text)}`);
      if (h || t) recs.push({ type: "Voting power", title: `${e.name}: who holds the votes`, facts: [t ? t.text : "", h ? `${h.holder}: ${h.share}. ${end(h.how)}` : ""].filter(Boolean), tags: h && !t && !h.source_url ? ["source pending"] : [], sources: [t && t.url, h && h.source_url].filter(Boolean).map((url) => ({ label: "Source", url })), open: companyOpen(e) });
    });
    if (!recs.length) return result(read("Who holds the votes", Q), [`The site’s data does not answer this: who controls the votes at ${list(cos.map((c) => c.name))} is not on record.`], cos.map((e) => ({ type: "Company", title: e.name, facts: [], tags: [], sources: [], open: companyOpen(e) })), "none");
    return result(read("Who holds the votes", Q), lines.slice(0, 12), recs);
  };
  A.deadline = (D, Q) => {
    const t = today(), cos = Q.companies.length ? Q.companies.map((e) => e.c) : D.companies.filter((c) => c.next_proposal_deadline >= t).sort((a, b) => a.next_proposal_deadline.localeCompare(b.next_proposal_deadline));
    const have = cos.filter((c) => c.next_proposal_deadline);
    const rec = (c) => ({ type: "Filing deadline", title: `${c.name}: ${day(c.next_proposal_deadline)}`, facts: [c.next_proposal_deadline < t ? "This date has passed" : "Next deadline to submit a shareholder proposal", c.deadline_quote || c.next_proposal_deadline_quote || ""].filter(Boolean), tags: [], sources: c.next_proposal_deadline_source ? [{ label: "Proxy statement", url: c.next_proposal_deadline_source }] : [], open: { label: "Open deadlines", how: "tab", id: "upcoming" } });
    if (!have.length) return result(read("Filing deadline", Q), [`The site’s data does not answer this: it has no proposal deadline on record${Q.companies.length ? ` for ${list(cos.map((c) => c.name))}` : ""}.`], [], "none");
    const lines = Q.companies.length ? have.map((c) => (c.next_proposal_deadline < t ? `${c.name}’s last recorded deadline to submit a shareholder proposal, ${day(c.next_proposal_deadline)}, has passed. The next one is not on record yet.` : `The next deadline to submit a shareholder proposal at ${c.name} is ${day(c.next_proposal_deadline)}.`))
      : [`${plural(have.length, "company has", "companies have")} a deadline still ahead. The next: ${list(have.slice(0, 4).map((c) => `${c.name} (${day(c.next_proposal_deadline)})`))}.`];
    return result(read("Filing deadlines", Q), [...lines, "Dates come from each company’s proxy statement. Check it before relying on one."], have.map(rec));
  };
  A.upcoming = (D, Q) => {
    const t = today(), ids = Q.companies.map((c) => c.ticker), mine = (k) => !ids.length || ids.includes(k);
    const M = D.upcoming.meetings.filter((m) => mine(m.ticker)), soon = M.filter((m) => m.sort.length === 10 && m.sort >= t), later = M.filter((m) => m.sort.length < 10 && m.sort >= t.slice(0, 4));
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
    let rows = own.filter((r) => !side || r.side === side);
    const what = "Reliance on one customer or supplier";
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
  A.ties = (D, Q) => {
    const stake = /\b(stakes?|invest\w*|owns?|owned|owners?|fund(s|ed|ers)?|back(s|ed|ers)?|parent)\b/.test(Q.q), ids = Q.companies.map((c) => c.id);
    const type = (t) => (stake ? t.type === "equity stake" || t.type === "parent company" : SUPPLY.has(t.type));
    const all = D.value_chain.all_ties.filter((t) => type(t) && t.from !== t.to), // a lab inside its own company is not a tie
      e = Q.companies[0];
    // "Who supplies Nvidia?" looks into the company; "Who does Nvidia supply?" looks out of it.
    const said = Q.q.replace(/'s\b/g, ""), verb = "(suppl|sell|invest|own|back|fund|hold|provide|power|make)";
    const out = new RegExp(`\\b(do|does|did|has|have|is) [^?]*?\\w[^?]*? ${verb}|^ ?\\S+( \\S+)? ${verb}`).test(said) && !/^ ?(who|which|what) (else )?(suppl|sell|invest|own|back|fund|hold|provide|make)/.test(said) && !/^ ?(who|which)( \w+)? (compan\w+|investors?|firms?|suppliers?) /.test(said) || /\bcustomers?\b|\bbuys? from\b/.test(said);
    const rows = ids.length > 1 ? all.filter((t) => ids.includes(t.from) && ids.includes(t.to)) : all.filter((t) => (out ? t.from : t.to) === ids[0]);
    // "Who owns Apple?" has no lab tie to show, but the investors whose holdings the site reads may list it.
    if (stake && !out && !rows.length && ids.length === 1 && D.holdings.holdings.some((h) => h.company === e.ticker)) return A.holdings(D, Q);
    const what = stake ? (out ? "Equity ties held" : "Who has an equity tie") : out ? "Who it supplies" : "Suppliers";
    if (!rows.length) return result(read(what, Q), [`The site’s data does not answer this: no ${stake ? "ownership" : "supply"} tie is on record ${ids.length > 1 ? `between ${list(Q.companies.map((c) => c.name))}` : `${out ? "from" : "to"} ${e.name}`}.`], [], "none");
    const other = uniq(rows.map((t) => nameOf(D, out ? t.to : t.from)));
    const lead = ids.length > 1 ? `${plural(rows.length, "tie")} on record between ${list(Q.companies.map((c) => c.name))}: ${list(uniq(rows.map((t) => `${nameOf(D, t.from)} ${TIE_SAY[t.type]} ${nameOf(D, t.to)}`)))}.`
      : stake ? (out ? `${e.name} has an equity tie to ${plural(other.length, "company", "companies")} on record: ${list(other)}.` : `${plural(other.length, "investor")} on record with an equity tie to ${e.name}: ${list(other)}.`)
        : out ? `${e.name} supplies ${plural(other.length, "company", "companies")} on record: ${list(other)}.` : `${plural(other.length, "company", "companies")} on record supplying ${e.name}: ${list(other)}.`;
    return result(read(what, Q), [lead, stake ? "An equity tie can be a stake held, or one announced and not yet closed. Read the record before relying on it." : "", "The site records ties that a public source states. There may be others."], rows.map((t) => tieRec(D, t)));
  };
  A.holdings = (D, Q) => {
    const H = D.holdings, inv = new Map(H.investors.map((i) => [i.id, i])), oid = Q.orgs.map((o) => o.id), tick = Q.companies.map((c) => c.ticker || c.id);
    const rows = H.holdings.filter((h) => (!oid.length || oid.includes(h.investor)) && (!tick.length || tick.includes(h.company))).sort((a, b) => b.value_usd - a.value_usd);
    const what = "Shares held";
    if (!rows.length) return result(read(what, Q), [`The site’s data does not answer this: it has no holding on record ${Q.orgs.length ? `for ${list(Q.orgs.map((o) => o.name))}` : ""}${Q.companies.length ? ` in ${list(Q.companies.map((c) => c.name))}` : ""}.`, `That does not mean none exists. The site reads the holdings of ${H.investors.length} investors, mostly from quarterly SEC filings (Form 13F).`], [], "none");
    const say = (h) => { const i = inv.get(h.investor); return `${i.name} reported ${money(h.value_usd)} in ${nameOf(D, h.company)}${h.ownership_pct != null ? `, about ${h.ownership_pct}% of the company’s shares` : ""}, as of ${day(i.report_period)}`; };
    const one = rows.length === 1;
    return result(read(what, Q), [one ? `${say(rows[0])}.` : Q.companies.length && !oid.length ? `${plural(rows.length, "holding")} on record in ${list(Q.companies.map((c) => c.name))}, among the ${H.investors.length} investors whose holdings this site reads. The largest: ${say(rows[0])}.` : `${plural(rows.length, "holding")} on record. The largest: ${say(rows[0])}.`, "From the investor’s own filing for that date; holdings may have changed since. Listing a holding is not advice."], rows.map((h) => ({ type: "Holding", title: `${inv.get(h.investor).name}: ${nameOf(D, h.company)}`, facts: [`${money(h.value_usd)}${h.ownership_pct != null ? `, about ${h.ownership_pct}% of the company’s shares` : ""}`, `As of ${day(inv.get(h.investor).report_period)}${inv.get(h.investor).not_current ? " (the investor’s latest filing on record is older than the current quarter)" : ""}`], tags: [], sources: h.source_url ? [{ label: "Filing", url: h.source_url }] : [], open: companyOpen({ ticker: h.company, id: h.company }) })));
  };
  const inLaw = (i, subs) => subs.every((s) => (i.areas || []).some((a) => (a.effect_ids || []).some((e) => s.effects.includes(e))) || s.rec.test([i.name, i.applies_to, ...(i.areas || []).map((a) => a.coverage_note)].join(" ")));
  const sharp = (i, subs) => subs.some((s) => s.rec.test([i.name, i.applies_to, ...(i.areas || []).map((a) => a.coverage_note)].join(" ")));
  A.laws = (D, Q) => {
    const ORDER = ["in_force", "adopted_not_yet_in_force", "proposed", "withdrawn"];
    const text = (i) => [i.name, i.issuer, i.applies_to, i.jurisdiction_detail, ...(i.areas || []).map((a) => a.coverage_note)].join(" ");
    const all = D.instruments.instruments.filter((i) => i.instrument_type !== "investor_action" && inLaw(i, Q.subjects) && Q.places.every((p) => p[2](i)) && has(text(i), Q.words) && (!Q.aiAct || /\bAI Act\b/.test(i.name)) && inYears(Q, Number(low(i.date).slice(0, 4))));
    const laws = all.filter((i) => i.instrument_type === "binding_law"), soft = all.filter((i) => i.instrument_type !== "binding_law");
    const sort = (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || sharp(b, Q.subjects) - sharp(a, Q.subjects) || low(b.date).localeCompare(low(a.date));
    const bits = [Q.subjects.length ? `covering ${list(Q.subjects.map((s) => s.label))}` : "", Q.places.length ? `${Q.places.map((p) => p[0]).join() === "US federal law" ? "in US federal law" : `in ${list(Q.places.map((p) => p[0]))}`}` : ""].filter(Boolean).join(" ");
    if (!all.length) return result(read("AI laws and rules", Q), [`The site’s data does not answer this: it has no law or rule on record ${bits || "that matches"}${Q.words.length ? ` matching ${list(Q.words.map((w) => `“${w}”`))}` : ""}.`, "The site tracks laws and rules that reach AI. One may exist that is not recorded here."], [], "none");
    const n = (s) => laws.filter((i) => i.status === s).length;
    const parts = [[n("in_force"), "in force"], [n("adopted_not_yet_in_force"), "adopted but not yet in force"], [n("proposed"), "proposed and not law"], [n("withdrawn"), "withdrawn or repealed"]].filter((x) => x[0]).map(([c, s]) => `${c} ${s}`);
    const force = laws.filter((i) => i.status === "in_force").sort(sort);
    return result(read("AI laws and rules", Q), [
      laws.length ? `${plural(laws.length, "binding law or rule", "binding laws and rules")} on record${bits ? ` ${bits}` : ""}: ${list(parts)}.` : `No binding law is on record${bits ? ` ${bits}` : ""}.`,
      force.length ? `In force: ${some(force.map((i) => i.name.replace(/\s*\((?=[^)]*\d).*$/, "")), 6)}.` : "",
      soft.length ? `${plural(soft.length, "guideline, standard or voluntary commitment", "guidelines, standards and voluntary commitments")} also matched; these are not binding and are listed after the laws.` : "",
      Q.subjects.length ? "Matched on the parts of each law this site has recorded. This is not legal advice." : "This is not legal advice."], [...laws.sort(sort), ...soft.sort(sort)].map((i) => lawRec(D, i, Q.subjects)));
  };
  A.commitments = (D, Q) => {
    const tick = Q.companies.map((c) => c.ticker), all = D.commitments.commitments.filter((c) => (!tick.length || tick.includes(c.company)) && has(JSON.stringify([c.promised, c.engaged_by, c.notes]), Q.words) && Q.subjects.every((s) => s.rec.test([c.promised, c.notes].join(" "))));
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
  A.guide = (D, Q) => result(read("How-to or definition", Q), ["The site’s data does not answer this: it holds records, not definitions or step-by-step guides.", "To work out an engagement or a filing, use Plan an engagement. For a filing date, ask “When is the filing deadline at” and the company’s name."],
    [{ type: "Page", title: "Plan an engagement", facts: ["Choose a company and a topic, and see what past proposals on it did."], tags: [], sources: [], open: { label: "Open Plan an engagement", how: "tab", id: "planner" } }], "none");
  A.polls = (D, Q) => {
    const words = Q.words.filter((w) => !/^(think|thinks|feel|opinions?|americans?|adults?|worried|worry|survey\w*)$/.test(w));
    const rows = D.public_opinion.polls.filter((p) => Q.subjects.every((s) => s.rec.test(`${p.question} ${p.result}`)) && has(JSON.stringify(p), words));
    if (!rows.length) return result(read("Public opinion", Q), ["The site’s data does not answer this: it has no poll on record that matches."], [], "none");
    return result(read("Public opinion", Q), [`${plural(rows.length, "poll")} on record. ${rows.length > 1 ? "For example, from " : ""}${rows[0].pollster}: ${end(rows[0].result)}`, "Each poll asked a different question of a different group, so the figures are not comparable."], rows.map((p) => ({ type: "Poll", title: p.result, facts: [p.question, `${p.pollster}, ${p.fielded}`, `${p.population}${p.n ? `, ${p.n} people` : ""}`], tags: [], sources: [{ label: "Poll", url: p.url }], open: { label: "Open Effects of AI", how: "tab", id: "topics" } })));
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
    const eff = new Set(Q.subjects.flatMap((s) => s.effects)), props = pickProposals(D, Q), laws = D.instruments.instruments.filter((i) => i.instrument_type === "binding_law" && i.status === "in_force" && inLaw(i, Q.subjects));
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

  // ---------- Declined questions ----------
  const DECLINE = [
    [/\b(should|shall|ought|recommend\w*|advise|advice|best way|better to|right way)\b.*\b(vote|voting|support|oppose|abstain|back|ballot)\b|\bhow (should|would you|do you think)\b.*\bvote/, "The site does not recommend how to vote. It informs, and it does not coordinate votes."],
    [/\b(should|shall|ought|recommend\w*|advise|advice|good|bad|safe|worth|smart)\b.*\b(buy|buying|sell|selling|divest\w*|invest|investment|investing|stocks?|shares|portfolio|hold)\b|\b(stock|share) price\b|\bprice target\b|\b(over|under)valued\b/, "The site gives no investment advice and holds no share-price forecasts."],
    [/\b(will|would|going to|likely|likelihood|chances?|odds|predict\w*|forecast\w*|expect(ed)? to|probability)\b.*\b(pass|win|succeed|fail|lose|approved?|support|majority|happen|get|adopted|vote)\b/, "This search does not forecast. It can only show what is on record."],
    [/\b(coordinat\w+|collu\w+|acting together|act together|working together|team up|conspir\w+)\b/, "The site informs and does not coordinate. A shared filing is recorded only where a source names the co-filers, and it does not mean investors agreed how to vote."],
  ];

  // Which kind of question it is, most specific first.
  function route(Q) {
    const q = Q.q, t = (re) => re.test(q), co = Q.companies.length, org = Q.orgs.length;
    const fam = FAMILY.some(([, re]) => re.test(q)), filed = t(/\b(fil(e|ed|es|er|ers|ing|ings)|proposals?|resolutions?|co-?fil\w+|submitted|sponsor\w*|withdr[ae]w\w*|exclu\w+)\b/);
    if (t(/\b(polls?|polling|survey\w*|public opinion|(americans?|public|people|voters) (think|feel|worr\w+|say))\b/)) return "polls";
    if (t(/\b(commitments?|committed|pledges?|pledged|promises?|promised)\b/)) return "commitments";
    if (t(/\b(deadlines?|last day|due dates?)\b/) || t(/\b(when|by when)\b.*\b(file|submit)\b/)) return "deadline";
    if (co && t(/\bwhen\b/) && t(/\b(meetings?|votes?|ballots?|meet)\b/) && !t(/\b(voted|filed)\b/)) return "upcoming";
    if (co && t(/\bmeeting\b/) && t(/\bdates?\b/)) return "upcoming";
    if (t(/\bwho (holds?|has|have|controls?)\b.*\bvotes\b/)) return "control";
    if (!co && !org && (t(/\bhow (do|can|could|to|would|does)\b.*\b(file|submit|vote|engage)\b/) || (t(/^ ?(what is|what's|what are|what does|define)\b.*\b(proposals?|proxy|shareholders?|resolutions?|co-?filers?|stewardship|mean)\b/) && !Q.subjects.length && !Q.years.length && t(/^ ?(what is|what's|define|what does)\b| are (shareholder )?(proposals|resolutions) ?$/)))) return "guide";
    if (co && t(/\b(privately held|private|public(ly)?( traded| listed)?|listed)\b/) && !filed) return "route";
    if (co && t(/\b(can|could|may|able|allowed)\b.*\b(file|submit|shareholders?|act|vote|investors?)\b/)) return "route";
    if ((t(/\b(who|control\w*|founders?|how much)\b/) && t(/\b(votes|voting power|voting control|vote share|voting rights)\b/) && !t(/\b(voted|most votes)\b/) && !filed) || (t(/\b(controls?|controlled|dual.class)\b/) && !filed)) return "control";
    if (co && t(/\b(revenues?|sales|rel(y|ies|iant)|depend\w*|purchases|biggest customers?|main customers?|largest customers?)\b/)) return "depends";
    if (Q.failed || t(/\b(passed|pass|passes|majority|won|win|approved|succeeded|succeed)\b/)) return "passed";
    if (t(/\b(upcoming|coming up|next|ahead|this month|this week|on the ballot)\b/) && t(/\b(votes?|voting|meetings?|ballots?|proposals?|up)\b/)) return "upcoming";
    if ((fam || t(/\b(funds?|fund famil\w+)\b/) || org) && t(/\b(votes?|voted|voting|supported|opposed|back(ed)?)\b/) && !t(/\b(filed?|filers?)\b/)) return "fundVotes";
    if (fam && t(/\b(did|does|do|has|have)\b.*\b(support(ed)?|oppose[ds]?|against)\b/) && !t(/\bsupport (did|does|do|has|have)\b/)) return "fundVotes";
    if (t(/\baverage|\bmean\b|\btypical/) && t(/\b(support|votes?)\b/)) return "average";
    if (t(/\b(who|which|what)\b.*\b(most|biggest|top)\b/) && filed && !t(/\b(support|votes?|supported|backing|popular|successful)\b/)) return "mostFiled";
    if (Q.pct || (t(/\b(most|highest|top|best|biggest|least|lowest|fewest|popular)\b/) && t(/\b(support\w*|votes?|voted|backing|backed|popular|proposals?)\b/))) return "support";
    if (Q.aiAct || (t(/\b(laws?|legislation|regulat\w+|rules?|acts?|bills?|polic(y|ies)|legal|illegal|statutes?)\b/) && !filed)) return "laws";
    if (filed || (t(/\b(results?|votes?|voted)\b/) && (co || Q.subjects.length) && !org)) return "proposals";
    if (co && !Q.words.length && (org || Q.years.length) && !t(/\b(own\w*|holds?|shares|stakes?|invest\w*|holdings|suppl\w+)\b/)) return "proposals";
    if (org && t(/\b(who|people|contacts?|team|works?|leads?|runs?|heads?|stewardship|staff)\b/) && !t(/\b(own|owns|holds?|shares|stake)\b/)) return "people";
    if ((org || (co && t(/\b(shares|shareholders|stockholders|holdings|investors?)\b/) && !t(/\bstakes?\b/))) && t(/\b(own\w*|hold\w*|shares|stakes?|invest\w*|shareholders|stockholders|holdings|much)\b/)) return "holdings";
    if (co && t(/\b(suppl\w+|buys? from|customers?|chips?|makes?|manufactur\w+|sells? to|compute|computing|stakes?|invest\w*|own\w*|fund(s|ed|ers|ing)?|back(s|ed|ers)?|parent|leases?|power)\b/)) return "ties";
    if ((co || org || Q.people.length) && !Q.words.length) return "profile";
    if (Q.subjects.length && !Q.words.length) return "subject";
    return "search";
  }
  // Kinds that use leftover words to narrow their own list. For any other kind, a leftover word means part of the
  // question was not understood, so nothing is claimed.
  const NARROWS = new Set(["support", "average", "passed", "proposals", "mostFiled", "fundVotes", "laws", "commitments", "people", "polls", "search"]);

  function find(question, D) {
    const Q = parse(question, D);
    if (!Q.raw) return null;
    // "When will Apple meet?" and "Will there be a vote?" ask about the calendar, not for a forecast.
    const dated = /^ ?when\b|\bwill there be\b/.test(Q.q);
    const no = DECLINE.find(([re], i) => re.test(Q.q) && !(i === 2 && dated));
    if (no) {
      const past = no !== DECLINE[1] && (Q.companies.length || Q.orgs.length || Q.subjects.length) ? pickProposals(D, { ...Q, words: [], years: [], span: null, pct: null }).sort((a, b) => b.year - a.year) : [];
      return { kind: "declined", read: "", lines: [no[1], past.length ? `Here is the past record: ${plural(past.length, "AI proposal")} ${scope({ ...Q, years: [], spanSaid: "" })}.` : ""].filter(Boolean), records: past.map((p) => proposalRec(D, p)) };
    }
    const cant = Q.words.filter((w) => CANT.has(w)), names = Q.companies.length || Q.orgs.length || Q.people.length;
    const instead = () => (names ? A.profile(D, { ...Q, words: [], years: [], span: null, pct: null }) : { lines: [], records: [] });
    const below = "Below is what the site does hold on the names you asked about.";
    if (cant.length) {
      const held = instead();
      return result(read("Not understood", Q), [`This search can’t follow the word ${list(cant.map((w) => `“${w}”`))}, so it has not answered. Ask for one fact at a time, such as “Which AI proposals got the most support?”`, held.records.length ? below : ""], held.records, "none");
    }
    const kind = route(Q);
    if (Q.words.length && !NARROWS.has(kind)) {
      // Fine if the answer itself holds the word ("How much of Tesla does Elon Musk control?").
      const full = A[kind](D, Q);
      if (full.kind === "answer" && has([...full.lines, ...full.records.flatMap((r) => [r.title, ...r.facts])].join(" "), Q.words)) return full;
      const r = A.search(D, Q);
      if (r.kind === "closest") return r;
      const held = instead();
      return { ...r, lines: [r.lines[0], held.records.length ? below : r.lines[1]], records: held.records };
    }
    const out = A[kind](D, Q);
    const held = kind === "search" && out.kind === "none" ? instead() : null;
    return held && held.records.length ? { ...out, lines: [out.lines[0], below], records: held.records } : out;
  }
  // Only companies with a profile page can open one; the rest open the value chain.
  function ask(question, D) {
    const r = find(question, D);
    (r ? r.records : []).forEach((x) => { if (x.open.how === "company" && !D.companies.some((c) => c.ticker === x.open.id || c.id === x.open.id)) x.open = { label: "Open in AI value chain", how: "tab", id: "value-chain" }; });
    return r;
  }
  window.ASK = { find: ask };
})();
