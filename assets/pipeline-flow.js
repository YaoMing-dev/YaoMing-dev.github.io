/* PipelineFlow: a project's request flow, drawn as SVG from declarative data.
   flow = { id, title:{en,vi},
            nodes:[{ id, kind: input|model|service|store|external|output, label, sub, col, row }],
            edges:[{ id, from, to, label }],
            steps:[{ nodes:[], edges:[], failed:[], text:{en,vi}, log:[{ tag, text, status, ms }] }] }
   Everything shown must come from the project's code. ms === null renders as "—".

   PipelineFlow.draw(flow, lang, vertical)  -> <svg>
   PipelineFlow.player(opts)                -> { setLang, destroy }   (drives diagram, steps, log)
   PipelineFlow.mount(el, flow, {lang})     -> self-contained block (used by the styleguide) */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var G = { cellW: 194, cellH: 108, nodeW: 148, nodeH: 58, pad: 18, top: 16 };
  var KIND = {
    en: { input: 'input', model: 'model', service: 'service', store: 'store', external: 'external', output: 'output' },
    vi: { input: 'đầu vào', model: 'mô hình', service: 'dịch vụ', store: 'lưu trữ', external: 'bên ngoài', output: 'đầu ra' }
  };
  var UI = {
    en: { play: 'Play', pause: 'Pause', prev: 'Previous step', next: 'Next step', step: 'Step', of: 'of', diagram: 'diagram' },
    vi: { play: 'Chạy', pause: 'Dừng', prev: 'Bước trước', next: 'Bước sau', step: 'Bước', of: '/', diagram: 'sơ đồ' }
  };
  var reduced = matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = matchMedia('(max-width: 720px)');

  function t(v, lang) { return v == null ? '' : (typeof v === 'string' ? v : (v[lang] || v.en || '')); }
  function s(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function h(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function stepMs() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-step')) || 2400;
  }

  /* ---------- drawing ---------- */
  function draw(flow, lang, vertical) {
    var cols = 1, rows = 1, box = {};
    flow.nodes.forEach(function (n) {
      // narrow screens swap the axes, unless the node carries its own narrow position [col, row]
      var c = vertical ? (n.narrow ? n.narrow[0] : n.row) : n.col, r = vertical ? (n.narrow ? n.narrow[1] : n.col) : n.row;
      cols = Math.max(cols, c + 1); rows = Math.max(rows, r + 1);
      var x = G.pad + c * G.cellW, y = G.pad + G.top + r * G.cellH;
      box[n.id] = { x: x, y: y, cx: x + G.nodeW / 2, cy: y + G.nodeH / 2 };
    });
    var W = G.pad * 2 + (cols - 1) * G.cellW + G.nodeW;
    var H = G.pad * 2 + G.top + (rows - 1) * G.cellH + G.nodeH;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-labelledby': flow.id + '-t', class: 'pf' });
    svg.style.maxWidth = Math.round(W * 1.05) + 'px';
    s('title', { id: flow.id + '-t' }, svg).textContent = t(flow.title, lang) + ', ' + UI[lang].diagram;

    var gE = s('g', {}, svg), gN = s('g', {}, svg);
    flow.edges.forEach(function (e) {
      var a = box[e.from], b = box[e.to];
      if (!a || !b) return;
      var dx = b.cx - a.cx, dy = b.cy - a.cy, d, end, dir;
      // an edge that has a twin going the other way is nudged off the shared line
      var twin = flow.edges.some(function (o) { return o.from === e.to && o.to === e.from; });
      if (dx !== 0 && (dy === 0 || dx > 0)) {                        // sideways, or forward-diagonal
        var off = twin ? (dx > 0 ? -6 : 6) : 0;
        var sx = dx > 0 ? a.x + G.nodeW : a.x, ex = dx > 0 ? b.x - 7 : b.x + G.nodeW + 7;
        var y1 = a.cy + off, y2 = b.cy + off, k = (ex - sx) / 2;
        d = 'M' + sx + ' ' + y1 + ' C' + (sx + k) + ' ' + y1 + ' ' + (ex - k) + ' ' + y2 + ' ' + ex + ' ' + y2;
        end = [ex, y2]; dir = dx > 0 ? 'r' : 'l';
      } else if (dx !== 0) {                                          // back-diagonal: leave by top/bottom, enter from the side
        var sy0 = dy > 0 ? a.y + G.nodeH : a.y, ex2 = b.x + G.nodeW + 7;
        d = 'M' + a.cx + ' ' + sy0 + ' C' + a.cx + ' ' + b.cy + ' ' + a.cx + ' ' + b.cy + ' ' + ex2 + ' ' + b.cy;
        end = [ex2, b.cy]; dir = 'l';
      } else {                                                       // same column
        var down = dy > 0, offx = twin ? (down ? -6 : 6) : 0;
        var sy = down ? a.y + G.nodeH : a.y, ey = down ? b.y - 7 : b.y + G.nodeH + 7;
        var m = (ey - sy) / 2, x1 = a.cx + offx;
        d = 'M' + x1 + ' ' + sy + ' C' + x1 + ' ' + (sy + m) + ' ' + x1 + ' ' + (ey - m) + ' ' + x1 + ' ' + ey;
        end = [x1, ey]; dir = down ? 'd' : 'u';
      }
      var g = s('g', { class: 'pf-edge', 'data-id': e.id }, gE);
      s('path', { d: d, id: flow.id + '-' + e.id }, g);
      var x = end[0], y = end[1];
      var head = { r: [x, y - 4, x + 7, y, x, y + 4], l: [x, y - 4, x - 7, y, x, y + 4],
                   d: [x - 4, y, x, y + 7, x + 4, y], u: [x - 4, y, x, y - 7, x + 4, y] }[dir];
      s('polygon', { class: 'pf-head', points: head.join(' ') }, g);
      if (e.label) {
        var horiz = (dir === 'r' || dir === 'l') && a.cy === b.cy;
        var mx = (a.cx + b.cx) / 2, my = horiz ? end[1] : (a.cy + b.cy) / 2;
        if (dir === 'l' && !horiz) { mx = a.cx; my = b.cy - 8; }
        s('text', { class: 'pf-elabel', x: horiz ? mx : mx + 8, y: horiz ? my + 15 : my - 4, 'text-anchor': horiz ? 'middle' : 'start' }, g).textContent = e.label;
      }
    });

    flow.nodes.forEach(function (n) {
      var p = box[n.id];
      var g = s('g', { class: 'pf-node', 'data-id': n.id, 'data-kind': n.kind, transform: 'translate(' + p.x + ' ' + p.y + ')' }, gN);
      s('text', { class: 'pf-kind', x: 0, y: -6 }, g).textContent = KIND[lang][n.kind] || n.kind;
      var square = n.kind === 'input' || n.kind === 'output';
      s('rect', { x: 0.5, y: 0.5, width: G.nodeW - 1, height: G.nodeH - 1, rx: square ? 0 : 4 }, g);
      if (n.kind === 'store') s('line', { class: 'pf-lid', x1: 0.5, x2: G.nodeW - 0.5, y1: 7.5, y2: 7.5 }, g);
      var sub = t(n.sub, lang);
      s('text', { class: 'pf-label', x: 10, y: sub ? 26 : 34 }, g).textContent = t(n.label, lang);
      if (sub) s('text', { class: 'pf-sub', x: 10, y: 44 }, g).textContent = sub;
    });
    return svg;
  }

  /* ---------- player: keeps diagram, steps list, counter and log in step ---------- */
  function player(o) {
    var flow = o.flow, lang = o.lang || 'en';
    var cur = 0, timer = null, playing = false, driven = false, io = null;
    var svg = null;

    function paintStatic() {
      var u = UI[lang];
      o.svgHost.innerHTML = '';
      svg = draw(flow, lang, narrow.matches);
      o.svgHost.appendChild(svg);
      o.svgHost.setAttribute('aria-label', t(flow.title, lang) + ', ' + u.diagram);
      if (o.steps) o.steps.innerHTML = '';
      if (o.steps) flow.steps.forEach(function (st, i) {
        var li = h('li');
        var b = h('button', { type: 'button' }, t(st.text, lang));
        b.addEventListener('click', function () { driven = true; stop(); go(i, true); });
        li.appendChild(b);
        li.appendChild(h('span', { class: 'steps__bar', 'aria-hidden': 'true' }));
        o.steps.appendChild(li);
      });
      if (o.prev) { o.prev.setAttribute('aria-label', u.prev); }
      if (o.next) { o.next.setAttribute('aria-label', u.next); }
      paintPlay();
      go(cur, false);
    }
    function paintPlay() {
      if (!o.play) return;
      o.play.textContent = playing ? UI[lang].pause : UI[lang].play;
      o.play.setAttribute('aria-pressed', String(playing));
    }
    function addDots(ids) {
      if (reduced.matches) return;
      ids.forEach(function (id) {
        var g = svg.querySelector('.pf-edge[data-id="' + id + '"]');
        if (!g) return;
        var c = s('circle', { class: 'pf-dot', r: 4 }, g);
        var am = s('animateMotion', { dur: '1.4s', repeatCount: 'indefinite', rotate: 'auto' }, c);
        s('mpath', { href: '#' + flow.id + '-' + id }, am);
      });
    }
    function go(i, announce) {
      var n = flow.steps.length;
      cur = (i + n) % n;
      var st = flow.steps[cur], u = UI[lang];
      var label = u.step + ' ' + (cur + 1) + ' ' + u.of + ' ' + n;
      if (o.counter) o.counter.textContent = label;
      var doneN = {}, doneE = {};
      flow.steps.slice(0, cur).forEach(function (p) {
        (p.nodes || []).forEach(function (x) { doneN[x] = 1; });
        (p.edges || []).forEach(function (x) { doneE[x] = 1; });
      });
      svg.querySelectorAll('.pf-dot').forEach(function (d) { d.remove(); });
      svg.querySelectorAll('.pf-node').forEach(function (g) {
        var id = g.getAttribute('data-id');
        g.classList.toggle('is-active', (st.nodes || []).indexOf(id) > -1);
        g.classList.toggle('is-failed', (st.failed || []).indexOf(id) > -1);
        g.classList.toggle('is-done', !!doneN[id]);
      });
      svg.querySelectorAll('.pf-edge').forEach(function (g) {
        var id = g.getAttribute('data-id');
        g.classList.toggle('is-active', (st.edges || []).indexOf(id) > -1);
        g.classList.toggle('is-done', !!doneE[id]);
      });
      addDots(st.edges || []);
      if (o.steps) Array.prototype.forEach.call(o.steps.children, function (li, k) {
        li.classList.toggle('is-done', k < cur);
        if (k === cur) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
        var bar = li.querySelector('.steps__bar');
        if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      });
      if (o.steps) o.steps.classList.toggle('is-playing', playing);
      o.log.innerHTML = '';
      var lines = [];
      flow.steps.forEach(function (p, k) {
        (p.log || []).forEach(function (line) { if (!o.logTail || k <= cur) lines.push([k, line]); });
      });
      if (o.logTail) lines = lines.slice(-o.logTail);
      lines.forEach(function (pair) {
        var k = pair[0];
        [pair[1]].forEach(function (line) {
          var cls = k === cur ? 'is-new' : (k > cur ? 'is-future' : '');
          var li = h('li', { class: cls || null });
          var stt = line.status == null ? '' : String(line.status);
          var bad = /^[45]\d\d$/.test(stt);
          li.append(h('span', { class: 'log__tag' }, line.tag), h('span', { class: 'log__text' }, line.text),
            h('span', { class: bad ? 'log__err' : 'log__ok' }, stt),
            h('span', { class: 'log__ms' }, line.ms == null ? '—' : line.ms + 'ms'));
          o.log.appendChild(li);
        });
      });
      if (announce && o.live) o.live.textContent = label + ': ' + t(st.text, lang);
    }
    function play() {
      if (playing) return;
      playing = true; paintPlay();
      if (o.steps) o.steps.classList.add('is-playing');
      timer = setInterval(function () { go(cur + 1, false); }, stepMs());
    }
    function stop() {
      playing = false; clearInterval(timer); paintPlay();
      if (o.steps) o.steps.classList.remove('is-playing');
    }
    if (o.play) o.play.onclick = function () { driven = true; playing ? stop() : play(); };
    if (o.prev) o.prev.onclick = function () { driven = true; stop(); go(cur - 1, true); };
    if (o.next) o.next.onclick = function () { driven = true; stop(); go(cur + 1, true); };
    o.svgHost.onkeydown = function (e) {
      if (e.key === 'ArrowRight') { driven = true; stop(); go(cur + 1, true); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { driven = true; stop(); go(cur - 1, true); e.preventDefault(); }
    };
    function onNarrow() { paintStatic(); }
    narrow.addEventListener('change', onNarrow);

    paintStatic();
    if (!reduced.matches && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (driven) return; en.isIntersecting ? play() : stop(); });
      }, { threshold: 0.35 });
      io.observe(o.watch || o.svgHost);
    }
    return {
      setLang: function (l) { lang = l; var was = playing; stop(); paintStatic(); if (was) play(); },
      go: function (i) { driven = true; stop(); go(i, true); },
      destroy: function () { stop(); if (io) io.disconnect(); narrow.removeEventListener('change', onNarrow); }
    };
  }

  /* ---------- self-contained block (styleguide specimen) ---------- */
  function mount(root, flow, opts) {
    root.classList.add('flowblock');
    root.innerHTML = '';
    var steps = h('ol', { class: 'steps' });
    var live = h('p', { class: 'visually-hidden', 'aria-live': 'polite' });
    var controls = h('div', { class: 'flow__controls' });
    var prev = h('button', { type: 'button', class: 'btn btn--line btn--small' }, '←');
    var play = h('button', { type: 'button', class: 'btn btn--line btn--small' });
    var next = h('button', { type: 'button', class: 'btn btn--line btn--small' }, '→');
    controls.append(play, prev, next);
    var panel = h('div', { class: 'panel' });
    var head = h('div', { class: 'panel__head' });
    var title = h('span', { class: 'panel__title' }, t(flow.title, (opts && opts.lang) || 'en'));
    var counter = h('span', { class: 'panel__counter' });
    head.append(title, counter);
    var canvas = h('div', { class: 'panel__canvas', tabindex: '0' });
    var log = h('ol', { class: 'log' });
    panel.append(head, canvas, legend((opts && opts.lang) || 'en'), log);
    var left = h('div', { class: 'flowblock__steps' }); left.append(steps, controls, live);
    root.append(left, panel);
    var p = player({ flow: flow, lang: (opts && opts.lang) || 'en', svgHost: canvas, steps: steps, log: log,
                     counter: counter, live: live, play: play, prev: prev, next: next, watch: root });
    return { setLang: function (l) { title.textContent = t(flow.title, l); panel.replaceChild(legend(l), panel.querySelector('.panel__legend')); p.setLang(l); }, go: p.go };
  }
  function legend(lang) {
    var l = h('div', { class: 'panel__legend', 'aria-hidden': 'true' });
    l.innerHTML = '<span class="lg lg--req"></span>' + (lang === 'vi' ? 'Luồng request' : 'Request') +
                  '<span class="lg lg--ext"></span>' + (lang === 'vi' ? 'Dịch vụ bên ngoài' : 'Outside service');
    return l;
  }

  window.PipelineFlow = { draw: draw, player: player, mount: mount, legend: legend, text: t };
})();
