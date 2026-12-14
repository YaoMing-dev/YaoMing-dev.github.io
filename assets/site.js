/* site.js: theme toggle + EN/VI switch shared by every page.
   Static text carries its Vietnamese in data-vi; English is the markup.
   Scripts that render content listen for the 'langchange' event. */
(function () {
  var root = document.documentElement;
  var labels = { en: { dark: 'Dark', light: 'Light' }, vi: { dark: 'Tối', light: 'Sáng' } };
  var lang = 'en';
  var nodes = [];
  var toggle = document.getElementById('themeToggle');
  var buttons = document.querySelectorAll('.lang button');
  var meta = document.querySelector('meta[name="description"]');
  if (meta && !meta.dataset.en) meta.dataset.en = meta.content;

  function collect() {
    nodes = document.querySelectorAll('[data-vi]');
    nodes.forEach(function (el) { if (el.dataset.en == null) el.dataset.en = el.innerHTML; });
  }
  function isDark() {
    var t = root.dataset.theme;
    return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function paintToggle() {
    if (!toggle) return;
    toggle.textContent = isDark() ? labels[lang].light : labels[lang].dark;
    toggle.setAttribute('aria-pressed', String(isDark()));
  }
  function setLang(l) {
    lang = l === 'vi' ? 'vi' : 'en';
    collect();
    nodes.forEach(function (el) { el.innerHTML = lang === 'vi' ? el.dataset.vi : el.dataset.en; });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); });
    root.lang = lang;
    if (meta && meta.dataset.vi) meta.content = lang === 'vi' ? meta.dataset.vi : meta.dataset.en;
    try { localStorage.setItem('lang', lang); } catch (e) {}
    paintToggle();
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
  }

  if (toggle) toggle.addEventListener('click', function () {
    var next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    paintToggle();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paintToggle);
  buttons.forEach(function (b) { b.addEventListener('click', function () { setLang(b.dataset.lang); }); });

  window.Site = { lang: function () { return lang; }, setLang: setLang };

  var start = new URLSearchParams(location.search).get('lang');
  try { start = start || localStorage.getItem('lang'); } catch (e) {}
  collect();
  paintToggle();
  if (start === 'vi') setLang('vi');
})();
