// "Plan an engagement": evaluate the level of escalation, then draft a document and save it as a PDF.
// Owner (2026-11-27): "Have part of planning an engagement be 'Evaluate level of escalation' … save as a PDF the
// output they want, either if it's an email or it's a shareholder proposal in the format that you see shareholder
// proposals online … a proposal for a coalition, a proposal directly to a company, a letter."
// Plan: docs/plans/2026-11-27-planner-escalation-docs.md. Reads the plan through window.PLANNER (planner.js).
// Facts only: the escalation card shows what is on record and what is available; the reader chooses the step.
// The drafts are the reader's documents, built from the record with every fact cited.

(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmt = (iso) => (iso ? window.DATES.long(String(iso).slice(0, 10)) : "");
  const addDays = (iso, n) => { const d = new Date(String(iso).slice(0, 10) + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const days = (from, to) => Math.round((new Date(to + "T12:00:00") - new Date(from + "T12:00:00")) / 864e5);
  const pct = (x) => `${Math.round(x * 10) / 10}%`;
  const median = (v) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const ph = (t) => `<span class="pd-ph">[${esc(t)}]</span>`; // a placeholder the reader fills in

  // Sources for the escalation ladder and the proposal rules (docs/plans/2026-11-27-planner-escalation-docs.md).
  const SRC = {
    pri: { url: "https://www.unpri.org/download?ac=4156", label: "PRI, collaborative engagement handbook" },
    priSteward: { url: "https://www.unpri.org/download?ac=12686", label: "PRI, stewardship guide" },
    ppf: { url: "https://ppf.co.uk/-/media/PPF-Website/Files/Responsible-Investment/Reporting-transparently/PPF_Stewardship_Escalation_Policy.pdf", label: "Pension Protection Fund, stewardship escalation policy" },
    rule: { url: "https://www.law.cornell.edu/cfr/text/17/240.14a-8", label: "SEC Rule 14a-8 (17 CFR 240.14a-8)" },
    px14: { url: "https://www.law.cornell.edu/cfr/text/17/240.14a-6", label: "SEC Rule 14a-6(g), notices of exempt solicitation" },
  };

  // What each recurring ask asks for, in the standard form of a Rule 14a-8 report request. Modeled on the
  // proposals filed under each ask in this dataset (the closest one is named and linked in each draft).
  const ASK_TEXT = {
    "ask-dc-water": { title: "Report on Water Use and Water Risk at AI Data Centers", resolved: "issue a report, at reasonable cost and omitting proprietary information, assessing the water use of the Company's data centers, including those built for artificial intelligence, the water stress of the places they draw from, and the Company's plans to reduce related risks", items: ["water withdrawal and consumption by data center and region", "the share in areas of high water stress", "targets and community engagement on water"] },
    "ask-dc-siting-rights": { title: "Report on Human Rights Risks of Data Center Siting", resolved: "issue a report, at reasonable cost and omitting proprietary information, on how the Company assesses and addresses the human rights risks of siting data centers, including those for artificial intelligence, in countries and communities of significant human rights concern", items: ["the due diligence applied before a site is chosen", "how affected communities are consulted", "how risks found are mitigated or lead to not proceeding"] },
    "ask-ai-fossil-fuels": { title: "Report on Climate Risks of AI Tools Sold to Oil and Gas Producers", resolved: "issue a report, at reasonable cost and omitting proprietary information, on the climate risks of providing artificial intelligence and cloud tools that help expand oil and gas production, and how this aligns with the Company's climate commitments", items: ["revenue and contracts tied to upstream oil and gas", "estimated emissions enabled", "consistency with the Company's own climate targets"] },
    "ask-dc-climate-energy": { title: "Report on AI Data Center Energy Use, Emissions and Costs", resolved: "issue a report, at reasonable cost and omitting proprietary information, on how the growth of its artificial intelligence data centers affects its energy use, greenhouse gas emissions and climate targets, and on any costs passed to ratepayers or communities", items: ["projected energy demand from AI workloads", "the source of new power, including fossil generation", "progress against the Company's emissions targets"] },
    "ask-child-safety": { title: "Report on Child Safety Risks of AI Products", resolved: "issue a report, at reasonable cost and omitting proprietary information, assessing the risks its artificial intelligence products and features pose to children and young users, and the steps taken to prevent harm", items: ["age assurance and default settings for minors", "testing of AI features for harms to children", "how incidents are found, reported and fixed"] },
    "ask-targeted-ads-rights": { title: "Human Rights Impact Assessment of AI-Driven Targeted Advertising", resolved: "commission an independent human rights impact assessment of the Company's artificial intelligence–driven targeted advertising, and publish a summary at reasonable cost and omitting proprietary information", items: ["the human rights at risk, including privacy and non-discrimination", "how the assessment shapes product decisions", "how affected users and experts were consulted"] },
    "ask-customer-due-diligence": { title: "Report on Human Rights Due Diligence for Customers' Use of AI", resolved: "issue a report, at reasonable cost and omitting proprietary information, on the human rights due diligence the Company applies to customers' end uses of its artificial intelligence and cloud products, including surveillance, military and law enforcement uses", items: ["which uses and customers are screened, and how", "cases where sales were limited or refused", "how the board oversees these risks"] },
    "ask-ai-misinformation": { title: "Report on Risks of Misinformation and Disinformation from Generative AI", resolved: "issue a report, at reasonable cost and omitting proprietary information, assessing the risks to the Company's operations and to public welfare of misinformation and disinformation generated or spread by its artificial intelligence products, and the steps taken to address them", items: ["how risks are identified before and after release", "measures to detect and label AI-generated content", "how effectiveness is measured"] },
    "ask-ai-bias": { title: "Report on Bias and Discrimination Risks in AI Systems", resolved: "issue a report, at reasonable cost and omitting proprietary information, on how the Company identifies and addresses risks of bias and discrimination in the artificial intelligence systems it builds or uses", items: ["testing for disparate outcomes", "how findings change products", "external review of results"] },
    "ask-ai-training-data": { title: "Report on the Sourcing and Use of Data to Train AI", resolved: "issue a report, at reasonable cost and omitting proprietary information, on how the Company sources the data used to train its artificial intelligence models, including user data and third-party content, and how it addresses related privacy, consent and legal risks", items: ["categories and sources of training data", "consent and opt-out for user data", "legal and reputational risks from data sourcing"] },
    "ask-ai-workforce": { title: "Report on the Impact of AI on the Company's Workforce", resolved: "issue a report, at reasonable cost and omitting proprietary information, on how the Company's use of artificial intelligence affects its workforce, and how it engages workers in decisions about deploying it", items: ["roles affected and the scale of change", "retraining and redeployment", "how workers and their representatives are consulted"] },
    "ask-ai-oversight-reporting": { title: "Report on Board Oversight of Artificial Intelligence", resolved: "issue a report, at reasonable cost and omitting proprietary information, describing the Board's role in overseeing the Company's development and use of artificial intelligence, including how it oversees the related risks and the Company's AI principles", items: ["which committee oversees AI and how often it reviews it", "the directors' relevant expertise", "how the Company reports on AI risks and incidents"] },
  };
  const low = (t) => window.lowFirst(t); // "AI bias" keeps its capitals
  const askText = (ask, label, A = {}) => ASK_TEXT[ask] || (A.isNew ? { title: A.wording ? A.label : `Report on ${A.label}`, resolved: A.resolved, items: [] } : null) || { title: `Report on ${label}`, resolved: `issue a report, at reasonable cost and omitting proprietary information, on ${label.toLowerCase()}`, items: [] };

  // ---------- The record for this company and ask ----------
  function facts(ctx) {
    const { S, D, idx, coById, askOf, tick, deadlineOpen, today } = ctx;
    const c = coById(S.co), t = tick(c), ask = S.ask, A = askOf(ask), now = today();
    const crit = (p) => idx.critical.has(p.id);
    const byDate = (a, b) => String(b.meeting_date || b.year).localeCompare(String(a.meeting_date || a.year));
    const all = D.proposals.filter((p) => p.ask_id === ask);
    const here = all.filter((p) => p.company === t).sort(byDate);
    const votedAll = all.filter((p) => p.support_pct != null && !crit(p));
    const votedHere = here.filter((p) => p.support_pct != null && !crit(p));
    const best = votedAll.slice().sort((a, b) => b.support_pct - a.support_pct)[0] || null;
    const model = (here.find((p) => p.plain_summary) || all.filter((p) => p.plain_summary && !crit(p)).sort((a, b) => (b.support_pct ?? -1) - (a.support_pct ?? -1))[0]) || null;
    const upcoming = D.proposals.filter((p) => p.company === t && p.status === "upcoming" && p.meeting_date && !(window.voteHeld && window.voteHeld(p))).sort((a, b) => a.meeting_date.localeCompare(b.meeting_date));
    const meeting = upcoming[0] ? upcoming[0].meeting_date : null;
    const exempt = idx.acts.filter((a) => /exempt solicitation/.test(a.type) && a.prop.company === t && a.prop.ask_id === ask);
    const coNode = D.graph.nodes.find((n) => n.type === "company" && (n.ticker === t || n.id === "co-" + t));
    const direct = coNode ? D.graph.edges.filter((e) => e.type === "engaged directly" && e.target === coNode.id) : [];
    const cov = ((D.coverage && D.coverage.entries) || []).filter((r) => r.ask_id === ask && r.coverage !== "none");
    const ev = new Map(((D.causality && D.causality.events) || []).map((e) => [e.id, e]));
    const famFor = new Set();
    idx.votes.forEach((r) => { const p = all.find((x) => x.id === r.proposal_id); if (p && r.vote === "FOR") famFor.add(r.family); });
    // Resubmission (this site's reading of Rule 14a-8(i)(12)): votes on this ask here in the last five years.
    const thr = (window.RULES && window.RULES.RESUBMISSION_THRESHOLDS) || [5, 15, 25];
    const recent = votedHere.filter((p) => Number(p.year) >= Number(now.slice(0, 4)) - 5);
    const resub = recent.length ? { n: recent.length, last: recent[0], need: thr[Math.min(recent.length, 3) - 1] } : null;
    if (resub) resub.ok = resub.last.support_pct >= resub.need;
    const deadline = c.next_proposal_deadline || null;
    const open = deadline ? deadlineOpen(c) : false;
    const mineNode = S.mine ? idx.nodes.get(S.mine) : null;
    return { c, t, ask, A, now, all, here, votedAll, votedHere, best, model, upcoming, meeting, exempt, direct, cov, ev, famFor, resub, deadline, open,
      nameOf: (tk) => ((D.companies || []).find((x) => x.ticker === tk) || { name: tk }).name,
      daysLeft: deadline && open ? days(now, deadline) : null, med: median(votedAll.map((p) => p.support_pct)), us: c.shareholder_route === "US proxy rules apply",
      mates: ctx.matesFor ? ctx.matesFor(c) : { near: [], list: [] }, mine: mineNode ? mineNode.label : "", private: S.mine === window.PRIVATE_INVESTOR, people: idx.people, text: askText(ask, A.label || ask, A), subject: A.subject || low(A.label || ask) };
  }

  // ---------- Evaluate the level of escalation ----------
  // The rungs follow PRI's collaborative engagement handbook and the PPF escalation policy (private letter, board,
  // collaboration, public steps, a filed resolution, votes against directors).
  // The steps' names, also shown in Scenario modelling beside the plan it tests.
  const STEP = { ir: "Email or letter to investor relations", meet: "Meeting with management", board: "Letter to the board", coal: "Collaborative engagement (coalition or co-filers)", public: "Public step (exempt solicitation, AGM statement)", prop: "Shareholder proposal (Rule 14a-8)", vote: "Votes against directors" };
  window.ESCALATION_STEPS = STEP;
  function ladder(F) {
    const lastHere = F.votedHere[0];
    const R = [
      { id: "ir", label: STEP.ir, doc: "email",
        what: "Ask management for a conversation and set out the ask.",
        record: F.direct.length ? `Direct engagement reported at this company, on any topic: ${F.direct.map((e) => e.reported_by || e.source).join(", ")}.` : "Private contact is rarely public; none is on record here.", avail: true },
      { id: "meet", label: STEP.meet, doc: "plan",
        what: "Discuss the ask with investor relations, sustainability, legal or product leads; agree what would show progress.",
        record: F.direct.length ? `${F.direct.reduce((n, e) => n + ((e.steps && e.steps.length) || 0), 0)} reported engagement steps at this company, on any topic.` : "None on record here.", avail: true },
      { id: "board", label: STEP.board, doc: "board",
        what: "Write to the chair or lead independent director when management dialogue stalls.",
        record: F.c.director_voting && F.c.director_voting.text ? `Director elections: ${F.c.director_voting.text}` : "Director election rules not on file.", avail: true },
      { id: "coal", label: STEP.coal, doc: "coalition",
        what: "Bring in other investors to co-sign a letter or co-file a proposal.",
        record: F.mates.list.length ? `${F.mates.list.length} investors and groups have a public record on this ask, a related one or at this company.` : "No investor or group on record yet for this ask or a related one.", avail: true },
      { id: "public", label: STEP.public, doc: "plan",
        what: "Write to other shareholders before a vote (Notice of Exempt Solicitation) or speak at the annual meeting.",
        record: F.exempt.length ? `Exempt solicitations on this ask here: ${[...new Set(F.exempt.map((a) => `${a.prop.year}`))].join(", ")}.` : F.upcoming.length ? `An AI proposal is on the next ballot (meeting ${fmt(F.meeting)}).` : "No AI proposal on the next ballot on file.",
        avail: F.upcoming.length > 0 || F.exempt.length > 0 },
      { id: "prop", label: STEP.prop, doc: "proposal",
        what: "File a proposal for the next annual meeting; it can be withdrawn if the company agrees to act.",
        record: [lastHere ? `Filed here before: ${lastHere.year}, ${pct(lastHere.support_pct)} support.` : F.here.length ? `Filed here before: ${F.here[0].year} (${F.here[0].status}).` : "Not filed here in this dataset.",
          F.deadline ? `Next filing deadline ${fmt(F.deadline)}${F.open ? ` (${F.daysLeft} days left)` : " (passed)"}.` : F.us ? "Filing deadline not on file." : "Not under the US proxy rules.",
          F.resub ? `Resubmission (this site's reading): last vote ${pct(F.resub.last.support_pct)} against a ${F.resub.need}% threshold after ${F.resub.n} vote${F.resub.n === 1 ? "" : "s"}: ${F.resub.ok ? "a similar proposal can be filed again" : "a similar proposal may be excluded for three years"}.` : ""].filter(Boolean).join(" "),
        avail: F.us && F.open && (!F.resub || F.resub.ok) },
      { id: "vote", label: STEP.vote, doc: "plan",
        what: "An option some investors use: voting against the chair of the responsible committee and publishing why.",
        record: F.meeting ? `Next annual meeting on file: ${fmt(F.meeting)}.` : "Next meeting date not on file.", avail: true },
    ];
    // Furthest step on record at this company for this ask (public record only).
    const furthest = F.exempt.length ? "public" : F.here.length ? "prop" : F.direct.length ? "meet" : null;
    return { R, furthest };
  }

  // The people to approach, shown under the coalition step once it is chosen.
  function matesHtml(F) {
    const link = (url) => (url ? ` <a class="src" href="${esc(url)}" target="_blank" rel="noopener">[source]</a>` : "");
    const { list, near } = F.mates;
    if (!list.length) return "";
    const item = (o) => `<li class="pd-mate"><div><strong>${esc(o.name)}</strong> <span class="ticker">${esc(o.type)}${o.holds ? `; reported shareholder here${link(o.holds.url)}` : ""}${o.shared && o.shared.length ? `; also in ${o.shared.map(esc).join(", ")}` : ""}</span></div>
      <div class="pd-mate-why">${o.items.slice(0, 2).map((i) => `${esc(i.text)}${link(i.url)}`).join("<br>")}${o.items.length > 2 ? `<details><summary>${o.items.length - 2} more on record</summary>${o.items.slice(2).map((i) => `${esc(i.text)}${link(i.url)}`).join("<br>")}</details>` : ""}</div>
      ${o.people.length ? `<div class="pd-mate-who">Contact: ${o.people.map((p) => `${p.profile_url ? `<a href="${esc(p.profile_url)}" target="_blank" rel="noopener">${esc(p.name)}</a>` : esc(p.name)}${p.title ? `, ${esc(p.title)}` : ""}`).join("; ")}</div>` : ""}</li>`;
    const block = (title, note, l) => l.length ? `<h5>${title} <span class="ticker">${l.length}</span></h5><p class="ticker">${note}</p><ul class="pd-mates-list">${l.slice(0, 5).map(item).join("")}</ul>${l.length > 5 ? `<details><summary>Show ${l.length - 5} more</summary><ul class="pd-mates-list">${l.slice(5).map(item).join("")}</ul></details>` : ""}` : "";
    return `<div class="pd-mates"><h4>Who might be interested</h4>
      <p class="ticker">People who have already worked on this ask or at ${esc(F.c.name)} come first, then those who worked on a related ask${near.length ? ` (${near.map((n) => esc(n)).join("; ")})` : ""}. A record shows what they have done, not whether they would join. Filers critical of ESG are left out.</p>
      ${block("Investors", "To co-file a proposal, each needs to hold enough of the company's shares.", list.filter((o) => !o.group))}
      ${block("Coalitions and advocacy groups", "They can connect you with investors or support the campaign.", list.filter((o) => o.group))}
      <p class="ticker">Investors may discuss an ask, but each must decide for itself, and joint commitments by investor groups have drawn antitrust scrutiny in the US (<a href="https://www.insurancejournal.com/news/national/2024/06/11/778996.htm" target="_blank" rel="noopener">House Judiciary Committee report, June 2024</a>). Check with your own counsel before agreeing a joint position or voting plan.</p></div>`;
  }

  // ---------- Drafts ----------
  // What you ask for, who you are and who signs sit in the document as live fields: changing them above the document
  // updates every place they appear and leaves the rest of your edits alone.
  const FIELD = {
    plain: (f, F) => esc((f.request || F.text.resolved).trim().replace(/\.$/, "")),
    board: (f, F) => { const t = (f.request || F.text.resolved).trim().replace(/\.$/, ""); return esc(/^issue an? /.test(t) ? t.replace(/^issue (an?) /, "ensure the Company issues $1 ") : `ensure that the Company will ${t}`); },
    org: (f, F) => esc(f.org || F.mine || (F.private ? "[Your name]" : "[Your organization]")),
    who: (f) => (f.who ? esc(f.who) : ph("Your name, title")),
  };
  const live = (k, f, F) => `<span data-live="${k}">${FIELD[k](f, F)}</span>`;

  function draft(type, F, form) {
    const src = [];
    const cite = (url, label) => {
      if (!url) return "";
      let i = src.findIndex((s) => s.url === url);
      if (i < 0) { src.push({ url, label }); i = src.length - 1; }
      return `<sup class="pd-cite">[${i + 1}]</sup>`;
    };
    const org = live("org", form, F), who = live("who", form, F), request = live("plain", form, F);
    const co = esc(F.c.name), subj = esc(F.subject), T = F.text;
    const askPhrase = `that the Company ${request}`;
    const lastHere = F.votedHere[0];
    const evidence = [
      lastHere ? `At ${co}'s ${esc(lastHere.year)} annual meeting, a shareholder proposal on this subject ("${esc(lastHere.title)}") received ${pct(lastHere.support_pct)} of votes cast for and against${cite(lastHere.results_url || lastHere.proxy_url, `${F.c.name} ${lastHere.year} vote results`)}.` : "",
      F.votedAll.length ? `Across ${F.votedAll.length} votes on this subject in this site's records, at ${new Set(F.votedAll.map((p) => p.company)).size} companies since ${Math.min(...F.votedAll.map((p) => Number(p.year)))}, median support was ${pct(F.med)}${F.best ? `, and as high as ${pct(F.best.support_pct)} (${esc(F.nameOf(F.best.company))} ${esc(F.best.year)})${cite(F.best.results_url || F.best.proxy_url, `${F.nameOf(F.best.company)} ${F.best.year} vote results`)}` : ""}.` : "",
      F.famFor.size ? `${F.famFor.size} of the fund families in this site's records voted for at least one proposal on this subject (Form N-PX).` : "",
      F.cov.length ? `${F.cov.length} ${F.cov.length === 1 ? "law or rule" : "laws and rules"} on this site's policy map already address part of this subject${(() => { const e = F.cov.map((r) => F.ev.get(r.policy_id)).find(Boolean); return e ? `, for example ${esc(e.title)}${cite(e.source_url, e.title)}` : ""; })()}.` : "",
    ].filter(Boolean);
    // No precedent: the case rests on the evidence and rules this site has on the subject.
    if (F.A.isNew) {
      const ev = F.A.effects.flatMap((e) => (e.evidence || []).slice(0, F.A.effects.length > 1 ? 1 : 2)).slice(0, 2), rule = F.A.covers[0];
      ev.forEach((x) => evidence.push(`${esc(x.text.replace(/\.$/, ""))}${cite(x.url, x.source)}.`));
      if (rule) evidence.push(`${esc(rule.text.replace(/\.$/, ""))}${cite(rule.url, "Rule or commitment on this subject")}.`);
    }
    const modelLine = () => F.model ? `Modeled on ${esc(F.nameOf(F.model.company))} ${esc(F.model.year)}, "${esc(F.model.title)}"${cite(F.model.proxy_url || F.model.plain_summary_source, `${F.nameOf(F.model.company)} ${F.model.year} proxy statement`)}.` : "";
    const head = (title, meta) => `<header class="pd-head"><p class="pd-meta">${meta}</p><h4 class="pd-title">${title}</h4></header>`;
    const date = fmt(F.now);
    let title = "", body = "";

    if (type === "email") {
      title = `Request for a conversation on ${F.subject} at ${F.c.name}`;
      body = `${head(`Subject: ${esc(title)}`, `Email · ${esc(date)}`)}
        <p>Dear Investor Relations team,</p>
        <p>${org} is a shareholder of ${co} ${ph("number of shares, held since")}. We are writing about ${subj}, and we would like to understand how ${co} is approaching it.</p>
        <p>Specifically, we would ask ${askPhrase}.</p>
        ${evidence.length ? `<p>Why we are raising it now:</p><ul>${evidence.map((e) => `<li>${e}</li>`).join("")}</ul>` : ""}
        ${T.items.length ? `<p>In a first conversation we would welcome your view on ${T.items.map(esc).join("; ")}.</p>` : ""}
        <p>Could we arrange a call with the relevant members of your team in the next 30 days? ${ph("Suggested dates")}</p>
        <p>Kind regards,<br>${who}<br>${org}<br>${ph("Email, phone")}</p>`;
    } else if (type === "board") {
      title = `Letter to the Board of ${F.c.name}: ${F.A.label}`;
      body = `${head(`To the Chair of the Board and the Lead Independent Director, ${co}`, `Letter · ${esc(date)}`)}
        <p>Re: ${esc(T.title)}</p>
        <p>Dear Chair,</p>
        <p>${org} is a long-term shareholder of ${co} ${ph("number of shares, held since")}. We have raised ${subj} with management ${ph("dates and form of earlier contact")}, and we are writing to the Board because we believe this is a matter for its oversight.</p>
        <p>We ask that the Board ${live("board", form, F)}.</p>
        ${evidence.length ? `<p>${F.A.isNew ? "Why we are raising it:" : "Shareholders have shown sustained interest in this subject:"}</p><ul>${evidence.map((e) => `<li>${e}</li>`).join("")}</ul>` : ""}
        ${F.deadline && F.us ? `<p>Under Rule 14a-8, the deadline to submit a proposal on this subject for ${co}'s next annual meeting is ${esc(fmt(F.deadline))}${cite(F.c.next_proposal_deadline_source, `${F.c.name} proxy statement (filing deadline)`)}. We would prefer to make progress through dialogue and would welcome a meeting with the Board's ${ph("responsible committee")} before then.</p>` : `<p>We would welcome a meeting with the Board's ${ph("responsible committee")}.</p>`}
        <p>Yours sincerely,<br>${who}<br>${org}</p>`;
    } else if (type === "coalition") {
      title = `Invitation to collaborate: ${F.A.label} at ${F.c.name}`;
      const tl = [
        [F.now, "Invitation sent; replies requested within two weeks"],
        [addDays(F.now, 21), "Joint letter to investor relations, asking for a meeting"],
        [addDays(F.now, 56), "Letter to the board if there is no meaningful response"],
        F.deadline && F.open ? [F.deadline, `Rule 14a-8 filing deadline: lead filer and co-filers file together${cite(F.c.next_proposal_deadline_source, `${F.c.name} proxy statement (filing deadline)`)}`] : null,
        F.meeting ? [F.meeting, "Annual meeting"] : null,
      ].filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]));
      body = `${head(esc(title), `Proposal for a coalition · ${esc(date)}`)}
        <h5 class="pd-sec">The ask</h5><p>We propose that investors jointly ask ${co} to ${request}.</p>
        <h5 class="pd-sec">Why ${co}, and why now</h5>${evidence.length ? `<ul>${evidence.map((e) => `<li>${e}</li>`).join("")}</ul>` : `<p>${ph("Why this company")}</p>`}
        <h5 class="pd-sec">What we propose</h5><ul><li><strong>Lead:</strong> ${org} ${ph("lead contact")}.</li><li><strong>Co-signers of the letters:</strong> any shareholder of ${co}.</li><li><strong>Co-filers</strong> if a proposal is filed: shareholders meeting the Rule 14a-8 ownership requirements${cite(SRC.rule.url, SRC.rule.label)}.</li></ul>
        <h5 class="pd-sec">Timeline</h5><table class="pd-table"><tbody>${tl.map(([d, w]) => `<tr><td class="nowrap">${esc(fmt(d))}</td><td>${w}</td></tr>`).join("")}</tbody></table>
        ${F.mates.list.length ? `<h5 class="pd-sec">Investors and advocacy groups with a public record on this subject or a related one</h5><p class="pd-small">From this site's records; a record shows what an organization has done, not whether it will join.</p><ul>${F.mates.list.slice(0, 8).map((o) => `<li><strong>${esc(o.name)}</strong> (${esc(o.type)}): ${o.items.slice(0, 3).map((i) => `${esc(i.text)}${cite(i.url, `${o.name}: ${i.text}`)}`).join("; ")}${o.people.length ? `. Contact on file: ${o.people.map((p) => esc(p.name) + (p.title ? `, ${esc(p.title)}` : "")).join("; ")}` : ""}</li>`).join("")}</ul>` : ""}
        <p>Please reply by ${esc(fmt(addDays(F.now, 14)))} if you would like to take part.</p><p>${who}<br>${org}</p>`;
    } else if (type === "proposal") {
      title = T.title;
      const whereas = [
        F.model && F.model.plain_summary ? `WHEREAS: a ${esc(F.model.year)} shareholder proposal at ${esc(F.nameOf(F.model.company))} asked ${esc(F.model.plain_summary.replace(/^Asks?\s+/i, "").replace(/\.$/, ""))}${cite(F.model.plain_summary_source || F.model.proxy_url, `${F.nameOf(F.model.company)} ${F.model.year} proxy statement`)};` : F.A.isNew && evidence.length ? "" : `WHEREAS: ${ph("the risk or impact at issue, with a source")};`,
        ...evidence.slice(0, 2).map((e) => `WHEREAS: ${e.replace(/\.$/, ";")}`),
        `WHEREAS: shareholders lack the information needed to assess how ${co} manages these risks;`,
      ].filter(Boolean);
      const support = `${co} faces risks related to ${subj} that can affect its reputation, regulatory position and long-term value. Acting on this request would let shareholders judge how these risks are managed.${T.items.length ? ` At the Board's discretion, the report could cover ${T.items.map(esc).join("; ")}.` : ""} ${ph("Closing line, e.g. a request that shareholders vote FOR")}`;
      body = `${head(`${esc(title)}`, `Shareholder proposal for ${co}'s next annual meeting${F.deadline && F.open ? ` (filing deadline ${esc(fmt(F.deadline))})` : ""} · ${esc(date)}`)}
        <p class="pd-small">${modelLine()}</p>
        <div class="pd-proposal" data-words>
          ${whereas.map((w) => `<p>${w}</p>`).join("")}
          <p><strong>RESOLVED:</strong> Shareholders request that ${co} ${request}.</p>
          <p><strong>SUPPORTING STATEMENT:</strong> ${support}</p>
        </div>
        <p class="pd-small pd-count" aria-live="polite"></p>
        <h5 class="pd-sec">Filing checklist (Rule 14a-8)${cite(SRC.rule.url, SRC.rule.label)}</h5>
        <ul class="pd-small">
          <li>Proposal and supporting statement together: 500 words or fewer.</li>
          <li>Ownership: at least $2,000 of the company's voting shares held for three years, $15,000 for two years, or $25,000 for one year, continuously, through the meeting.</li>
          <li>Proof of ownership from the record holder (broker or bank letter) covering the full holding period.</li>
          <li>A written statement of when you can meet the company, 10 to 30 days after you submit.</li>
          <li>Deadline: ${F.deadline ? `${esc(fmt(F.deadline))}${F.open ? "" : " (passed for this cycle)"}${cite(F.c.next_proposal_deadline_source, `${F.c.name} proxy statement (filing deadline)`)}` : "not on file; check the company's last proxy statement"}.</li>
          ${F.resub ? `<li>Resubmission (this site's reading): the last vote here was ${pct(F.resub.last.support_pct)} against a ${F.resub.need}% threshold; ${F.resub.ok ? "a similar proposal can be filed again" : "a similar proposal may be excluded until three years have passed"}.</li>` : ""}
          <li>Signed and dated by the proponent: ${who}, ${org}.</li>
        </ul>`;
    } else {
      title = `Engagement plan: ${F.A.label} at ${F.c.name}`;
      const L = ladder(F);
      const chosen = L.R.find((r) => r.id === form.rung);
      const steps = [
        [F.now, "Email investor relations asking for a call (Draft: Email to the company)"],
        [addDays(F.now, 14), "Meeting with management; agree what would show progress"],
        [addDays(F.now, 42), "If no progress: letter to the board (Draft: Letter to the board)"],
        [addDays(F.now, 49), "Invite co-signers and co-filers (Draft: Proposal for a coalition)"],
        F.deadline && F.open ? [F.deadline, "Rule 14a-8 filing deadline, if filing (Draft: Shareholder proposal)"] : null,
        F.meeting ? [addDays(F.meeting, -21), "Notice of exempt solicitation to other shareholders, if a proposal is on the ballot"] : null,
        F.meeting ? [F.meeting, "Annual meeting: vote, and consider votes against the responsible directors"] : null,
      ].filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]));
      body = `${head(esc(title), `Engagement plan · ${org} · ${esc(date)}`)}
        <h5 class="pd-sec">Objective</h5><p>That ${co} ${request}.</p>
        <h5 class="pd-sec">Where things stand</h5>${evidence.length ? `<ul>${evidence.map((e) => `<li>${e}</li>`).join("")}</ul>` : "<p>No public record on this subject at this company in this site's data.</p>"}
        <p>${L.furthest ? `Furthest step on public record here: ${esc(L.R.find((r) => r.id === L.furthest).label.toLowerCase())}.` : "No escalation step is on public record here."} Private engagement is mostly not public.</p>
        ${chosen ? `<p><strong>Chosen starting step:</strong> ${esc(chosen.label)}.</p>` : ""}
        <h5 class="pd-sec">Escalation path and dates</h5><table class="pd-table"><tbody>${steps.map(([d, w]) => `<tr><td class="nowrap">${esc(fmt(d))}</td><td>${esc(w)}</td></tr>`).join("")}</tbody></table>
        <p class="pd-small">Steps follow common practice: private dialogue, then the board, collaboration, public steps and a filed proposal${cite(SRC.pri.url, SRC.pri.label)}${cite(SRC.ppf.url, SRC.ppf.label)}. The order and timing are yours to set.</p>
        <h5 class="pd-sec">Timing and rights at ${co}</h5><ul>
          <li>Next filing deadline: ${F.deadline ? `${esc(fmt(F.deadline))}${F.open ? ` (${F.daysLeft} days left)` : " (passed)"}${cite(F.c.next_proposal_deadline_source, `${F.c.name} proxy statement (filing deadline)`)}` : "not on file"}.</li>
          ${F.c.threshold && F.c.threshold.text ? `<li>Ownership threshold: ${esc(F.c.threshold.text)}${cite(F.c.threshold.url, `${F.c.name} threshold`)}</li>` : ""}
          ${F.c.director_voting && F.c.director_voting.text ? `<li>Director elections: ${esc(F.c.director_voting.text)}${cite(F.c.director_voting.url, `${F.c.name} director elections`)}</li>` : ""}
        </ul>
        ${F.mates.list.length ? `<h5 class="pd-sec">Possible partners (public record)</h5><ul>${F.mates.list.slice(0, 6).map((o) => `<li>${esc(o.name)}: ${o.items.slice(0, 2).map((i) => `${esc(i.text)}${cite(i.url, `${o.name}: ${i.text}`)}`).join("; ")}</li>`).join("")}</ul>` : ""}
        ${F.here.length ? `<h5 class="pd-sec">Past proposals on this subject at ${co}</h5><ul>${F.here.map((p) => `<li>${esc(p.year)}: ${esc(p.title)} · ${esc(p.status)}${p.support_pct != null ? `, ${pct(p.support_pct)}` : ""}${cite(p.results_url || p.proxy_url, `${F.c.name} ${p.year}`)}</li>`).join("")}</ul>` : ""}`;
    }
    // Number the notes in reading order: a cite built ahead of the text above it (the coalition timeline) would
    // otherwise read [1], [2], [4], [3].
    const order = [];
    body.replace(/<sup class="pd-cite">\[(\d+)\]<\/sup>/g, (m, n) => { if (!order.includes(+n)) order.push(+n); return m; });
    const to = new Map(order.map((n, i) => [n, i + 1]));
    body = body.replace(/<sup class="pd-cite">\[(\d+)\]<\/sup>/g, (m, n) => `<sup class="pd-cite">[${to.get(+n)}]</sup>`);
    const used = order.map((n) => src[n - 1]);
    const sources = used.length ? `<section class="pd-sources"><h5 class="pd-sec">Sources</h5><ol>${used.map((s) => `<li>${esc(s.label)}: <a href="${esc(s.url)}">${esc(s.url)}</a></li>`).join("")}</ol></section>` : "";
    const foot = `<p class="pd-foot">Draft prepared from public data on Shareholder advocacy towards responsible AI. Check every fact against its source before sending. Not legal or investment advice.</p>`;
    return { title, html: body + sources + foot };
  }

  // ---------- Page ----------
  const DOCS = [
    { id: "email", label: "Email to the company", note: "To investor relations, asking for a conversation." },
    { id: "board", label: "Letter to the board", note: "To the chair or lead independent director." },
    { id: "coalition", label: "Proposal for a coalition", note: "An invitation to co-sign or co-file, with a timeline." },
    { id: "proposal", label: "Shareholder proposal", note: "Rule 14a-8 form: Whereas, Resolved, Supporting statement." },
    { id: "plan", label: "Engagement plan", note: "Objective, record, escalation path with dates, partners, sources." },
  ];
  const Q = { type: "email", rung: "", key: "", org: "", who: "", request: "" };
  // The step, the edited draft and who signs are saved as you go (plans.js WORK).
  const me = (window.WORK && window.WORK.get().me) || {};
  Q.org = me.org || ""; Q.who = me.who || "";
  const keep1 = (patch) => { const g = window.PLANNER && window.PLANNER.get(); if (g && window.WORK) window.WORK.save(g.S, patch); };
  const keepMe = () => { if (window.WORK) window.WORK.set({ me: { org: Q.org, who: Q.who } }); };

  function render(force) {
    const ctx = window.PLANNER && window.PLANNER.get();
    const box = document.getElementById("pl-docs");
    if (!ctx || !box || !ctx.coById(ctx.S.co)) return;
    const F = facts(ctx);
    const key = [ctx.S.co, ctx.S.ask, ctx.S.mine].join("|");
    const L = ladder(F);
    const changed = key !== Q.key;
    Q.key = key;
    if (changed && !Q.org) Q.org = F.mine || "";
    const saved = changed && window.WORK ? window.WORK.of(ctx.S) : {};
    // A plan opens with no step chosen; its document, and what to do with it, appear once one is (owner, 2026-12-10).
    if (changed) { Q.rung = saved.rung || ""; Q.type = saved.type || "email"; Q.request = saved.request || ""; }
    const ladderHtml = `<section class="pl-card pl-wide" aria-labelledby="pd-h-esc"><h3 id="pd-h-esc">1. Choose your mode of engagement</h3>
      <p class="status-note">From private contact to the ballot. Choose one and its document appears below, filled in for you. ${L.furthest === "meet" ? `Investors report meeting ${esc(F.c.name)} directly, though not necessarily about this ask.` : L.furthest ? `Furthest step on public record for this ask at ${esc(F.c.name)}: <strong>${esc(low(L.R.find((r) => r.id === L.furthest).label))}</strong>.` : `No step on this ask is on public record at ${esc(F.c.name)}; private contact rarely is.`} <span class="ticker">Steps follow the <a href="${SRC.pri.url}" target="_blank" rel="noopener">PRI</a> and <a href="${SRC.ppf.url}" target="_blank" rel="noopener">PPF</a> guides.</span></p>
      <ol class="pd-ladder" role="radiogroup" aria-label="Escalation step">${L.R.map((r, i) => `<li class="pd-rung${r.id === L.furthest ? " on-record" : ""}${r.avail ? "" : " unavailable"}">
        <label><input type="radio" name="pd-rung" value="${r.id}"${Q.rung === r.id ? " checked" : ""}> <span class="pd-n">${i + 1}</span> <strong>${esc(r.label)}</strong>${r.id === L.furthest ? ` <span class="pill">on record here</span>` : ""}${r.avail ? "" : ` <span class="pill pending">not available now</span>`}</label>
        <p>${esc(r.what)}</p><div class="pd-more"><p class="ticker">${esc(r.record)}</p><p><button type="button" class="linklike" data-todoc>Go to your document</button></p>${r.id === "coal" ? matesHtml(F) : ""}</div></li>`).join("")}</ol></section>`;
    const docHtml = `<section class="pl-card pl-wide" id="pd-doc" aria-labelledby="pd-h-doc" hidden><h3 id="pd-h-doc" tabindex="-1">2. Edit your document</h3>
      <p class="pd-which" id="pd-which"></p>
      <label class="pd-req" for="pd-request">What you are asking ${esc(F.c.name)} to do</label>
      <textarea id="pd-request" rows="3" aria-describedby="pd-req-note">${esc(Q.request || F.text.resolved)}</textarea>
      <div class="net-controls pd-inputs">
        <label>Your organization <input type="text" id="pd-org" value="${esc(Q.org)}" placeholder="Organization name"></label>
        <label>Signed by <input type="text" id="pd-who" value="${esc(Q.who)}" placeholder="Name, title"></label>
      </div>
      <p class="ticker" id="pd-req-note">These fill the document wherever they appear. Then click into the document and change anything; [brackets] are yours to fill in. <button type="button" class="linklike" id="pd-reset">Start this document again</button></p>
      <article id="pd-sheet" class="pd-sheet" contenteditable="true" aria-label="Draft document, editable" spellcheck="true"></article>
    </section>`;
    // Keep the reader's edits while only the planner around it redraws.
    const sheetBefore = document.getElementById("pd-sheet");
    const keep = !force && !changed && sheetBefore && sheetBefore.dataset.edited === "1" ? sheetBefore.innerHTML : (!force && saved.sheet) || null;
    box.innerHTML = ladderHtml + docHtml;
    const sheet = document.getElementById("pd-sheet");
    // The step chosen on the ladder above picks the document; there is no second chooser (owner, 2026-12-09:
    // the ladder and a separate document list said the same thing twice).
    const which = () => {
      const rung = L.R.find((x) => x.id === Q.rung);
      const doc = DOCS.find((d) => d.id === Q.type) || DOCS[DOCS.length - 1];
      const el = document.getElementById("pd-which");
      el.innerHTML = `<strong>${esc(doc.label)}</strong> <span class="ticker">(${esc(doc.note)})</span>${Q.type !== "plan" ? ` <button type="button" class="linklike" id="pd-as-plan">Write a full engagement plan instead</button>` : (rung && rung.doc !== "plan" ? ` <button type="button" class="linklike" id="pd-as-step">Draft the ${esc((DOCS.find((d) => d.id === rung.doc) || {}).label.toLowerCase())} instead</button>` : "")}`;
      const a = document.getElementById("pd-as-plan"), b = document.getElementById("pd-as-step");
      if (a) a.addEventListener("click", () => { Q.type = "plan"; write(); keep1({ type: Q.type, sheet: "", title: "" }); });
      if (b) b.addEventListener("click", () => { Q.type = rung.doc; write(); keep1({ type: Q.type, sheet: "", title: "" }); });
    };
    const write = () => {
      which();
      const d = draft(Q.type, F, Q);
      sheet.innerHTML = d.html;
      sheet.dataset.title = d.title;
      sheet.dataset.edited = "0";
      count();
    };
    const count = () => {
      const p = sheet.querySelector(".pd-proposal");
      const out = sheet.querySelector(".pd-count");
      if (!p || !out) return;
      const n = (p.innerText.replace(/\[\d+\]/g, " ").match(/\S+/g) || []).length;
      out.textContent = `${n} words in the proposal and supporting statement (Rule 14a-8 limit: 500).${n > 500 ? " Over the limit: shorten before filing." : ""}`;
      out.classList.toggle("pd-over", n > 500);
    };
    const show = () => { document.getElementById("pd-doc").hidden = !Q.rung; const after = document.getElementById("pl-after"); if (after) after.hidden = !Q.rung; };
    show();
    if (!Q.rung) { /* nothing to write yet */ } else if (keep) { which(); sheet.innerHTML = keep; sheet.dataset.edited = "1"; sheet.dataset.title = saved.title || (sheetBefore && sheetBefore.dataset.title) || ""; count(); } else write();
    sheet.addEventListener("input", () => { sheet.dataset.edited = "1"; count(); keep1({ sheet: sheet.innerHTML, title: sheet.dataset.title, type: Q.type, rung: Q.rung }); });
    box.querySelectorAll('input[name="pd-rung"]').forEach((r) => r.addEventListener("change", () => {
      Q.rung = r.value;
      const rung = L.R.find((x) => x.id === r.value);
      Q.type = rung ? rung.doc : Q.type;
      show();
      write();
      keep1({ rung: Q.rung, type: Q.type, sheet: "", title: "" });
    }));
    // The three fields above the document fill it wherever they appear, leaving other edits alone.
    const fill = (...keys) => {
      keys.forEach((k) => sheet.querySelectorAll(`[data-live="${k}"]`).forEach((el) => { el.innerHTML = FIELD[k](Q, F); }));
      count();
      if (sheet.dataset.edited === "1") keep1({ sheet: sheet.innerHTML });
    };
    document.getElementById("pd-org").addEventListener("input", (e) => { Q.org = e.target.value; keepMe(); fill("org"); });
    document.getElementById("pd-who").addEventListener("input", (e) => { Q.who = e.target.value; keepMe(); fill("who"); });
    document.getElementById("pd-request").addEventListener("input", (e) => {
      const v = e.target.value.trim();
      Q.request = v && v !== F.text.resolved ? v : "";
      keep1({ request: Q.request });
      fill("plain", "board");
      document.dispatchEvent(new CustomEvent("planrequest")); // the post form says the same thing
    });
    document.getElementById("pd-reset").addEventListener("click", () => { write(); keep1({ sheet: "", title: "" }); });
    document.getElementById("pd-copy").onclick = async () => {
      const msg = document.getElementById("pd-msg");
      try { await navigator.clipboard.writeText(sheet.innerText); msg.textContent = "Text copied."; } catch (e) { msg.textContent = "Copy failed: select the draft and copy it."; }
    };
    document.getElementById("pd-pdf").onclick = () => {
      // Print only the draft; the browser's print dialog offers "Save as PDF". The page title becomes the file name.
      const old = document.title;
      document.title = sheet.dataset.title || "Engagement draft";
      document.documentElement.classList.add("print-doc");
      const done = () => { document.documentElement.classList.remove("print-doc"); document.title = old; window.removeEventListener("afterprint", done); };
      window.addEventListener("afterprint", done);
      window.print();
      setTimeout(done, 1500);
    };
  }

  // "Who might be interested" links elsewhere in the plan choose the coalition step and go to its list.
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-todoc]")) { const h = document.getElementById("pd-h-doc"); h.focus({ preventScroll: true }); window.MOTION.glide(h, { block: "start" }); return; }
    if (!e.target.closest("[data-mates]")) return;
    e.preventDefault();
    const r = document.querySelector('input[name="pd-rung"][value="coal"]');
    if (!r) return;
    if (!r.checked) r.click();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    r.closest("li").scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    r.focus({ preventScroll: true });
  });
  document.addEventListener("plannerdraw", () => render(false));
  window.PLANNER_DOCS = { render, facts, ladder, draft, askTitle: (ask, label) => askText(ask, label).title };
})();
