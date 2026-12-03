/* Example 3 card: High School and Beyond, 7185 students in 160 schools (Raudenbush & Bryk, 2002).
   One line per school; switching models animates every line from its old to its new position.
   Data: builder-models.js (27 lme4 fits with school-specific coefficients) and hsb-data.js (students, OLS, EB). */
(function (H) {
  'use strict';
  var PRESETS = [
    { v: 'ols', label: '各校 OLS', title: '每所學校各自跑一條 OLS 迴歸' },
    { v: 'none|none|0|none', label: 'One-way ANOVA', title: 'One-way ANOVA with random effects' },
    { v: 'none|meanses|0|none', label: 'Means-as-outcomes', title: 'Means-as-outcomes regression' },
    { v: 'group|none|1|none', label: 'Random-coefficient', title: 'Random-coefficient regression' },
    { v: 'group|both|1|both', label: 'Intercepts- and slopes-as-outcomes', title: 'Intercepts- and slopes-as-outcomes' }];
  var NAMES_ZH = {
    'One-way ANOVA with random effects': 'One-way ANOVA with random effects（只有隨機截距）',
    'Means-as-outcomes regression': 'Means-as-outcomes regression（以學校特徵預測學校平均）',
    'One-way ANCOVA with random effects': 'One-way ANCOVA with random effects（共變數斜率固定）',
    'Random-coefficient regression': 'Random-coefficient regression（截距與斜率都隨學校變動）',
    'Intercepts- and slopes-as-outcomes': 'Intercepts- and slopes-as-outcomes（完整模型）',
    'Nonrandomly varying slopes': 'Nonrandomly varying slopes（斜率只隨學校特徵變動）' };
  var TERM = {
    '(Intercept)': ['00', '截距'], meanses: ['01', 'MEANSES'], sector: ['02', 'SECTOR（Catholic = 1）'],
    X: ['10', 'SES 斜率'], 'meanses:X': ['11', 'MEANSES × SES'], 'sector:X': ['12', 'SECTOR × SES'] };
  function eqs(t) {
    var xc = t.x === 'group' ? '\\bar X_{\\cdot j}' : '\\bar X_{\\cdot\\cdot}';
    var l1 = t.x === 'none' ? 'Y_{ij} &= \\beta_{0j} + \\cG{r_{ij}}' : 'Y_{ij} &= \\beta_{0j} + \\beta_{1j}(X_{ij} - ' + xc + ') + \\cG{r_{ij}}';
    var w0 = (t.w0 !== 'none' ? ' + \\cB{\\gamma_{01}}\\,\\mathrm{MEANSES}_j' : '') + (t.w0 === 'both' ? ' + \\cB{\\gamma_{02}}\\,\\mathrm{SECTOR}_j' : '');
    var b0 = '\\beta_{0j} &= \\cB{\\gamma_{00}}' + w0 + ' + \\cO{u_{0j}}';
    var lines = [l1, b0];
    if (t.x !== 'none') {
      var w1 = t.w1 === 'both' ? ' + \\cB{\\gamma_{11}}\\,\\mathrm{MEANSES}_j + \\cB{\\gamma_{12}}\\,\\mathrm{SECTOR}_j' : '';
      lines.push('\\beta_{1j} &= \\cB{\\gamma_{10}}' + w1 + (+t.u1 === 1 ? ' + \\cO{u_{1j}}' : ''));
    }
    return '\\[\\begin{aligned}' + lines.join('\\\\') + '\\end{aligned}\\]';
  }
  function keyOf(t) { return [t.x, t.w0, t.u1, t.w1].join('|'); }
  function parse(k) { var a = k.split('|'); return { x: a[0], w0: a[1], u1: +a[2], w1: a[3] }; }

  H.register('hsb', function (root) {
    var M = window.HLM_MODELS, D = window.HSB;
    if (!M || !D) throw new Error('找不到 HS&B 資料檔');
    var S = M.schools, J = S.id.length, G = M.grand_mean_ses;
    var olsById = {};
    D.schools.forEach(function (s) { olsById[String(s.school)] = s; });
    var f = H.frame({ width: 600, height: 420, xd: [-3, 2.5], yd: [0, 25], xt: [-3, -2, -1, 0, 1, 2], yt: [0, 5, 10, 15, 20, 25],
                      xl: '學生 SES', yl: '數學成就（MATHACH）', label: '160 所學校的迴歸線' });
    var allG = H.sv('g', { class: 'hc-allpts' }), linesG = H.sv('g'), hitG = H.sv('g'), selG = H.sv('g');
    f.plot.appendChild(allG); f.plot.appendChild(linesG); f.plot.appendChild(selG); f.plot.appendChild(hitG);
    // Every student as a faint dot (SES on the raw scale = school-centred SES + school mean SES).
    var nAll = 0;
    for (var jj = 0; jj < S.id.length; jj++) {
      var pp = D.points[String(S.id[jj])];
      for (var ii = 0; ii < pp.x.length; ii++) {
        allG.appendChild(H.sv('circle', { cx: f.x(pp.x[ii] + S.xbar[jj]), cy: f.y(pp.y[ii]), r: 1.6, fill: '#86868b', opacity: 0.16 }));
        nAll++;
      }
    }
    var cur = new Array(J), lines = [], sel = 0, key = 'group|none|1|none';
    function ends(k, j) {
      var x0 = S.xmin[j], x1 = S.xmax[j], b0, b1, c;
      if (k === 'ols') { var o = olsById[String(S.id[j])]; b0 = o.b0; b1 = o.b1; c = S.xbar[j]; }
      else { var m = M.models[k]; b0 = m.b0[j]; b1 = m.b1[j]; c = m.center === 'group' ? S.xbar[j] : (m.center === 'grand' ? G : 0); }
      return [b0 + b1 * (x0 - c), b0 + b1 * (x1 - c)];
    }
    for (var j = 0; j < J; j++) {
      var col = S.sector[j] === 1 ? H.C.blue : H.C.orange;
      var ln = H.sv('line', { x1: f.x(S.xmin[j]), x2: f.x(S.xmax[j]), stroke: col, 'stroke-width': 1.3, opacity: 0.42, 'stroke-linecap': 'round' });
      var hit = H.sv('line', { x1: f.x(S.xmin[j]), x2: f.x(S.xmax[j]), stroke: 'transparent', 'stroke-width': 7, class: 'hc-hit', 'data-j': j });
      hit.addEventListener('click', function (ev) { select(+ev.currentTarget.getAttribute('data-j')); });
      linesG.appendChild(ln); hitG.appendChild(hit);
      lines.push({ ln: ln, hit: hit });
      cur[j] = ends(key, j);
    }
    function place(arr) {
      for (var j = 0; j < J; j++) {
        var y0 = f.y(arr[j][0]), y1 = f.y(arr[j][1]);
        lines[j].ln.setAttribute('y1', y0); lines[j].ln.setAttribute('y2', y1);
        lines[j].hit.setAttribute('y1', y0); lines[j].hit.setAttribute('y2', y1);
      }
      drawSel();
    }
    // Selected school: its students, its OLS line (dashed) and its line under the current model (thick).
    var pts = H.sv('g'), olsL = H.sv('line', { stroke: H.C.ink, 'stroke-width': 1.6, 'stroke-dasharray': '6 4', opacity: 0.8 }),
        selL = H.sv('line', { 'stroke-width': 4, 'stroke-linecap': 'round' });
    selG.appendChild(pts); selG.appendChild(olsL); selG.appendChild(selL);
    function drawSel() {
      var j = sel, e = cur[j];
      selL.setAttribute('x1', f.x(S.xmin[j])); selL.setAttribute('x2', f.x(S.xmax[j]));
      selL.setAttribute('y1', f.y(e[0])); selL.setAttribute('y2', f.y(e[1]));
      selL.setAttribute('stroke', S.sector[j] === 1 ? H.C.blue : H.C.orange);
      var o = ends('ols', j);
      olsL.setAttribute('x1', f.x(S.xmin[j])); olsL.setAttribute('x2', f.x(S.xmax[j]));
      olsL.setAttribute('y1', f.y(o[0])); olsL.setAttribute('y2', f.y(o[1]));
      olsL.style.display = key === 'ols' ? 'none' : '';
    }
    function drawPoints() {
      while (pts.firstChild) pts.removeChild(pts.firstChild);
      var p = D.points[String(S.id[sel])];
      var col = S.sector[sel] === 1 ? H.C.blue : H.C.orange;
      for (var i = 0; i < p.x.length; i++) pts.appendChild(H.sv('circle', { cx: f.x(p.x[i] + S.xbar[sel]), cy: f.y(p.y[i]), r: 4.4, fill: col, stroke: '#fff', 'stroke-width': 1.2, opacity: 0.95 }));
      legendSel.textContent = '● 學校 ' + S.id[sel] + ' 的 ' + p.x.length + ' 位學生';
      legendSel.style.color = col;
    }
    var cancel = function () {};
    function morph(k) {
      cancel();
      var from = cur.map(function (a) { return a.slice(); });
      var to = []; for (var j = 0; j < J; j++) to.push(ends(k, j));
      key = k;
      cancel = H.tween(1000, function (e) {
        for (var j = 0; j < J; j++) { cur[j][0] = from[j][0] + (to[j][0] - from[j][0]) * e; cur[j][1] = from[j][1] + (to[j][1] - from[j][1]) * e; }
        place(cur);
      });
      info(); panel();
    }
    // ---------- controls ----------
    var t = parse(key);
    var preset = H.segmented(PRESETS.map(function (p) { return { value: p.v, label: p.label, title: p.title }; }), key, function (v) {
      if (v !== 'ols') { t = parse(v); syncToggles(); }
      morph(v);
    }, '模型');
    function tog(label, name, opts) {
      var s = H.segmented(opts, t[name], function (v) {
        t[name] = name === 'u1' ? +v : v;
        if (t.x === 'none') { t.u1 = 0; t.w1 = 'none'; }
        syncToggles();
        var k = keyOf(t);
        preset.set(k);
        morph(k);
      }, label);
      return { name: name, seg: s, row: H.el('div', { class: 'hc-tog' }, [H.el('span', { class: 'hc-tog-lab', text: label }), s]) };
    }
    var toggles = [
      tog('Level-1 預測變數 X（SES）', 'x', [{ value: 'none', label: '無' }, { value: 'group', label: '組平均中心化' }, { value: 'grand', label: '總平均中心化' }]),
      tog('β₀ⱼ 的學校層級預測變數', 'w0', [{ value: 'none', label: '無' }, { value: 'meanses', label: 'MEANSES' }, { value: 'both', label: 'MEANSES + SECTOR' }]),
      tog('隨機斜率 u₁ⱼ', 'u1', [{ value: 0, label: '無' }, { value: 1, label: '有' }]),
      tog('β₁ⱼ 的學校層級預測變數', 'w1', [{ value: 'none', label: '無' }, { value: 'both', label: 'MEANSES + SECTOR' }])];
    function syncToggles() {
      toggles.forEach(function (o) {
        o.seg.set(t[o.name]);
        var off = t.x === 'none' && (o.name === 'u1' || o.name === 'w1');
        o.row.classList.toggle('off', off);
      });
    }
    var custom = H.el('details', { class: 'hc-custom' }, [H.el('summary', { text: '自訂模型（27 種組合）' })].concat(toggles.map(function (o) { return o.row; })));
    // ---------- school selector and info ----------
    var order = []; for (var j2 = 0; j2 < J; j2++) order.push(j2);
    order.sort(function (a, b) { return S.n[a] - S.n[b] || S.id[a] - S.id[b]; });
    var select = H.el('select', { class: 'hc-select', 'aria-label': '選擇學校' }, order.map(function (j) {
      return H.el('option', { value: j, text: '學校 ' + S.id[j] + '（n = ' + S.n[j] + '，' + (S.sector[j] === 1 ? 'Catholic' : 'Public') + '）' });
    }));
    select.addEventListener('change', function () { select2(+select.value); });
    var infoBox = H.el('div', { class: 'hc-chips' });
    var legendSel = H.el('span', { class: 'hc-legend-sel' });
    var legend = H.el('div', { class: 'hc-legend' }, [
      H.el('span', { html: '<span style="color:#c65731">━</span> Public　<span style="color:#0071e3">━</span> Catholic　<span>┅</span> 所選學校的 OLS　' }),
      legendSel, H.el('span', { html: '　<span style="color:#86868b">·</span> 全部 ' + nAll.toLocaleString('en-US') + ' 位學生' })]);
    var allBox = H.el('input', { type: 'checkbox', checked: 'checked', 'aria-label': '顯示全部學生' });
    allBox.addEventListener('change', function () { allG.style.display = allBox.checked ? '' : 'none'; });
    var allToggle = H.el('label', { class: 'hc-check' }, [allBox, ' 顯示全部 ' + nAll.toLocaleString('en-US') + ' 位學生']);
    function chip(label, value) { return H.el('div', { class: 'hc-chip' }, [H.el('div', { class: 'hc-chip-v', text: value }), H.el('div', { class: 'hc-chip-l', text: label })]); }
    function atMean(k, j) {
      if (k === 'ols') { var o = olsById[String(S.id[j])]; return [o.b0, o.b1]; }
      var m = M.models[k], c = m.center === 'group' ? S.xbar[j] : (m.center === 'grand' ? G : 0);
      return [m.b0[j] + m.b1[j] * (S.xbar[j] - c), m.b1[j]];
    }
    function info() {
      var j = sel, o = atMean('ols', j), m = atMean(key, j), lam = olsById[String(S.id[j])].lambda_m1;
      infoBox.innerHTML = '';
      infoBox.appendChild(chip('學生數 nⱼ', String(S.n[j])));
      infoBox.appendChild(chip('MEANSES', H.fmt(S.meanses[j], 2)));
      infoBox.appendChild(chip('OLS：平均、斜率', H.fmt(o[0], 1) + '、' + H.fmt(o[1], 2)));
      if (key !== 'ols') infoBox.appendChild(chip('本模型：平均、斜率', H.fmt(m[0], 1) + '、' + H.fmt(m[1], 2)));
      infoBox.appendChild(chip('One-way ANOVA 的 λⱼ', H.fmt(lam, 2)));
    }
    function select2(j) {
      sel = j; select.value = j;
      lines.forEach(function (l, k) { l.ln.setAttribute('opacity', k === j ? 0 : 0.42); });
      drawPoints(); drawSel(); info();
    }
    // ---------- model panel ----------
    var panelBox = H.el('div', { class: 'hc-panel' });
    function panel() {
      panelBox.innerHTML = '';
      if (key === 'ols') {
        panelBox.appendChild(H.el('div', { class: 'hc-model-name', text: '各校分別估計的 OLS（160 條迴歸）' }));
        panelBox.appendChild(H.el('p', { text: '每所學校只用自己的學生估計截距與斜率，學校之間沒有任何連結；學生少的學校，線的位置與斜率都很不穩定。' }));
        panelBox.appendChild(H.el('p', { class: 'hc-note', text: '切到 Random-coefficient：學生少、離群的學校會被拉向整體的平均線，這就是 shrinkage。' }));
        return;
      }
      var m = M.models[key], tt = parse(key);
      panelBox.appendChild(H.el('div', { class: 'hc-model-name', text: NAMES_ZH[m.name] || 'R&B 第 2 章沒有特別命名的組合' }));
      if (m.singular) panelBox.appendChild(H.el('p', { class: 'hc-warn', text: 'lme4 回報 singular fit：至少一個變異或相關的估計落在邊界上。' }));
      var eq = H.el('div', { class: 'hc-eq', html: eqs(tt) });
      panelBox.appendChild(eq);
      panelBox.appendChild(H.el('pre', { class: 'hc-code', text: m.lme4 }));
      // Same layout as the result tables in the slides (Raudenbush & Bryk): Estimate, s.e., t, with no t for
      // the intercept of each level-2 equation (γ00 always; γ10 when β1j has school-level predictors).
      var noT = function (term) { return term === '(Intercept)' || (term === 'X' && tt.w1 !== 'none'); };
      var rows = m.fixed.map(function (r) {
        var lab = TERM[r.term] || [r.term, r.term];
        return H.el('tr', {}, [H.el('td', { html: '<span class="hc-g">γ<sub>' + lab[0] + '</sub></span> ' + lab[1] }),
          H.el('td', { class: 'num', text: H.fmt(r.est) }), H.el('td', { class: 'num', text: H.fmt(r.se) }),
          H.el('td', { class: 'num', text: noT(r.term) ? '–' : H.fmt(r.est / r.se) })]);
      });
      panelBox.appendChild(H.el('table', { class: 'hc-table' }, [H.el('thead', {}, [H.el('tr', {}, ['Fixed effect', 'Estimate', 's.e.', 't'].map(function (h, i) { return H.el('th', { text: h, class: i ? 'num' : '' }); }))]), H.el('tbody', {}, rows)]));
      var v = m.varcomp, vr = [['<span class="hc-r">σ²</span> 學生層級', v.sigma2], ['<span class="hc-u">τ<sub>00</sub></span> 學校截距', v.tau00]];
      if (v.tau11 != null) vr.push(['<span class="hc-u">τ<sub>11</sub></span> 學校斜率', v.tau11]);
      if (v.tau01 != null) vr.push(['<span class="hc-u">τ<sub>01</sub></span> 截距與斜率的共變', v.tau01]);
      var base = M.models[tt.x + '|none|' + tt.u1 + '|none'];
      var pv = function (a, b) { return b == null || a == null ? '' : H.fmt((b - a) / b * 100, 0) + '%'; };
      var vrows = vr.map(function (r, i) {
        var red = '';
        if (base && base.key !== key) red = i === 1 ? pv(v.tau00, base.varcomp.tau00) : (i === 2 && v.tau11 != null ? pv(v.tau11, base.varcomp.tau11) : '');
        if (i === 0 && tt.x !== 'none') red = pv(v.sigma2, M.models['none|none|0|none'].varcomp.sigma2);
        return H.el('tr', {}, [H.el('td', { html: r[0] }), H.el('td', { class: 'num', text: H.fmt(r[1]) }), H.el('td', { class: 'num', text: red })]);
      });
      panelBox.appendChild(H.el('table', { class: 'hc-table' }, [H.el('thead', {}, [H.el('tr', {}, [H.el('th', { text: 'Variance component' }), H.el('th', { text: 'REML 估計', class: 'num' }), H.el('th', { text: '減少比例', class: 'num' })])]), H.el('tbody', {}, vrows)]));
      panelBox.appendChild(H.el('p', { class: 'hc-note', text: '減少比例：σ² 與 one-way ANOVA 比；τ 與 level-1 設定相同、但沒有學校層級預測變數的模型比。' + (tt.u1 === 0 && tt.x === 'none' ? '（條件）ICC = ' + H.fmt(v.tau00 / (v.tau00 + v.sigma2), 3) + '。' : '') }));
      H.typeset(eq);
    }
    root.appendChild(H.el('div', { class: 'hc-head' }, [H.el('div', { class: 'hc-title', text: root.getAttribute('data-title') || '例三：160 所學校，每一校一條 SES 與數學成就的迴歸線' })]));
    root.appendChild(H.el('div', { class: 'hc-controls' }, [preset]));
    root.appendChild(custom);
    root.appendChild(H.el('div', { class: 'hc-body hc-body-wide' }, [
      H.el('div', { class: 'hc-fig' }, [f.svg, legend,
        H.el('div', { class: 'hc-row' }, [select, allToggle]),
        H.el('p', { class: 'hc-note', text: '選單預設是學生最少的學校（' + S.n[order[0]] + ' 人），最容易看出 shrinkage；可以改選其他學校，或直接點圖上的線。' }), infoBox]),
      H.el('div', { class: 'hc-side' }, [panelBox])]));
    root.appendChild(H.el('p', { class: 'hc-note', text: '資料：High School and Beyond 1982（R 套件 nlme 的 MathAchieve 與 MathAchSchool）。所有模型以 lme4 的 REML 估計；學校的線＝fixed effects ＋ 該校的 BLUP。點選任一條線或用選單挑選學校。' }));
    var start = root.getAttribute('data-model');
    if (start && (start === 'ols' || M.models[start])) { key = start; if (start !== 'ols') t = parse(start); preset.set(start); for (var q = 0; q < J; q++) cur[q] = ends(key, q); }
    syncToggles();
    place(cur);
    select2(order[0]);
    panel();
  });
})(window.HLMCards);
