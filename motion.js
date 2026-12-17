// Motion foundation (docs/plans/2026-11-26-motion.md, stage 1).
// Lenis smooths native scrolling and stays synced with GSAP ScrollTrigger, so later stages can tie reveals to
// scroll. It never takes over scrolling: the page still scrolls natively, keyboard and find-in-page included.
// Under prefers-reduced-motion nothing here runs, and later stages fall back to simple fades.
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
  // GSAP's name for the same curve as --ease (expo.out is the closest built-in; custom curves need a plugin).
  const GSAP_EASE = "expo.out";
  window.MOTION = { reduced, ease: EASE, gsapEase: GSAP_EASE, dur: { micro: 0.2, reveal: 0.5, trans: 0.8 }, lenis: null };

  function start() {
    if (reduced || !window.Lenis || !window.gsap || !window.ScrollTrigger) return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    const lenis = new window.Lenis({
      duration: 1.0,
      easing: (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)), // expo out: the site's one curve
      smoothWheel: true,
      // The network graph no longer zooms on a plain wheel (pinch or Ctrl/⌘ + scroll does), so the page scrolls over it.
      // A box that scrolls on its own (a Key popover, a side panel, a long list) keeps the wheel: without this the
      // page scrolled behind it and the box could not be scrolled at all (design review, 2026-12-16: "can't scroll
      // to see all entries" in the value chain Key). Lenis asks this for each element under the pointer.
      prevent: (node) => {
        if (!node || node.nodeType !== 1 || node === document.documentElement || node === document.body) return false;
        if (node.hasAttribute("data-lenis-prevent")) return true;
        if (node.scrollHeight <= node.clientHeight + 1) return false;
        const oy = getComputedStyle(node).overflowY;
        return oy === "auto" || oy === "scroll";
      },
    });
    lenis.on("scroll", window.ScrollTrigger.update);
    window.gsap.ticker.add((time) => lenis.raf(time * 1000));
    window.gsap.ticker.lagSmoothing(0);
    window.MOTION.lenis = lenis;
    document.documentElement.classList.add("lenis-on");
    // A wheel scroll keeps easing for up to a second. Chrome closes a drop-down as soon as the page moves under it,
    // so a click on a select during that ease opened and shut the menu at once (user feedback, 2026-12-14).
    // Pressing any form control stops the ease where it is.
    window.addEventListener("pointerdown", (e) => {
      if (lenis.isScrolling && e.target.closest && e.target.closest("select, input, textarea, button, label")) {
        lenis.scrollTo(lenis.scroll, { immediate: true, force: true });
      }
    }, true);
  }
  // ---------- Stage 2: headlines reveal line by line from behind a mask ----------
  // Owner's brief: "Headlines reveal line by line from behind a mask on load." The site title reveals on
  // load; each page's heading reveals when its data has drawn and whenever its tab is opened. The heading is
  // split into its rendered lines, each line rises into view inside a clipped box, and once done the heading
  // goes back to plain text (so it re-wraps normally on resize). Transform and opacity only. Under reduced
  // motion: a plain fade.
  const D_REVEAL = 500, STAGGER = 90;
  function splitLines(el) {
    const text = el.textContent;
    const words = text.split(/(\s+)/);
    el.textContent = "";
    const spans = words.map((w) => { const s = document.createElement("span"); s.textContent = w; el.appendChild(s); return s; });
    const lines = [];
    let top = null;
    spans.forEach((s) => {
      if (!s.textContent.trim()) { if (lines.length) lines[lines.length - 1].push(s.textContent); return; }
      if (top === null || Math.abs(s.offsetTop - top) > 2) { lines.push([]); top = s.offsetTop; }
      lines[lines.length - 1].push(s.textContent);
    });
    el.textContent = "";
    return { text, inners: lines.map((ws) => {
      const outer = document.createElement("span"); outer.className = "rl";
      const inner = document.createElement("span"); inner.className = "rl-in"; inner.textContent = ws.join("");
      outer.appendChild(inner); el.appendChild(outer); return inner;
    }) };
  }
  function reveal(el) {
    if (!el || el.dataset.revealing || el.offsetParent === null) return;
    // A heading already split once is rejoined to plain text before splitting again (its width may differ now).
    if (el.classList.contains("rl-done")) { el.replaceChildren(el.textContent); el.classList.remove("rl-done"); }
    el.dataset.revealing = "1";
    const done = () => { delete el.dataset.revealing; };
    if (reduced || !el.animate) {
      if (el.animate) el.animate([{ opacity: 0.01 }, { opacity: 1 }], { duration: 200, easing: "linear" }).finished.then(done, done);
      else done();
      return;
    }
    // Only plain-text headings are split; one with links or tags inside fades up as a whole.
    if (el.children.length) {
      el.animate([{ opacity: 0.01, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: D_REVEAL, easing: EASE }).finished.then(done, done);
      return;
    }
    el.classList.remove("rl-done");
    const { text, inners } = splitLines(el);
    el.setAttribute("aria-label", text);
    const anims = inners.map((s, i) => s.animate(
      [{ transform: "translateY(105%)", opacity: 0.01 }, { transform: "translateY(0)", opacity: 1 }],
      { duration: D_REVEAL, delay: i * STAGGER, easing: EASE, fill: "backwards" },
    ));
    // Afterwards the line boxes simply turn inline, so the heading re-wraps normally. The text nodes stay as they
    // are: replacing them would count as a new "largest paint" and slow the page's measured load.
    const finish = () => { el.classList.add("rl-done"); el.removeAttribute("aria-label"); done(); };
    Promise.all(anims.map((a) => a.finished)).then(finish, finish);
  }
  // ---------- One way to move the page for the reader ----------
  // Every scroll the site starts (a glide to details, a jump to a heading or a row) goes through MOTION.glide, so
  // all of them use one scroller (Lenis when it runs, else the browser's own), one curve, and give way to the
  // reader: a wheel, touch, pointer press or scrolling key cancels a pending or running glide, and a delayed glide
  // is dropped if the reader has scrolled more than 40 px since it was asked for. Reduced motion: an instant jump,
  // with no delay.
  // el: the element to bring into view. opts: block "start" (default), "nearest" (no move when already in view)
  // or "center"; offset (px kept clear above it; default the sticky bar's scroll padding); delay (ms); duration (s);
  // fromY (the scroll position to compare against, when the request was made earlier than this call).
  const SCROLL_KEYS = new Set(["PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End", " ", "Spacebar", "Tab"]);
  const INPUTS = ["wheel", "touchstart", "pointerdown", "keydown"];
  let glide = null;
  function endGlide(cancel) {
    const g = glide;
    if (!g) return;
    glide = null;
    clearTimeout(g.timer);
    clearTimeout(g.endTimer);
    INPUTS.forEach((t) => window.removeEventListener(t, g.onInput, true));
    if (cancel && g.running) {
      const L = window.MOTION.lenis;
      if (L) L.scrollTo(L.scroll, { immediate: true, force: true });
      else window.scrollTo({ top: window.scrollY, behavior: "instant" });
    }
  }
  const barH = () => Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  function targetTop(el, block, offset) {
    const r = el.getBoundingClientRect(), y = window.scrollY, clear = offset != null ? -offset : barH();
    let top;
    if (block === "nearest") {
      if (r.top >= clear && r.bottom <= window.innerHeight) return null;
      top = r.top < clear || r.height > window.innerHeight - clear ? y + r.top - clear : y + r.bottom - window.innerHeight + 16;
    } else if (block === "center") top = y + r.top - Math.max(clear, (window.innerHeight - r.height) / 2);
    else top = y + r.top - clear;
    const max = document.documentElement.scrollHeight * (Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1) - window.innerHeight; // scrollHeight is in page pixels, scrollY in screen pixels
    return Math.max(0, Math.min(max, Math.round(top)));
  }
  function glideTo(el, opts = {}) {
    endGlide(true);
    if (!el) return;
    const g = { running: false, y0: opts.fromY ?? window.scrollY };
    g.onInput = (e) => { if (e.type !== "keydown" || SCROLL_KEYS.has(e.key)) endGlide(true); };
    glide = g;
    INPUTS.forEach((t) => window.addEventListener(t, g.onInput, { capture: true, passive: true }));
    const finish = () => { if (glide === g) endGlide(false); };
    const run = () => {
      if (glide !== g) return;
      if (Math.abs(window.scrollY - g.y0) > 40) { finish(); return; }
      const top = targetTop(el, opts.block || "start", opts.offset);
      if (top == null || Math.abs(top - window.scrollY) < 2) { finish(); return; }
      g.running = true;
      const L = window.MOTION.lenis;
      if (reduced) { window.scrollTo({ top, behavior: "instant" }); finish(); }
      else if (L) L.scrollTo(top, { duration: opts.duration || 1, onComplete: finish });
      else { window.scrollTo({ top, behavior: "smooth" }); g.endTimer = setTimeout(finish, (opts.duration || 1) * 1000 + 400); }
    };
    const delay = reduced ? 0 : opts.delay || 0;
    if (delay) g.timer = setTimeout(run, delay);
    else run();
  }
  window.MOTION.glide = glideTo;
  // True while a glide is waiting or moving (tests wait for the page to be still before the next click).
  window.MOTION.gliding = () => !!glide;
  window.MOTION.stopGlide = () => endGlide(true);

  const pageHeading = (panel) => panel && panel.querySelector("h2");
  // The site title stays still: it is the page's largest text, and browsers time the page's "largest paint" from
  // it, so animating it made measured load time swing from 1 to 15 seconds. Each page's own heading reveals instead.
  let ready = false;
  document.addEventListener("siteready", () => { ready = true; reveal(pageHeading(document.querySelector(".panel:not([hidden])"))); });
  document.addEventListener("tabshown", (e) => { if (ready) reveal(pageHeading(e.detail && e.detail.panel)); });
  window.MOTION.reveal = reveal;

  // The libraries load deferred, in order; start once the page has loaded.
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
})();
