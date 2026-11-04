/* Guarda el último cálculo en este dispositivo (localStorage). Caduca a los 7 días. */
(function () {
  'use strict';
  var TTL = 7 * 24 * 3600 * 1000, P = 'pc:';
  window.PCStore = {
    load: function (k) {
      try {
        var o = JSON.parse(localStorage.getItem(P + k));
        if (o && Date.now() - o.t < TTL) return o.d;
        localStorage.removeItem(P + k);
      } catch (e) {}
      return null;
    },
    save: function (k, d) { try { localStorage.setItem(P + k, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} },
    clear: function (k) { try { localStorage.removeItem(P + k); } catch (e) {} }
  };
})();
