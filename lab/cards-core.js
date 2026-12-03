/* Shared helpers for the HLM interactive cards: DOM and SVG builders, linear scales, axes,
   tweening, segmented controls and sliders. Cards register themselves with HLMCards.register(). */
(function (g) {
  'use strict';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var C = { blue: '#0071e3', orange: '#c65731', green: '#248a3d', purple: '#8944ab', ink: '#1d1d1f', grey: '#86868b', line: '#d2d2d7', soft: '#f5f5f7', gold: '#b8860b' };
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    setAttrs(e, attrs);
    (kids || []).forEach(function (k) { if (k != null) e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return e;
  }
  function sv(tag, attrs, kids) {
    var e = document.createElementNS(SVGNS, tag);
    setAttrs(e, attrs);
    (kids || []).forEach(function (k) { if (k != null) e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return e;
  }
  function setAttrs(e, attrs) {
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null) return;
      if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'class') e.setAttribute('class', v);
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
  }
  function scale(d0, d1, r0, r1) {
    var f = function (v) { return r0 + (v - d0) * (r1 - r0) / (d1 - d0); };
    f.domain = [d0, d1]; f.range = [r0, r1];
    return f;
  }
  /* Frame with axes. Returns {svg, plot, x, y}. */
  function frame(opts) {
    var W = opts.width || 560, H = opts.height || 360, m = opts.margin || { l: 52, r: 16, t: 14, b: 46 };
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'hc-svg', role: 'img', 'aria-label': opts.label || '' });
    var x = scale(opts.xd[0], opts.xd[1], m.l, W - m.r), y = scale(opts.yd[0], opts.yd[1], H - m.b, m.t);
    var axes = sv('g', { class: 'hc-axes' });
    (opts.xt || []).forEach(function (t) {
      axes.appendChild(sv('line', { x1: x(t), x2: x(t), y1: m.t, y2: H - m.b, class: 'hc-grid' }));
      axes.appendChild(sv('text', { x: x(t), y: H - m.b + 18, 'text-anchor': 'middle', class: 'hc-tick', text: fmtTick(t) }));
    });
    (opts.yt || []).forEach(function (t) {
      axes.appendChild(sv('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: 'hc-grid' }));
      axes.appendChild(sv('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', class: 'hc-tick', text: fmtTick(t) }));
    });
    if (opts.xl) axes.appendChild(sv('text', { x: (m.l + W - m.r) / 2, y: H - 8, 'text-anchor': 'middle', class: 'hc-axlab', text: opts.xl }));
    if (opts.yl) axes.appendChild(sv('text', { x: 14, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', class: 'hc-axlab', transform: 'rotate(-90 14 ' + (m.t + H - m.b) / 2 + ')', text: opts.yl }));
    svg.appendChild(axes);
    var clipId = 'clip' + Math.random().toString(36).slice(2, 9);
    svg.appendChild(sv('defs', {}, [sv('clipPath', { id: clipId }, [sv('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b })])]));
    var plot = sv('g', { 'clip-path': 'url(#' + clipId + ')' });
    svg.appendChild(plot);
    return { svg: svg, plot: plot, x: x, y: y, W: W, H: H, m: m };
  }
  function fmtTick(t) { return Math.abs(t) < 1e-9 ? '0' : (Math.round(t * 100) / 100).toString().replace('-', '−'); }
  function fmt(v, k) {
    if (v == null || !isFinite(v)) return '—';
    var s = v.toFixed(k == null ? 2 : k);
    return s.replace('-', '−');
  }
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var reduced = g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* tween(ms, step(e)) where e runs 0..1 with easing; returns a cancel function. */
  function tween(ms, step, done) {
    if (reduced || ms <= 0) { step(1); if (done) done(); return function () {}; }
    var t0 = null, stop = false;
    function frameFn(ts) {
      if (stop) return;
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / ms);
      step(ease(p));
      if (p < 1) g.requestAnimationFrame(frameFn); else if (done) done();
    }
    g.requestAnimationFrame(frameFn);
    return function () { stop = true; };
  }
  function segmented(options, value, onChange, label) {
    var wrap = el('div', { class: 'hc-seg', role: 'group', 'aria-label': label || '' });
    var btns = options.map(function (o) {
      var b = el('button', { type: 'button', class: 'hc-seg-btn', 'data-v': o.value, text: o.label, title: o.title || '' });
      b.addEventListener('click', function () { set(o.value); onChange(o.value); });
      wrap.appendChild(b);
      return b;
    });
    function set(v) { btns.forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === String(v)); }); }
    set(value);
    wrap.set = set;
    return wrap;
  }
  function slider(label, min, max, step, value, fmtFn, onInput) {
    var out = el('span', { class: 'hc-slider-val' });
    var inp = el('input', { type: 'range', min: min, max: max, step: step, value: value, 'aria-label': label });
    var show = function () { out.textContent = fmtFn ? fmtFn(+inp.value) : inp.value; };
    inp.addEventListener('input', function () { show(); onInput(+inp.value); });
    show();
    var w = el('label', { class: 'hc-slider' }, [el('span', { class: 'hc-slider-lab', text: label }), inp, out]);
    w.input = inp;
    w.setValue = function (v) { inp.value = v; show(); };
    return w;
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms); }; }
  function typeset(node) {
    var MJ = g.MathJax;
    if (!MJ || !MJ.typesetPromise) {
      // MathJax not ready yet: retry shortly (cards render before MathJax finishes loading).
      setTimeout(function () { typeset(node); }, 300);
      return;
    }
    if (MJ.typesetClear) MJ.typesetClear([node]);
    MJ.typesetPromise([node]).catch(function () {});
  }
  var registry = {};
  function register(name, fn) { registry[name] = fn; }
  function mountAll(root) {
    (root || document).querySelectorAll('.hlm-card[data-card]:not([data-mounted])').forEach(function (node) {
      var fn = registry[node.getAttribute('data-card')];
      if (!fn) return;
      node.setAttribute('data-mounted', '1');
      node.classList.add('hc');
      try { fn(node); } catch (err) { node.appendChild(el('p', { class: 'hc-note', text: '互動卡片載入失敗：' + err.message })); }
    });
  }
  g.HLMCards = { C: C, el: el, sv: sv, scale: scale, frame: frame, fmt: fmt, tween: tween, segmented: segmented,
                 slider: slider, debounce: debounce, typeset: typeset, register: register, mountAll: mountAll };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mountAll(); });
  else setTimeout(function () { mountAll(); }, 0);
})(window);
