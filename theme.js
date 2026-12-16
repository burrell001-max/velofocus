/* VeloFocus — shared theme toggle and language menu behavior (used on every page). */
(function () {
  'use strict';

  var STORAGE_KEY = 'velofocus.theme.v1';
  var root = document.documentElement;
  var toggle = document.getElementById('themeToggle');
  var meta = document.getElementById('metaThemeColor');
  var langCode = String(root.lang || 'en').toLowerCase().split('-')[0];
  var THEME_LABELS = {
    en: { 'theme.toggleLabel': 'Dark mode', 'theme.switchLight': 'Switch to light mode', 'theme.switchDark': 'Switch to dark mode' },
    es: { 'theme.toggleLabel': 'Modo oscuro', 'theme.switchLight': 'Cambiar a modo claro', 'theme.switchDark': 'Cambiar a modo oscuro' },
    fr: { 'theme.toggleLabel': 'Mode sombre', 'theme.switchLight': 'Passer en mode clair', 'theme.switchDark': 'Passer en mode sombre' },
    de: { 'theme.toggleLabel': 'Dunkler Modus', 'theme.switchLight': 'Zu hellem Modus wechseln', 'theme.switchDark': 'Zu dunklem Modus wechseln' },
    pt: { 'theme.toggleLabel': 'Modo escuro', 'theme.switchLight': 'Mudar para o modo claro', 'theme.switchDark': 'Mudar para o modo escuro' },
    it: { 'theme.toggleLabel': 'Modalità scura', 'theme.switchLight': 'Passa alla modalità chiara', 'theme.switchDark': 'Passa alla modalità scura' },
    ja: { 'theme.toggleLabel': 'ダークモード', 'theme.switchLight': 'ライトモードに切り替える', 'theme.switchDark': 'ダークモードに切り替える' },
    ko: { 'theme.toggleLabel': '다크 모드', 'theme.switchLight': '라이트 모드로 전환', 'theme.switchDark': '다크 모드로 전환' },
    zh: { 'theme.toggleLabel': '深色模式', 'theme.switchLight': '切换到浅色模式', 'theme.switchDark': '切换到深色模式' },
    hi: { 'theme.toggleLabel': 'डार्क मोड', 'theme.switchLight': 'लाइट मोड चालू करें', 'theme.switchDark': 'डार्क मोड चालू करें' }
  };
  var dict = (window.VELOFOCUS_I18N && (window.VELOFOCUS_I18N[langCode] || window.VELOFOCUS_I18N.en)) || THEME_LABELS[langCode] || THEME_LABELS.en;

  function label(key, fallback) {
    return typeof dict[key] === 'string' ? dict[key] : fallback;
  }

  function applyTheme(theme, persist) {
    var next = theme === 'light' ? 'light' : 'dark';
    var isDark = next === 'dark';
    root.dataset.theme = next;
    root.style.colorScheme = next;
    if (meta) meta.setAttribute('content', isDark ? '#0F172A' : '#FAFAF9');
    if (toggle) {
      toggle.setAttribute('aria-checked', String(isDark));
      toggle.setAttribute('aria-label', label('theme.toggleLabel', 'Dark mode'));
      toggle.title = isDark ? label('theme.switchLight', 'Switch to light mode') : label('theme.switchDark', 'Switch to dark mode');
    }
    if (persist) {
      try { window.localStorage.setItem(STORAGE_KEY, next); } catch (error) { /* storage unavailable */ }
    }
  }

  applyTheme(root.dataset.theme, false);

  if (toggle) {
    toggle.addEventListener('click', function () {
      applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
    });
  }

  window.addEventListener('storage', function (event) {
    if (event.key === STORAGE_KEY && (event.newValue === 'light' || event.newValue === 'dark')) {
      applyTheme(event.newValue, false);
    }
  });

  function closeLanguageMenus(except) {
    var menus = document.querySelectorAll('.lang-switch[open]');
    for (var i = 0; i < menus.length; i += 1) {
      if (menus[i] !== except) menus[i].removeAttribute('open');
    }
  }

  document.addEventListener('click', function (event) {
    var menu = event.target && event.target.closest ? event.target.closest('.lang-switch') : null;
    if (!menu) closeLanguageMenus(null);
    else closeLanguageMenus(menu);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeLanguageMenus(null);
  });

  /* Copy-email button on contact pages */
  var COPY_TEXT = {
    en: ['Copied!', 'Could not copy. Select the address instead.'],
    es: ['¡Copiado!', 'No se pudo copiar. Selecciona la dirección manualmente.'],
    fr: ['Copié !', 'Impossible de copier. Sélectionnez l’adresse manuellement.'],
    de: ['Kopiert!', 'Kopieren fehlgeschlagen. Bitte die Adresse markieren.'],
    pt: ['Copiado!', 'Não foi possível copiar. Selecione o endereço manualmente.'],
    it: ['Copiato!', 'Impossibile copiare. Seleziona l’indirizzo manualmente.'],
    ja: ['コピーしました', 'コピーできませんでした。アドレスを選択してください。'],
    ko: ['복사됨!', '복사하지 못했습니다. 주소를 직접 선택하세요.'],
    zh: ['已复制！', '无法复制。请手动选择邮箱地址。'],
    hi: ['कॉपी हो गया!', 'कॉपी नहीं हो सका। कृपया पता स्वयं चुनें।']
  };

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) resolve(); else reject(new Error('copy failed'));
      } catch (error) {
        reject(error);
      }
    });
  }

  document.addEventListener('click', function (event) {
    var btn = event.target && event.target.closest ? event.target.closest('[data-copy-email]') : null;
    if (!btn) return;
    var email = btn.getAttribute('data-copy-email');
    if (!email) return;
    var texts = COPY_TEXT[langCode] || COPY_TEXT.en;
    var original = btn.getAttribute('data-copy-label') || btn.textContent;
    btn.setAttribute('data-copy-label', original);
    var wrap = btn.closest ? btn.closest('.copy-email-wrap') : null;
    var status = wrap ? wrap.querySelector('.copy-email-status') : null;
    copyText(email).then(function () {
      btn.textContent = texts[0];
      if (status) status.textContent = texts[0] + ' ' + email;
    }).catch(function () {
      btn.textContent = original;
      if (status) status.textContent = texts[1];
    });
    window.setTimeout(function () {
      btn.textContent = original;
    }, 2400);
  });
})();
