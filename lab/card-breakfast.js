/* Example 1 card: breakfast consumption and GPA (Woltman et al., 2012, Tables 2 and 3).
   Four steps: the data, disaggregation, aggregation and the within-classroom relation. */
(function (H) {
  'use strict';
  var S = [{ c: 1, x: 1, y: 5 }, { c: 1, x: 3, y: 7 }, { c: 2, x: 2, y: 4 }, { c: 2, x: 4, y: 6 }, { c: 3, x: 3, y: 3 },
           { c: 3, x: 5, y: 5 }, { c: 4, x: 4, y: 2 }, { c: 4, x: 6, y: 4 }, { c: 5, x: 5, y: 1 }, { c: 5, x: 7, y: 3 }];
  var COL = [null, H.C.blue, H.C.orange, H.C.green, H.C.purple, H.C.gold];
  function ols(pts) {
    var n = pts.length, mx = 0, my = 0, sxy = 0, sxx = 0;
    pts.forEach(function (p) { mx += p.x / n; my += p.y / n; });
    pts.forEach(function (p) { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) * (p.x - mx); });
    var b = sxy / sxx;
    return { a: my - b * mx, b: b };
  }
  var MEANS = [1, 2, 3, 4, 5].map(function (c) {
    var s = S.filter(function (p) { return p.c === c; });
    return { c: c, x: (s[0].x + s[1].x) / 2, y: (s[0].y + s[1].y) / 2 };
  });
  var DIS = ols(S), AGG = ols(MEANS);
  var STEPS = [
    { key: 'data', label: '資料', cap: '十位學生分屬五個班級，顏色代表班級。每位學生有一個早餐分數與一個 GPA。',
      t: { pts: 1, dis: 0, mean: 0, agg: 0, seg: 0 } },
    { key: 'dis', label: 'Disaggregation', cap: '忽略班級，把十位學生放進同一條迴歸：斜率 −0.33，看起來早餐吃得越多，GPA 越低。',
      t: { pts: 1, dis: 1, mean: 0, agg: 0, seg: 0 } },
    { key: 'agg', label: 'Aggregation', cap: '先算每班的平均，再用五個班級平均做迴歸：斜率 −1.00。這條線描述的是班級之間的關係。',
      t: { pts: 0.22, dis: 0, mean: 1, agg: 1, seg: 0 } },
    { key: 'within', label: '班內關係', cap: '回到每一個班級裡面看：早餐多 2 分的學生，GPA 也高 2 分，五個班的斜率都是 +1.00。',
      t: { pts: 1, dis: 0, mean: 0, agg: 0, seg: 1 } }
  ];
  H.register('breakfast', function (root) {
    var f = H.frame({ width: 560, height: 360, xd: [0.5, 7.5], yd: [0.5, 7.5], xt: [1, 2, 3, 4, 5, 6, 7], yt: [1, 2, 3, 4, 5, 6, 7],
                      xl: '早餐分數（breakfast consumption）', yl: 'GPA', label: '早餐與 GPA 的散布圖' });
    var x = f.x, y = f.y, sv = H.sv;
    var line = function (a, b, col, w, dash) {
      return sv('line', { x1: x(0.5), y1: y(a + b * 0.5), x2: x(0.5), y2: y(a + b * 0.5), stroke: col, 'stroke-width': w, 'stroke-dasharray': dash || null, 'stroke-linecap': 'round' });
    };
    var disL = line(DIS.a, DIS.b, H.C.grey, 3), aggL = line(AGG.a, AGG.b, H.C.orange, 3);
    var segs = MEANS.map(function (m) {
      var s = S.filter(function (p) { return p.c === m.c; });
      return { s: s, el: sv('line', { stroke: COL[m.c], 'stroke-width': 3.2, 'stroke-linecap': 'round', x1: x(s[0].x), y1: y(s[0].y), x2: x(s[0].x), y2: y(s[0].y) }) };
    });
    var dots = S.map(function (p) { return sv('circle', { cx: x(p.x), cy: y(p.y), r: 7, fill: COL[p.c], stroke: '#fff', 'stroke-width': 1.5 }); });
    var means = MEANS.map(function (m) {
      var s0 = S.filter(function (p) { return p.c === m.c; })[0];
      return { m: m, s0: s0, el: sv('rect', { width: 14, height: 14, rx: 3, fill: COL[m.c], stroke: '#fff', 'stroke-width': 1.5, opacity: 0, x: x(s0.x) - 7, y: y(s0.y) - 7 }) };
    });
    f.plot.appendChild(disL); f.plot.appendChild(aggL);
    segs.forEach(function (s) { f.plot.appendChild(s.el); });
    dots.forEach(function (d) { f.plot.appendChild(d); });
    means.forEach(function (m) { f.plot.appendChild(m.el); });
    var state = { pts: 1, dis: 0, mean: 0, agg: 0, seg: 0 }, cancel = function () {};
    function apply(s) {
      dots.forEach(function (d) { d.setAttribute('opacity', s.pts); });
      var x1 = 0.5 + 7 * s.dis; disL.setAttribute('x2', x(x1)); disL.setAttribute('y2', y(DIS.a + DIS.b * x1));
      var x2 = 0.5 + 7 * s.agg; aggL.setAttribute('x2', x(x2)); aggL.setAttribute('y2', y(AGG.a + AGG.b * x2));
      aggL.setAttribute('opacity', s.agg > 0 ? 1 : 0); disL.setAttribute('opacity', s.dis > 0 ? 1 : 0);
      means.forEach(function (o) {
        var px = o.s0.x + (o.m.x - o.s0.x) * s.mean, py = o.s0.y + (o.m.y - o.s0.y) * s.mean;
        o.el.setAttribute('x', x(px) - 7); o.el.setAttribute('y', y(py) - 7); o.el.setAttribute('opacity', s.mean);
      });
      segs.forEach(function (o) {
        var a = o.s[0], b = o.s[1];
        o.el.setAttribute('x2', x(a.x + (b.x - a.x) * s.seg)); o.el.setAttribute('y2', y(a.y + (b.y - a.y) * s.seg));
        o.el.setAttribute('opacity', s.seg > 0 ? 1 : 0);
      });
    }
    var cap = H.el('p', { class: 'hc-caption' });
    var rows = [
      ['Disaggregation', '學生（n = 10）', DIS.b],
      ['Aggregation', '班級平均（n = 5）', AGG.b],
      ['班內關係（level-1）', '每個班級內', 1]
    ].map(function (r, i) {
      return H.el('tr', { 'data-step': i + 1 }, [H.el('td', { text: r[0] }), H.el('td', { text: r[1] }), H.el('td', { class: 'num', text: (r[2] > 0 ? '+' : '') + H.fmt(r[2]) })]);
    });
    var table = H.el('table', { class: 'hc-table' }, [H.el('thead', {}, [H.el('tr', {}, [H.el('th', { text: '分析方法' }), H.el('th', { text: '分析單位' }), H.el('th', { text: '斜率' })])]), H.el('tbody', {}, rows)]);
    var cur = 0, timer = null;
    function go(i, animate) {
      cur = i; seg.set(i);
      cap.textContent = STEPS[i].cap;
      rows.forEach(function (r) { r.classList.toggle('sel', +r.getAttribute('data-step') === i); });
      cancel();
      var from = Object.assign({}, state), to = STEPS[i].t;
      cancel = H.tween(animate === false ? 0 : 900, function (e) {
        Object.keys(to).forEach(function (k) { state[k] = from[k] + (to[k] - from[k]) * e; });
        apply(state);
      });
    }
    var seg = H.segmented(STEPS.map(function (s, i) { return { value: i, label: s.label }; }), 0, function (v) { stop(); go(+v); }, '步驟');
    var play = H.el('button', { type: 'button', class: 'hc-play', text: '▶ 播放' });
    function stop() { if (timer) { clearInterval(timer); timer = null; play.textContent = '▶ 播放'; } }
    play.addEventListener('click', function () {
      if (timer) { stop(); return; }
      play.textContent = '❚❚ 暫停';
      go(0);
      timer = setInterval(function () { if (cur >= STEPS.length - 1) { stop(); return; } go(cur + 1); }, 2200);
    });
    root.appendChild(H.el('div', { class: 'hc-head' }, [H.el('div', { class: 'hc-title', text: root.getAttribute('data-title') || '例一：早餐吃得多，GPA 比較高還是比較低？' })]));
    root.appendChild(H.el('div', { class: 'hc-controls' }, [seg, play]));
    root.appendChild(H.el('div', { class: 'hc-body' }, [H.el('div', { class: 'hc-fig' }, [f.svg]), H.el('div', { class: 'hc-side' }, [cap, table])]));
    root.appendChild(H.el('p', { class: 'hc-note', text: '資料：Woltman et al. (2012) Table 2（改編自 Snijders & Bosker, 1999）。十位學生、五個班級。' }));
    go(0, false);
  });
})(window.HLMCards);
