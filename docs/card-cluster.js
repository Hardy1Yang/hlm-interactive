/* Example 2 card: a treatment assigned to whole classes, analysed as if students were independent.
   Every run simulates 1000 data sets with no treatment effect and reports how often each analysis rejects at 0.05. */
(function (H) {
  'use strict';
  var ST = window.HLMStats;
  var REPS = 1000;
  H.register('cluster', function (root) {
    var p = { icc: 0.10, n: 20, J: 20 }, seed = 1209;
    var f = H.frame({ width: 560, height: 300, xd: [0.5, 40.5], yd: [-3.6, 3.6], xt: [], yt: [-3, -2, -1, 0, 1, 2, 3],
                      xl: '班級（左半：實驗組；右半：控制組）', yl: '結果變數', margin: { l: 44, r: 12, t: 12, b: 34 }, label: '一份模擬資料' });
    var dotsG = H.sv('g'), meansG = H.sv('g');
    f.plot.appendChild(dotsG); f.plot.appendChild(meansG);
    var dots = [], ticks = [], last = null;
    function drawData(ds) {
      var J = ds.J, n = ds.n, xs = H.scale(0.5, J + 0.5, f.m.l, f.W - f.m.r);
      while (dots.length < J * n) { var c = H.sv('circle', { r: 2.6 }); dotsG.appendChild(c); dots.push(c); }
      dots.forEach(function (c, k) { c.style.display = k < J * n ? '' : 'none'; });
      while (ticks.length < J) { var t = H.sv('line', { 'stroke-width': 3, 'stroke-linecap': 'round' }); meansG.appendChild(t); ticks.push(t); }
      ticks.forEach(function (t, j) { t.style.display = j < J ? '' : 'none'; });
      var prev = last;
      var from = dots.slice(0, J * n).map(function (c) { return +c.getAttribute('cy') || f.y(0); });
      var fromM = ticks.slice(0, J).map(function (t) { return +t.getAttribute('y1') || f.y(0); });
      for (var j = 0; j < J; j++) {
        var col = j < J / 2 ? H.C.blue : H.C.orange;
        for (var i = 0; i < n; i++) {
          var c = dots[j * n + i];
          c.setAttribute('cx', xs(j + 1) + (((i * 37) % 11) - 5) * Math.min(1.2, 18 / J));
          c.setAttribute('fill', col); c.setAttribute('opacity', 0.55);
        }
        var tk = ticks[j];
        tk.setAttribute('x1', xs(j + 1) - Math.min(9, 200 / J)); tk.setAttribute('x2', xs(j + 1) + Math.min(9, 200 / J));
        tk.setAttribute('stroke', H.C.ink);
      }
      H.tween(prev ? 700 : 0, function (e) {
        for (var k = 0; k < J * n; k++) dots[k].setAttribute('cy', from[k] + (f.y(ds.y[k]) - from[k]) * e);
        for (var j2 = 0; j2 < J; j2++) {
          var yy = fromM[j2] + (f.y(ds.m[j2]) - fromM[j2]) * e;
          ticks[j2].setAttribute('y1', yy); ticks[j2].setAttribute('y2', yy);
        }
      });
      last = ds;
    }
    function simulate() {
      var rng = ST.makeRng(seed++), J = p.J, n = p.n, rho = p.icc, sdU = Math.sqrt(rho), sdE = Math.sqrt(1 - rho);
      var rejN = 0, rejM = 0, keep = null;
      for (var r = 0; r < REPS; r++) {
        var s1 = 0, q1 = 0, s2 = 0, q2 = 0, ms1 = 0, mq1 = 0, ms2 = 0, mq2 = 0, ys = r === 0 ? [] : null, ms = r === 0 ? [] : null;
        for (var j = 0; j < J; j++) {
          var u = sdU * rng.norm(), sum = 0;
          for (var i = 0; i < n; i++) {
            var yv = u + sdE * rng.norm();
            sum += yv;
            if (j < J / 2) { s1 += yv; q1 += yv * yv; } else { s2 += yv; q2 += yv * yv; }
            if (ys) ys.push(yv);
          }
          var m = sum / n;
          if (ms) ms.push(m);
          if (j < J / 2) { ms1 += m; mq1 += m * m; } else { ms2 += m; mq2 += m * m; }
        }
        var half = J / 2;
        if (ST.pT2(ST.tTwoSample(s1, q1, half * n, s2, q2, half * n), J * n - 2) < 0.05) rejN++;
        if (ST.pT2(ST.tTwoSample(ms1, mq1, half, ms2, mq2, half), J - 2) < 0.05) rejM++;
        if (r === 0) keep = { J: J, n: n, y: ys, m: ms };
      }
      return { naive: rejN / REPS, multi: rejM / REPS, data: keep };
    }
    var bars = {};
    function barRow(key, label, col) {
      var fill = H.el('div', { class: 'hc-bar-fill', style: 'background:' + col });
      var val = H.el('span', { class: 'hc-bar-val' });
      var row = H.el('div', { class: 'hc-bar' }, [H.el('div', { class: 'hc-bar-lab', text: label }),
        H.el('div', { class: 'hc-bar-track' }, [fill, H.el('div', { class: 'hc-bar-ref', title: '名目水準 0.05' })]), val]);
      bars[key] = { fill: fill, val: val, now: 0 };
      return row;
    }
    var chips = H.el('div', { class: 'hc-chips' });
    function chip(label, value) { return H.el('div', { class: 'hc-chip' }, [H.el('div', { class: 'hc-chip-v', text: value }), H.el('div', { class: 'hc-chip-l', text: label })]); }
    function setBar(key, v) {
      var b = bars[key], from = b.now, se = Math.sqrt(v * (1 - v) / REPS);
      H.tween(600, function (e) { var w = from + (v - from) * e; b.fill.style.width = (Math.min(1, w / 0.6) * 100) + '%'; });
      b.now = v;
      b.val.textContent = H.fmt(v, 3) + '（±' + H.fmt(1.96 * se, 3) + '）';
    }
    function run() {
      var res = simulate(), de = 1 + (p.n - 1) * p.icc;
      drawData(res.data);
      setBar('naive', res.naive); setBar('multi', res.multi);
      chips.innerHTML = '';
      chips.appendChild(chip('design effect 1 + (n − 1)ρ', H.fmt(de, 2)));
      chips.appendChild(chip('有效樣本數 Jn / DE', H.fmt(p.J * p.n / de, 0) + ' / ' + p.J * p.n));
      chips.appendChild(chip('近似值 2Φ(−1.96/√DE)', H.fmt(2 * ST.normCdf(-1.96 / Math.sqrt(de)), 3)));
    }
    var later = H.debounce(run, 250);
    var sl = H.el('div', { class: 'hc-sliders' }, [
      H.slider('ICC ρ', 0, 0.4, 0.01, p.icc, function (v) { return v.toFixed(2); }, function (v) { p.icc = v; later(); }),
      H.slider('每班人數 n', 4, 40, 1, p.n, null, function (v) { p.n = v; later(); }),
      H.slider('班級數 J', 6, 40, 2, p.J, null, function (v) { p.J = v; later(); })]);
    var again = H.el('button', { type: 'button', class: 'hc-play', text: '↻ 再模擬一次' });
    again.addEventListener('click', run);
    root.appendChild(H.el('div', { class: 'hc-head' }, [H.el('div', { class: 'hc-title', text: root.getAttribute('data-title') || '例二：整班分派的實驗，用學生當分析單位會怎樣？' })]));
    root.appendChild(H.el('div', { class: 'hc-controls' }, [sl, again]));
    root.appendChild(H.el('div', { class: 'hc-body' }, [H.el('div', { class: 'hc-fig' }, [f.svg]),
      H.el('div', { class: 'hc-side' }, [
        H.el('div', { class: 'hc-subtitle', text: '1000 份「處理沒有效果」的資料中，拒絕 H₀ 的比例' }),
        barRow('naive', '把學生當獨立樣本的 t-test', H.C.orange),
        barRow('multi', '多層次分析（班級平均的 t-test）', H.C.blue),
        H.el('p', { class: 'hc-note', text: '灰色細線是名目水準 0.05；括號是模擬誤差的 95% 範圍。' }), chips])]));
    root.appendChild(H.el('p', { class: 'hc-note', text: '左圖是其中一份模擬資料：點是學生，黑色短線是班級平均。設計平衡時，對 J 個班級平均做 t-test 等同於 random-intercept 模型對班級層級處理效果的 F 檢定。' }));
    run();
  });
})(window.HLMCards);
