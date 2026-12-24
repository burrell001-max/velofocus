/* VeloFocus — consent.js  (loaded on every page)

   Keeps the page's advertising-consent attribute in step with the Google
   Consent Mode v2 signals in dataLayer. The Google-certified consent message
   and the regional defaults are set up by gfc-consent.js, which loads first.
   No advertising network script is loaded from this file. */
(function () {
  'use strict';

  function render(adsAllowed) {
    document.documentElement.setAttribute('data-ad-consent', adsAllowed ? 'on' : 'off');
  }

  /* Follow Google Consent Mode updates: ad_storage granted means the visitor
     accepted ads; denied means the attribute stays off. */
  function onEntry(entry) {
    if (!entry || entry.length < 3) return;
    if (entry[0] !== 'consent' || entry[1] !== 'update') return;
    var o = entry[2];
    if (o && typeof o === 'object' && 'ad_storage' in o) {
      render(o.ad_storage === 'granted');
    }
  }

  var adsAllowed = false;
  window.dataLayer = window.dataLayer || [];
  var dl = window.dataLayer;
  var nativePush = dl.push;
  for (var i = 0; i < dl.length; i++) {
    var e = dl[i];
    if (e && e.length >= 3 && e[0] === 'consent' && e[1] === 'default' && e[2] && e[2].ad_storage === 'granted' && !e[2].region) {
      adsAllowed = true;
    }
    onEntry(e);
  }
  dl.push = function () {
    for (var j = 0; j < arguments.length; j++) onEntry(arguments[j]);
    return nativePush.apply(this, arguments);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { render(adsAllowed); });
  } else {
    render(adsAllowed);
  }
})();
