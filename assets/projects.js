/* projects.js: the "How my projects work" view.
   Picks a project (?p=id), shows its flows as tabs (?f=id), and hands the active flow to PipelineFlow.player. */
(function () {
  var data = JSON.parse(document.getElementById('projects-data').textContent);
  var view = document.getElementById('project-view');
  var tabs = document.querySelectorAll('.picker [data-project]');
  var more = document.getElementById('pickerMore'), expanded = false;
  var PF = window.PipelineFlow, t = PF.text;
  var lang = (window.Site && Site.lang()) || 'en';
  var state = { p: null, f: 0 }, player = null;
  var W = {
    en: { how: "How it's put together", problem: 'Problem', solution: 'Solution', tradeoff: 'Trade-off',
          flow: 'request flow', stack: 'Stack', play: 'Play', prev: 'Previous step', next: 'Next step', flows: 'Flows' },
    vi: { how: 'Cách dự án được dựng', problem: 'Vấn đề', solution: 'Giải pháp', tradeoff: 'Đánh đổi',
          flow: 'luồng request', stack: 'Công nghệ', play: 'Chạy', prev: 'Bước trước', next: 'Bước sau', flows: 'Các luồng' }
  };

  function h(tag, attrs, html) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function byId(id) { for (var i = 0; i < data.projects.length; i++) if (data.projects[i].id === id) return data.projects[i]; return null; }

  function render() {
    if (player) { player.destroy(); player = null; }
    var p = byId(state.p), F = data.flows[p.id] || { flows: [], decisions: [] }, w = W[lang];
    var flow = F.flows[state.f] || F.flows[0];
    view.setAttribute('aria-labelledby', 'tab-' + p.id);
    view.innerHTML = '';

    /* left column: intro */
    var intro = h('div', { class: 'project__intro' });
    intro.appendChild(h('h2', { class: 'project__name' }, esc(t(p.name, lang)) + ' <span class="project__status">' + esc(t(p.status, lang)) + '</span>'));
    intro.appendChild(h('p', { class: 'project__summary' }, t(p.summary, lang)));
    if (p.figure) {
      var figs = h('div', { class: 'project__figures' });
      figs.innerHTML = '<div><span class="figure__value">' + esc(p.figure.value) + '</span><span class="figure__label">' + esc(t(p.figure.label, lang)) + '</span>' +
        (p.figure.note ? '<span class="figure__note">' + esc(t(p.figure.note, lang)) + '</span>' : '') + '</div>';
      intro.appendChild(figs);
    }
    intro.appendChild(h('p', { class: 'stack', 'aria-label': w.stack }, p.stack.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('')));
    view.appendChild(intro);

    /* left column: flow tabs + steps */
    var stepsCol = h('div', { class: 'project__steps' });
    view.appendChild(stepsCol);
    if (!flow) {
      if (F.note) stepsCol.appendChild(h('p', { class: 'project__note' }, esc(t(F.note, lang))));
      p.links.forEach(function (l) { stepsCol.appendChild(h('a', { href: l.href, class: 'link-quiet' }, esc(t(l.label, lang)) + ' ↗')); });
    } else {
      if (F.flows.length > 1) {
        var ft = h('div', { class: 'flowtabs', role: 'tablist', 'aria-label': w.flows });
        F.flows.forEach(function (fl, i) {
          var b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(fl === flow) }, esc(t(fl.tab, lang)));
          b.addEventListener('click', function () { state.f = i; sync(); render(); });
          ft.appendChild(b);
        });
        stepsCol.appendChild(ft);
      } else {
        stepsCol.appendChild(h('div', { class: 'flowtabs', 'aria-hidden': 'true' }));
      }
      stepsCol.appendChild(h('h3', { class: 'project__flowtitle' }, esc(t(flow.title, lang))));
      var steps = h('ol', { class: 'steps' });
      var controls = h('div', { class: 'flow__controls' });
      var play = h('button', { type: 'button', class: 'btn btn--line btn--small' });
      var prev = h('button', { type: 'button', class: 'btn btn--line btn--small' }, '←');
      var next = h('button', { type: 'button', class: 'btn btn--line btn--small' }, '→');
      controls.append(play, prev, next);
      p.links.forEach(function (l) { controls.appendChild(h('a', { href: l.href, class: 'link-quiet' }, esc(t(l.label, lang)) + ' ↗')); });
      var live = h('p', { class: 'visually-hidden', 'aria-live': 'polite' });
      stepsCol.append(steps, controls, live);

      /* right column: sticky panel */
      var panel = h('aside', { class: 'project__panel panel', 'aria-label': t(p.name, lang) + ' ' + w.flow });
      var head = h('div', { class: 'panel__head' });
      head.appendChild(h('span', { class: 'panel__title' }, lang === 'vi' ? 'Luồng request · <b>' + esc(t(p.name, lang)) + '</b>' : '<b>' + esc(t(p.name, lang)) + '</b> ' + w.flow));
      var counter = h('span', { class: 'panel__counter' });
      head.appendChild(counter);
      var canvas = h('div', { class: 'panel__canvas', tabindex: '0' });
      var log = h('ol', { class: 'log', 'aria-label': 'Log' });
      panel.append(head, canvas, PF.legend(lang), log);
      view.appendChild(panel);

      player = PF.player({ flow: flow, lang: lang, svgHost: canvas, steps: steps, log: log, counter: counter,
                           live: live, play: play, prev: prev, next: next, watch: view });
    }

    /* left column: decisions */
    if (F.decisions && F.decisions.length) {
      var notes = h('div', { class: 'project__notes' });
      notes.appendChild(h('h3', {}, esc(w.how)));
      var list = h('div', { class: 'decisions' });
      F.decisions.forEach(function (d) {
        list.appendChild(h('article', { class: 'decision' },
          '<h4>' + esc(t(d.title, lang)) + '</h4><dl>' +
          '<dt>' + w.problem + '</dt><dd>' + esc(t(d.problem, lang)) + '</dd>' +
          '<dt>' + w.solution + '</dt><dd>' + esc(t(d.solution, lang)) + '</dd>' +
          '<dt>' + w.tradeoff + '</dt><dd>' + esc(t(d.tradeoff, lang)) + '</dd></dl>'));
      });
      notes.appendChild(list);
      view.appendChild(notes);
    }
  }

  function sync() {
    var q = new URLSearchParams(location.search);
    q.set('p', state.p);
    if (state.f) q.set('f', (data.flows[state.p].flows[state.f] || {}).id); else q.delete('f');
    history.replaceState(null, '', '?' + q.toString());
  }
  /* the picker leads with the main projects; the rest open on demand. An open project always keeps its tab. */
  function paintPicker() {
    tabs.forEach(function (b) { b.hidden = b.hasAttribute('data-more') && !expanded && b.dataset.project !== state.p; });
    more.setAttribute('aria-expanded', String(expanded));
    more.textContent = more.dataset[(expanded ? 'less' : 'more') + (lang === 'vi' ? 'Vi' : 'En')];
  }
  function select(id, focus) {
    state.p = id; state.f = 0;
    tabs.forEach(function (b) {
      var on = b.dataset.project === id;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    paintPicker();
    render();
  }

  more.addEventListener('click', function () { expanded = !expanded; paintPicker(); });
  tabs.forEach(function (b) {
    b.addEventListener('click', function () { select(b.dataset.project); sync(); });
    b.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var shown = Array.prototype.filter.call(tabs, function (x) { return !x.hidden; });
      var nb = shown[(shown.indexOf(b) + d + shown.length) % shown.length];
      select(nb.dataset.project, true); sync();
    });
  });
  document.addEventListener('langchange', function (e) { lang = e.detail.lang; paintPicker(); render(); });

  var q = new URLSearchParams(location.search);
  var start = byId(q.get('p')) ? q.get('p') : data.projects[0].id;
  select(start);
  var fq = q.get('f');
  if (fq) {
    var fl = (data.flows[start] || { flows: [] }).flows;
    for (var k = 0; k < fl.length; k++) if (fl[k].id === fq) { state.f = k; render(); break; }
  }
})();
