/* home.js: the live request flow in the home hero. Same data as /projects, laid out to fit. */
(function () {
  var el = document.getElementById('hero-flow-data');
  if (!el || !window.PipelineFlow) return;
  var flow = JSON.parse(el.textContent);
  var lang = (window.Site && Site.lang()) || 'en';
  var title = document.getElementById('heroFlowTitle');
  var name = title.dataset.name;
  function paintTitle() {
    title.innerHTML = lang === 'vi' ? 'Luồng request · <b>' + name + '</b>' : '<b>' + name + '</b> request flow';
  }
  paintTitle();
  var player = PipelineFlow.player({
    flow: flow, lang: lang, logTail: 4,
    svgHost: document.getElementById('heroCanvas'),
    log: document.getElementById('heroLog'),
    counter: document.getElementById('heroCounter'),
    watch: document.getElementById('heroPanel')
  });
  document.addEventListener('langchange', function (e) { lang = e.detail.lang; paintTitle(); player.setLang(lang); });
})();
