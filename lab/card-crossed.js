/* Example 4 card: subjects crossed with items (Baayen, Davidson & Bates, 2008).
   Condition is a property of the items (half the items in A, half in B); every subject sees every item.
   Under H0 (no condition effect) the card estimates how often the by-subject F1, the by-item F2 and
   Clark's min F' reject at 0.05. */
(function (H) {
  'use strict';
  var ST = window.HLMStats, REPS = 500, SD_SUBJ = 40, SD_RES = 50;
  H.register('crossed', function (root) {
    var p = { S: 20, I: 20, sdItem: 30, sdSC: 10 }, seed = 2008;
    function simulate() {
      var rng = ST.makeRng(seed++), S = p.S, I = p.I, K = 2 * I;
      var rej = { f1: 0, f2: 0, minf: 0 }, keep = null;
      var w = new Float64Array(K), itemSum = new Float64Array(K), d = new Float64Array(S);
      for (var r = 0; r < REPS; r++) {
        for (var k = 0; k < K; k++) { w[k] = p.sdItem * rng.norm(); itemSum[k] = 0; }
        var grid = r === 0 ? [] : null;
        for (var s = 0; s < S; s++) {
          var a = SD_SUBJ * rng.norm(), ca = p.sdSC * rng.norm(), cb = p.sdSC * rng.norm(), sa = 0, sb = 0, row = grid ? [] : null;
          for (var k2 = 0; k2 < K; k2++) {
            var y = a + w[k2] + (k2 < I ? ca : cb) + SD_RES * rng.norm();
            itemSum[k2] += y;
            if (k2 < I) sa += y; else sb += y;
            if (row) row.push(y);
          }
          d[s] = sa / I - sb / I;
          if (grid) grid.push(row);
        }
        // F1: paired comparison of each subject's two condition means (df = S - 1).
        var md = 0, vd = 0;
        for (var s2 = 0; s2 < S; s2++) md += d[s2] / S;
        for (var s3 = 0; s3 < S; s3++) vd += (d[s3] - md) * (d[s3] - md) / (S - 1);
        var t1 = md / Math.sqrt(vd / S);
        // F2: two-sample comparison of item means across the two conditions (df = 2I - 2).
        var s1 = 0, q1 = 0, s2b = 0, q2 = 0;
        for (var k3 = 0; k3 < K; k3++) { var m = itemSum[k3] / S; if (k3 < I) { s1 += m; q1 += m * m; } else { s2b += m; q2 += m * m; } }
        var t2 = ST.tTwoSample(s1, q1, I, s2b, q2, I);
        var F1 = t1 * t1, F2 = t2 * t2, n1 = S - 1, n2 = K - 2;
        var minF = F1 * F2 / (F1 + F2), dfm = (F1 + F2) * (F1 + F2) / (F1 * F1 / n2 + F2 * F2 / n1);
        if (ST.pT2(t1, n1) < 0.05) rej.f1++;
        if (ST.pT2(t2, n2) < 0.05) rej.f2++;
        if (ST.pT2(Math.sqrt(minF), dfm) < 0.05) rej.minf++;
        if (grid) keep = grid;
      }
      return { f1: rej.f1 / REPS, f2: rej.f2 / REPS, minf: rej.minf / REPS, grid: keep };
    }
    // Heat map of one simulated data set: rows are subjects, columns are items.
    var hm = H.sv('svg', { viewBox: '0 0 560 300', class: 'hc-svg', role: 'img', 'aria-label': '受試者 × 題目的反應時間' });
    var cellsG = H.sv('g'); hm.appendChild(cellsG);
    var labA = H.sv('text', { class: 'hc-tick', 'text-anchor': 'middle' }), labB = H.sv('text', { class: 'hc-tick', 'text-anchor': 'middle' });
    hm.appendChild(labA); hm.appendChild(labB);
    function color(z) {
      var t = Math.max(-1, Math.min(1, z / 2.2));
      var c0 = [245, 245, 247], c1 = t > 0 ? [198, 87, 49] : [0, 113, 227], a = Math.abs(t);
      return 'rgb(' + c0.map(function (v, i) { return Math.round(v + (c1[i] - v) * a); }).join(',') + ')';
    }
    function drawGrid(g) {
      while (cellsG.firstChild) cellsG.removeChild(cellsG.firstChild);
      var S = g.length, K = g[0].length, x0 = 50, y0 = 16, w = (540 - x0) / K, h = (260 - y0) / S;
      // Subtract each subject's own mean so that item effects (vertical stripes) are visible.
      g = g.map(function (r) { var m = r.reduce(function (a, b) { return a + b; }, 0) / r.length; return r.map(function (v) { return v - m; }); });
      var all = []; g.forEach(function (r) { r.forEach(function (v) { all.push(v); }); });
      var mu = all.reduce(function (a, b) { return a + b; }, 0) / all.length;
      var sd = Math.sqrt(all.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / all.length) || 1;
      for (var s = 0; s < S; s++) for (var k = 0; k < K; k++) {
        cellsG.appendChild(H.sv('rect', { x: x0 + k * w, y: y0 + s * h, width: Math.max(0.5, w - 0.6), height: Math.max(0.5, h - 0.6), fill: color((g[s][k] - mu) / sd) }));
      }
      cellsG.appendChild(H.sv('line', { x1: x0 + (K / 2) * w, x2: x0 + (K / 2) * w, y1: y0 - 4, y2: 264, stroke: H.C.ink, 'stroke-width': 2 }));
      cellsG.appendChild(H.sv('text', { x: 18, y: (y0 + 260) / 2, class: 'hc-axlab', 'text-anchor': 'middle', transform: 'rotate(-90 18 ' + (y0 + 260) / 2 + ')', text: '受試者' }));
      labA.setAttribute('x', x0 + (K / 4) * w); labA.setAttribute('y', 284); labA.textContent = '條件 A 的題目';
      labB.setAttribute('x', x0 + (3 * K / 4) * w); labB.setAttribute('y', 284); labB.textContent = '條件 B 的題目';
      cellsG.style.opacity = 0;
      H.tween(500, function (e) { cellsG.style.opacity = e; });
    }
    var bars = {};
    function barRow(key, label, col) {
      var fill = H.el('div', { class: 'hc-bar-fill', style: 'background:' + col }), val = H.el('span', { class: 'hc-bar-val' });
      bars[key] = { fill: fill, val: val, now: 0 };
      return H.el('div', { class: 'hc-bar' }, [H.el('div', { class: 'hc-bar-lab', text: label }),
        H.el('div', { class: 'hc-bar-track' }, [fill, H.el('div', { class: 'hc-bar-ref' })]), val]);
    }
    function setBar(key, v) {
      var b = bars[key], from = b.now, se = Math.sqrt(v * (1 - v) / REPS);
      H.tween(600, function (e) { b.fill.style.width = (Math.min(1, (from + (v - from) * e) / 0.6) * 100) + '%'; });
      b.now = v; b.val.textContent = H.fmt(v, 3) + '（±' + H.fmt(1.96 * se, 3) + '）';
    }
    function run() {
      var res = simulate();
      drawGrid(res.grid);
      setBar('f1', res.f1); setBar('f2', res.f2); setBar('minf', res.minf);
    }
    var later = H.debounce(run, 250);
    var sl = H.el('div', { class: 'hc-sliders' }, [
      H.slider('受試者人數', 4, 40, 1, p.S, null, function (v) { p.S = v; later(); }),
      H.slider('每個條件的題數', 3, 30, 1, p.I, null, function (v) { p.I = v; later(); }),
      H.slider('題目 SD', 0, 60, 1, p.sdItem, function (v) { return v + ' ms'; }, function (v) { p.sdItem = v; later(); }),
      H.slider('受試者 × 條件 SD', 0, 40, 1, p.sdSC, function (v) { return v + ' ms'; }, function (v) { p.sdSC = v; later(); })]);
    var again = H.el('button', { type: 'button', class: 'hc-play', text: '↻ 再模擬一次' });
    again.addEventListener('click', run);
    root.appendChild(H.el('div', { class: 'hc-head' }, [H.el('div', { class: 'hc-title', text: root.getAttribute('data-title') || '例四：受試者與題目交叉，只把受試者當隨機會怎樣？' })]));
    root.appendChild(H.el('div', { class: 'hc-controls' }, [sl, again]));
    root.appendChild(H.el('div', { class: 'hc-body' }, [H.el('div', { class: 'hc-fig' }, [hm]),
      H.el('div', { class: 'hc-side' }, [
        H.el('div', { class: 'hc-subtitle', text: '條件沒有效果時，500 份資料中拒絕 H₀ 的比例' }),
        barRow('f1', 'By-subject 分析（F1）', H.C.orange),
        barRow('f2', 'By-item 分析（F2）', H.C.purple),
        barRow('minf', 'min F′（Clark, 1973）', H.C.blue),
        H.el('p', { class: 'hc-note', text: '灰色細線是名目水準 0.05。受試者截距 SD = 40 ms、誤差 SD = 50 ms 固定不變。' })])]));
    root.appendChild(H.el('p', { class: 'hc-note', text: '左圖是一份模擬資料：每一列是一位受試者，每一欄是一個題目，顏色是扣掉該受試者平均之後的反應時間（藍＝較快、橘＝較慢）。題目 SD 變大時，會出現整欄同色的直條，代表題目本身的快慢；by-subject 分析把兩組題目的直條差異當成條件差異。' }));
    run();
  });
})(window.HLMCards);
