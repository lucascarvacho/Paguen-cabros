(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
  var stepForm = $('#step-form'), card = $('#card-detalle'), intro = $('#detalle-intro'),
      form = $('#form-detalle'), box = $('#people'), sbox = $('#shared-list'), err = $('#d-error'),
      payerScreen = $('#payer-screen'), screen = $('#detail-screen'), tk = $('#detail-ticket'),
      state = [], shared = [], nextId = 1, shareText = '', pdf = null;

  /* ---------- helpers ---------- */
  function el(tag, cls, props, data) {
    var e = document.createElement(tag), k;
    if (cls) e.className = cls;
    for (k in props || {}) { if (k.indexOf('aria-') === 0) e.setAttribute(k, props[k]); else e[k] = props[k]; }
    for (k in data || {}) e.dataset[k] = data[k];
    return e;
  }
  function newItem() { return { name: '', price: '', qty: 1 }; }
  function newPerson() { return { id: nextId++, name: '', items: [newItem()] }; }
  function newShared() { return { name: '', price: '', qty: 1, all: true, who: state.map(function (p) { return p.id; }) }; }
  function label(p, i) { return p.name.trim() || 'Participante ' + (i + 1); }
  function pct() { var v = parseFloat($('#d-propina').value); return isNaN(v) ? 0 : Math.min(100, Math.max(0, v)); }
  function sub(it) { return Math.max(0, Math.round(parseFloat(it.price) || 0)) * Math.max(0, parseInt(it.qty, 10) || 0); }
  function psub(p) { return p.items.reduce(function (a, it) { return a + sub(it); }, 0); }
  function withTip(n) { return n + Math.round(n * pct() / 100); }

  /* Ítem compartido: se divide en pesos enteros entre los marcados (los pesos sobrantes van a los primeros) */
  function shareMap(s) {
    var ids = state.filter(function (p) { return s.who.indexOf(p.id) !== -1; }).map(function (p) { return p.id; });
    var total = sub(s), n = ids.length, map = {};
    if (!n) return map;
    var base = Math.floor(total / n), rem = total - base * n;
    ids.forEach(function (id, k) { map[id] = base + (k < rem ? 1 : 0); });
    return map;
  }
  function sharedOf(p, maps) { return maps.reduce(function (a, m) { return a + (m[p.id] || 0); }, 0); }

  /* ---------- formulario ---------- */
  function hasData() {
    return $('#d-lugar').value.trim() ||
      state.some(function (p) { return p.name.trim() || p.items.some(function (it) { return it.name.trim() || it.price !== ''; }); }) ||
      shared.some(function (s) { return s.name.trim() || s.price !== ''; });
  }
  function save() {
    if (hasData()) PCStore.save('detalle', { s: state, sh: shared, l: $('#d-lugar').value, p: $('#d-propina').value });
    else PCStore.clear('detalle');
  }
  function refresh() {
    var total = 0, totalTip = 0, maps = shared.map(shareMap);
    state.forEach(function (p, i) {
      var extra = sharedOf(p, maps), s = psub(p) + extra, sec = box.children[i];
      total += s; totalTip += withTip(s);
      sec.querySelectorAll('.item').forEach(function (li, j) {
        li.querySelector('.item__sub').textContent = clp.format(sub(p.items[j]));
      });
      sec.querySelector('.person__sum').textContent = clp.format(s);
      var ex = sec.querySelector('.person__extra');
      ex.hidden = !extra;
      ex.textContent = extra ? 'incluye ' + clp.format(extra) + ' de ítems compartidos' : '';
    });
    sbox.querySelectorAll('.sitem').forEach(function (li, j) {
      li.querySelector('.item__sub').textContent = clp.format(sub(shared[j]));
    });
    $('#d-sum').textContent = clp.format(total);
    $('#d-sum-tip').textContent = clp.format(totalTip);
    save();
  }

  function renderShared() {
    sbox.textContent = '';
    shared.forEach(function (s, i) {
      var li = el('li', 'sitem'), r = el('div', 'item item--plain'), who = el('fieldset', 'sitem__who');
      li.dataset.i = i;
      r.appendChild(el('input', 'field__input item__name', { type: 'text', placeholder: 'Ítem compartido', value: s.name, maxLength: 40, 'aria-label': 'Nombre del ítem compartido' }, { f: 'name' }));
      r.appendChild(el('input', 'field__input item__price', { type: 'number', inputMode: 'numeric', min: 0, step: 1, placeholder: '$ precio', value: s.price, 'aria-label': 'Precio unitario' }, { f: 'price' }));
      r.appendChild(el('input', 'field__input item__qty', { type: 'number', inputMode: 'numeric', min: 1, step: 1, value: s.qty, 'aria-label': 'Cantidad' }, { f: 'qty' }));
      r.appendChild(el('span', 'item__sub'));
      r.appendChild(el('button', 'btn btn--ghost item__remove', { type: 'button', textContent: '✕', 'aria-label': 'Borrar ítem compartido' }, { act: 'rm-shared' }));
      who.appendChild(el('legend', 'sitem__legend', { textContent: 'Lo comparten:' }));
      state.forEach(function (p, k) {
        var on = s.who.indexOf(p.id) !== -1, lab = el('label', 'chip' + (on ? ' chip--on' : ''));
        lab.appendChild(el('input', 'chip__box', { type: 'checkbox', checked: on }, { id: p.id }));
        lab.appendChild(el('span', 'chip__text', { textContent: label(p, k) }));
        who.appendChild(lab);
      });
      li.append(r, who);
      sbox.appendChild(li);
    });
    refresh();
  }

  function render() {
    box.textContent = '';
    state.forEach(function (p, i) {
      var sec = el('section', 'person'), head = el('div', 'person__head'),
          list = el('ul', 'person__items'), foot = el('div', 'person__foot'), tot = el('span', 'person__total');
      sec.dataset.p = i;
      head.appendChild(el('input', 'field__input person__name', { type: 'text', placeholder: 'Participante ' + (i + 1), value: p.name, maxLength: 30, 'aria-label': 'Nombre del participante ' + (i + 1) }));
      head.appendChild(el('button', 'btn btn--ghost person__remove', { type: 'button', textContent: '✕', 'aria-label': 'Eliminar participante' }, { act: 'rm-person' }));
      p.items.forEach(function (it, j) {
        var li = el('li', 'item'); li.dataset.i = j;
        li.appendChild(el('input', 'field__input item__name', { type: 'text', placeholder: 'Ítem', value: it.name, maxLength: 40, 'aria-label': 'Nombre del ítem' }, { f: 'name' }));
        li.appendChild(el('input', 'field__input item__price', { type: 'number', inputMode: 'numeric', min: 0, step: 1, placeholder: '$ precio', value: it.price, 'aria-label': 'Precio unitario' }, { f: 'price' }));
        li.appendChild(el('input', 'field__input item__qty', { type: 'number', inputMode: 'numeric', min: 1, step: 1, value: it.qty, 'aria-label': 'Cantidad' }, { f: 'qty' }));
        li.appendChild(el('span', 'item__sub'));
        li.appendChild(el('button', 'btn btn--ghost item__remove', { type: 'button', textContent: '✕', 'aria-label': 'Borrar ítem' }, { act: 'rm-item' }));
        list.appendChild(li);
      });
      foot.appendChild(el('button', 'btn btn--ghost', { type: 'button', textContent: '+ Ítem' }, { act: 'add-item' }));
      tot.append('Total, sin propina ');
      tot.appendChild(el('strong', 'person__sum'));
      tot.appendChild(el('small', 'person__extra', { hidden: true }));
      foot.appendChild(tot);
      sec.append(head, list, foot);
      box.appendChild(sec);
    });
    renderShared();
  }

  function addPerson() {
    var p = newPerson(); state.push(p);
    shared.forEach(function (s) { if (s.all) s.who.push(p.id); });
    render();
    box.lastChild.querySelector('.person__name').focus();
  }
  function removePerson(i) {
    var gone = state.splice(i, 1)[0];
    shared.forEach(function (s) {
      s.who = s.who.filter(function (id) { return id !== gone.id; });
      s.all = state.length > 0 && state.every(function (p) { return s.who.indexOf(p.id) !== -1; });
    });
  }

  function openForm(silent) {
    if (!state.length) state = [newPerson(), newPerson()];
    render();
    intro.hidden = true; form.hidden = false; card.classList.add('card--open');
    if (!silent) $('#d-lugar').focus();
  }
  function closeForm() {
    form.hidden = true; intro.hidden = false; card.classList.remove('card--open'); err.textContent = '';
  }

  $('#btn-abrir-d').addEventListener('click', function () { openForm(); });
  $('#btn-cancelar-d').addEventListener('click', function () {
    state = []; shared = []; nextId = 1; form.reset(); PCStore.clear('detalle'); closeForm();
  });
  $('#btn-agregar').addEventListener('click', addPerson);
  $('#btn-compartido').addEventListener('click', function () {
    shared.push(newShared()); renderShared();
    sbox.lastChild.querySelector('.item__name').focus();
  });
  $('#d-propina').addEventListener('input', refresh);

  box.addEventListener('input', function (e) {
    var t = e.target, sec = t.closest('.person');
    if (!sec) return;
    var p = state[sec.dataset.p];
    if (t.classList.contains('person__name')) {
      p.name = t.value;
      sbox.querySelectorAll('.chip__box').forEach(function (cb) {       // actualizar nombres en las marcas
        var k = state.findIndex(function (q) { return q.id === +cb.dataset.id; });
        if (k >= 0) cb.nextSibling.textContent = label(state[k], k);
      });
      save(); return;
    }
    var li = t.closest('.item');
    if (li && t.dataset.f) { p.items[li.dataset.i][t.dataset.f] = t.value; refresh(); }
  });

  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var sec = b.closest('.person'), i = +sec.dataset.p, act = b.dataset.act;
    if (act === 'rm-person') { removePerson(i); }
    else if (act === 'add-item') { state[i].items.push(newItem()); }
    else if (act === 'rm-item') {
      state[i].items.splice(+b.closest('.item').dataset.i, 1);
      if (!state[i].items.length) state[i].items.push(newItem());
    }
    render();
    if (act === 'add-item') {
      var names = box.children[i].querySelectorAll('.item__name');
      names[names.length - 1].focus();
    }
  });

  sbox.addEventListener('input', function (e) {
    var t = e.target, li = t.closest('.sitem');
    if (!li || !t.dataset.f) return;
    shared[li.dataset.i][t.dataset.f] = t.value; refresh();
  });
  sbox.addEventListener('change', function (e) {
    var t = e.target;
    if (!t.classList.contains('chip__box')) return;
    var s = shared[t.closest('.sitem').dataset.i], id = +t.dataset.id;
    s.who = s.who.filter(function (x) { return x !== id; });
    if (t.checked) s.who.push(id);
    s.all = state.every(function (p) { return s.who.indexOf(p.id) !== -1; });
    t.closest('.chip').classList.toggle('chip--on', t.checked);
    refresh();
  });
  sbox.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="rm-shared"]');
    if (!b) return;
    shared.splice(+b.closest('.sitem').dataset.i, 1); renderShared();
  });

  $('#d-lugar').addEventListener('input', save);

  /* restaurar el último cálculo guardado (acepta el formato anterior, sin ítems compartidos) */
  var saved = PCStore.load('detalle');
  if (saved && Array.isArray(saved.s) && saved.s.length && saved.s.every(function (p) { return p && Array.isArray(p.items) && p.items.length; })) {
    state = saved.s;
    var mx = 0;
    state.forEach(function (p) { if (typeof p.id === 'number' && p.id > mx) mx = p.id; });
    nextId = mx + 1;
    state.forEach(function (p) { if (typeof p.id !== 'number') p.id = nextId++; });
    var ids = state.map(function (p) { return p.id; });
    shared = (Array.isArray(saved.sh) ? saved.sh : []).filter(function (s) { return s && typeof s.name === 'string' && Array.isArray(s.who); })
      .map(function (s) { s.who = s.who.filter(function (id) { return ids.indexOf(id) !== -1; }); return s; });
    $('#d-lugar').value = saved.l || '';
    $('#d-propina').value = saved.p === undefined ? 10 : saved.p;
    openForm(true);
  }

  /* ---------- paso 2: quién paga ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (state.length < 2) { err.textContent = 'Agrega al menos 2 participantes.'; return; }
    for (var j = 0; j < shared.length; j++) {
      if (sub(shared[j]) > 0 && !Object.keys(shareMap(shared[j])).length) {
        err.textContent = 'Marca quiénes comparten «' + (shared[j].name.trim() || 'el ítem compartido') + '».'; return;
      }
    }
    var maps = shared.map(shareMap);
    for (var i = 0; i < state.length; i++) {
      if (psub(state[i]) + sharedOf(state[i], maps) <= 0) { err.textContent = label(state[i], i) + ' no tiene ítems con precio.'; return; }
    }
    err.textContent = '';
    var sel = $('#payer-select');
    sel.textContent = '';
    sel.appendChild(el('option', '', { value: -1, textContent: 'No determinado' }));
    state.forEach(function (p, k) { sel.appendChild(el('option', '', { value: k, textContent: label(p, k) })); });
    stepForm.hidden = true; payerScreen.hidden = false;
    window.scrollTo(0, 0); sel.focus();
  });
  $('#btn-payer-cancel').addEventListener('click', function () {
    payerScreen.hidden = true; stepForm.hidden = false;
  });

  /* ---------- paso 3: ticket ---------- */
  function row(dl, dt, dd, mod) {
    var r = el('div', 'ticket__row' + (mod ? ' ticket__row--' + mod : ''));
    r.appendChild(el('dt', '', { textContent: dt }));
    r.appendChild(el('dd', '', { textContent: dd }));
    dl.appendChild(r);
  }

  function buildTicket() {
    var lugar = $('#d-lugar').value.trim(), pc = pct(),
        payer = parseInt($('#payer-select').value, 10), bank = $('#payer-bank').value.trim(),
        maps = shared.map(shareMap),
        people = state.map(function (p, i) {
          var parts = [];
          shared.forEach(function (s, j) {
            if (maps[j][p.id]) parts.push({ name: s.name.trim() || 'Ítem compartido', n: Object.keys(maps[j]).length, amt: maps[j][p.id] });
          });
          var s = psub(p) + sharedOf(p, maps);
          return { name: label(p, i), items: p.items, parts: parts, s: s, t: withTip(s) };
        }),
        sumS = 0, sumT = 0, lines = [];
    people.forEach(function (x) { sumS += x.s; sumT += x.t; });

    tk.textContent = '';
    var ttl = el('h2', 'ticket__title', { id: 'detail-title', tabIndex: -1 });
    ttl.appendChild(PCLogo());
    tk.appendChild(ttl);
    if (lugar) tk.appendChild(el('p', 'ticket__line', { textContent: lugar, style: 'text-align:center;font-weight:700' }));

    var tot = el('dl', 'ticket__rows');
    row(tot, 'Total cuenta, sin propina', clp.format(sumS));
    row(tot, 'Total cuenta + propina' + (pc ? ' (' + pc + '%)' : ''), clp.format(sumT), 'total');
    tk.appendChild(tot);

    if (payer >= 0) {
      var who = people[payer];
      lines.push(who.name + ' pagó la cuenta de ' + clp.format(sumT) + '.');
      people.forEach(function (x, k) {
        if (k !== payer) lines.push(x.name + ' debe pagar a ' + who.name + ' ' + clp.format(x.t) + '.');
      });
      lines.forEach(function (l) { tk.appendChild(el('p', 'ticket__pay', { textContent: l })); });
      if (bank) tk.appendChild(el('pre', 'ticket__bank', { textContent: bank }));
    }

    people.forEach(function (x) {
      tk.appendChild(el('h3', 'ticket__sub', { textContent: x.name }));
      var dl = el('dl', 'ticket__rows');
      x.items.forEach(function (it) {
        if (sub(it) > 0) row(dl, (it.name.trim() || 'Ítem') + ' ' + clp.format(Math.round(parseFloat(it.price))) + ' x ' + (parseInt(it.qty, 10) || 0), clp.format(sub(it)));
      });
      x.parts.forEach(function (pt) { row(dl, pt.name + ' (compartido entre ' + pt.n + ')', clp.format(pt.amt)); });
      row(dl, 'Total, sin propina', clp.format(x.s));
      row(dl, 'Total' + (pc ? ' + ' + pc + '% propina' : ''), clp.format(x.t), 'total');
      tk.appendChild(dl);
    });

    tk.appendChild(PCThanks());

    shareText = '¡Paguen cabros!' + (lugar ? ' ' + lugar : '') + '\nTotal: ' + clp.format(sumT) + '\n' +
      (lines.length ? lines.join('\n') : people.map(function (x) { return x.name + ': ' + clp.format(x.t); }).join('\n')) +
      (payer >= 0 && bank ? '\n' + bank : '');
  }

  $('#btn-continuar').addEventListener('click', function () {
    buildTicket();
    payerScreen.hidden = true; screen.hidden = false;
    window.scrollTo(0, 0); $('#detail-title').focus();
    pdf = PCPdf.prepare(tk);
  });
  $('#d-back').addEventListener('click', function () { screen.hidden = true; payerScreen.hidden = false; });
  $('#d-print').addEventListener('click', function () { PCPdf.download(pdf, 'ticket-paguen-cabros'); });
  $('#d-share').addEventListener('click', function () { PCPdf.share(pdf, 'ticket-paguen-cabros', shareText); });
})();
