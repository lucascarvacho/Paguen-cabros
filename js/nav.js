/* Menú hamburguesa (solo móvil). Sin JavaScript, los enlaces quedan visibles. */
(function () {
  'use strict';
  var btn = document.querySelector('.header__toggle'), nav = document.getElementById('nav-principal');
  if (!btn || !nav) return;

  btn.hidden = false;
  nav.classList.add('nav--js');

  function set(open) {
    nav.classList.toggle('nav--open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  }
  btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('nav--open')) { set(false); btn.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (!nav.contains(e.target) && !btn.contains(e.target)) set(false);
  });
})();
