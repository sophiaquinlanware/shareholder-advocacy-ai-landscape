// Header art: drag a point of the mesh and the mountains reshape around it (owner, 2026-11-28: "if you touch the points
// of connection you can pull them to build new shapes in the structure, which in turn makes new mountains").
// Each mesh point sits on vertices of the mountain outlines and on the ends of mesh lines; dragging it moves all of
// them together. Nothing is saved: the original range returns on the next visit. Double-click a point to put it back.
(() => {
  function init() {
    const svg = document.querySelector(".hdr-art");
    if (!svg) return;
    const paths = [...svg.querySelectorAll("path.ha-r")].map((el) => ({ el, pts: el.getAttribute("d").match(/[ML]-?[\d.]+,-?[\d.]+/g).map((t) => t.slice(1).split(",").map(Number)) }));
    const draw = (p) => p.el.setAttribute("d", `M${p.pts.map((q) => q.join(",")).join(" L")} Z`);
    const lines = [...svg.querySelectorAll(".ha-mesh line, .ha-trail line")];
    const same = (a, b) => Math.abs(a - b) < 0.05;
    svg.querySelectorAll(".ha-mesh circle").forEach((c) => {
      const x0 = +c.getAttribute("cx"), y0 = +c.getAttribute("cy");
      // Everything that sits on this point.
      const verts = [];
      paths.forEach((p) => p.pts.forEach((q, i) => { if (same(q[0], x0) && same(q[1], y0)) verts.push([p, i]); }));
      const ends = [];
      lines.forEach((l) => ["1", "2"].forEach((k) => { if (same(+l.getAttribute("x" + k), x0) && same(+l.getAttribute("y" + k), y0)) ends.push([l, k]); }));
      const move = (x, y) => {
        c.setAttribute("cx", x); c.setAttribute("cy", y);
        verts.forEach(([p, i]) => { p.pts[i] = [x, y]; });
        new Set(verts.map(([p]) => p)).forEach(draw);
        ends.forEach(([l, k]) => { l.setAttribute("x" + k, x); l.setAttribute("y" + k, y); });
      };
      c.classList.add("ha-drag");
      c.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        c.setPointerCapture(e.pointerId);
        c.classList.add("dragging");
        const m = c.parentNode.getScreenCTM();
        if (!m) return;
        const inv = m.inverse();
        const at = (ev) => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(inv); };
        const onMove = (ev) => { const p = at(ev); move(Math.round(p.x * 10) / 10, Math.round(Math.min(214, Math.max(8, p.y)) * 10) / 10); };
        const onUp = () => { c.classList.remove("dragging"); c.removeEventListener("pointermove", onMove); c.removeEventListener("pointerup", onUp); c.removeEventListener("pointercancel", onUp); };
        c.addEventListener("pointermove", onMove);
        c.addEventListener("pointerup", onUp);
        c.addEventListener("pointercancel", onUp);
      });
      c.addEventListener("dblclick", () => move(x0, y0));
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
