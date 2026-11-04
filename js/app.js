(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

  var stepForm = $('#step-form'), screen = $('#ticket-screen'), card = $('#card-todos'),
      intro = $('#todos-intro'), form = $('#form-todos'), error = $('#form-error'),
      people = $('#personas'), shareText = '', pdf = null;

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function set(key, value) { $('[data-f="' + key + '"]').textContent = value; }
  function fail(msg, sel) { error.textContent = msg; $(sel).focus(); }

  function openForm(silent) {
    intro.hidden = true; form.hidden = false; card.classList.add('card--open'); if (!silent) $('#lugar').focus();
  }
  function closeForm() {
    form.hidden = true; intro.hidden = false; card.classList.remove('card--open'); error.textContent = '';
  }

  $('#fecha').value = todayISO();
  $('#ticket-title').appendChild(PCLogo());
  $('#ticket-screen .ticket').appendChild(PCThanks());
  $('#btn-abrir').addEventListener('click', function () { openForm(); });
  $('#btn-cancelar-form').addEventListener('click', function () {
    form.reset(); $('#fecha').value = todayISO(); PCStore.clear('todos'); closeForm();
  });

  document.querySelectorAll('[data-step]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = (parseInt(people.value, 10) || 2) + parseInt(btn.dataset.step, 10);
      people.value = Math.max(2, Math.min(50, next));
      people.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });

  /* guardado local (los datos bancarios NO se guardan) */
  var F = ['lugar', 'monto', 'propina', 'personas', 'fecha', 'pagador'];
  form.addEventListener('input', function () {
    var d = {}; F.forEach(function (k) { d[k] = $('#' + k).value; });
    PCStore.save('todos', d);
  });
  var saved = PCStore.load('todos');
  if (saved) { F.forEach(function (k) { if (saved[k] != null) $('#' + k).value = saved[k]; }); openForm(true); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var lugar = $('#lugar').value.trim(),
        monto = Math.round(parseFloat($('#monto').value)),
        pct = parseFloat($('#propina').value),
        cant = parseInt(people.value, 10),
        fechaVal = $('#fecha').value,
        pagador = $('#pagador').value.trim(),
        banco = $('#banco').value.trim();

    if (isNaN(pct)) pct = 0;
    if (!(monto > 0)) return fail('Ingresa el monto de la cuenta (mayor a $0).', '#monto');
    if (pct < 0 || pct > 100) return fail('La propina debe estar entre 0% y 100%.', '#propina');
    if (!(cant >= 2)) return fail('Se necesitan al menos 2 personas.', '#personas');
    error.textContent = '';

    var propina = Math.round(monto * pct / 100),
        total = monto + propina,
        cada = Math.ceil(total / cant),
        sobra = cada * cant - total,
        fecha = fechaVal ? new Date(fechaVal + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

    set('lugar', lugar); $('#t-lugar').hidden = !lugar;
    set('fecha', fecha); $('#t-fecha').hidden = !fecha;
    set('monto', clp.format(monto));
    set('pct', pct); set('propina', clp.format(propina)); $('#t-propina').hidden = pct === 0;
    set('total', clp.format(total));
    set('n', cant + ' personas');
    set('cada', clp.format(cada));

    var nota = $('#t-nota');
    nota.hidden = sobra === 0;
    nota.textContent = sobra ? 'Redondeado hacia arriba: sobran ' + clp.format(sobra) + '.' : '';

    $('#t-pagador').hidden = !(pagador || banco);
    set('paga-label', pagador ? 'A ' + pagador : 'Datos para transferir');
    set('banco', banco);

    shareText = '¡Paguen cabros!' + (lugar ? ' ' + lugar : '') + (fecha ? ' (' + fecha + ')' : '') +
      '\nTotal: ' + clp.format(total) + ' entre ' + cant + '.\nCada uno paga ' + clp.format(cada) + '.' +
      (pagador ? '\nPaga a: ' + pagador : '') + (banco ? '\n' + banco : '');

    stepForm.hidden = true; screen.hidden = false;
    window.scrollTo(0, 0); $('#ticket-title').focus();
    pdf = PCPdf.prepare($('#ticket-screen .ticket'));
  });

  $('#btn-volver').addEventListener('click', function () {
    screen.hidden = true; stepForm.hidden = false; $('#lugar').focus();
  });
  $('#btn-descargar').addEventListener('click', function () { PCPdf.download(pdf, 'ticket-paguen-cabros'); });
  $('#btn-compartir').addEventListener('click', function () { PCPdf.share(pdf, 'ticket-paguen-cabros', shareText); });
})();
