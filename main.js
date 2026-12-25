(function () {
  var root = document.documentElement;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  // Language: Russian is captured from the page, Uzbek comes from i18n.js
  var uz = window.I18N_UZ || {};
  var ru = { "meta.title": document.title };
  var nodes = document.querySelectorAll('[data-i18n]');
  var alts = document.querySelectorAll('[data-i18n-alt]');
  var arias = document.querySelectorAll('[data-i18n-aria]');
  nodes.forEach(function (n) { if (!(n.dataset.i18n in ru)) ru[n.dataset.i18n] = n.innerHTML; });
  alts.forEach(function (n) { ru['alt:' + n.dataset.i18nAlt] = n.alt; });
  arias.forEach(function (n) { ru['aria:' + n.dataset.i18nAria] = n.getAttribute('aria-label'); });

  function setLang(lang) {
    var isUz = lang === 'uz';
    nodes.forEach(function (n) { var k = n.dataset.i18n; n.innerHTML = isUz && uz[k] ? uz[k] : ru[k]; });
    alts.forEach(function (n) { var k = n.dataset.i18nAlt; n.alt = isUz && uz[k] ? uz[k] : ru['alt:' + k]; });
    arias.forEach(function (n) { var k = n.dataset.i18nAria; n.setAttribute('aria-label', isUz && uz[k] ? uz[k] : ru['aria:' + k]); });
    document.title = isUz ? uz['meta.title'] : ru['meta.title'];
    root.lang = isUz ? 'uz' : 'ru';
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });
    store.set('lang', lang);
  }
  document.querySelectorAll('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.dataset.lang); });
  });
  var saved = store.get('lang');
  var q = new URLSearchParams(location.search).get('lang');
  if (q === 'uz' || q === 'ru') saved = q;
  if (saved === 'uz') setLang('uz');

  // Theme
  document.getElementById('themeBtn').addEventListener('click', function () {
    var cur = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    store.set('theme', next);
  });
})();
