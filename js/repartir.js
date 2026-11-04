(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
  var stepForm = $('#step-form'), card = $('#card-repartir'), intro = $('#repartir-intro'),
      form = $('#form-repartir'), box = $('#r-people'), sbox = $('#r-shared-list'), err = $('#r-error'),
      screen = $('#repartir-screen'), tk = $('#repartir-ticket'),
      state = [], shared = [], nextId = 1, shareText = '', pdf = null;

  /* ---------- helpers ---------- */
  function el(tag, cls, props, data) {
    var e = document.createElement(tag), k;
    if (cls) e.className = cls;
    for (k in props || {}) { if (k.indexOf('aria-') === 0) e.setAttribute(k, props[k]); else e[k] = props[k]; }
    for (k in data || {}) e.dataset[k] = data[k];
    return e;
  }
  /* Los gastos de cada amigo se reparten entre todos. Un "ítem compartido" tiene quién pagó
     y entre quiénes se reparte (all = todos, también los que se agreguen después). */
  function newItem() { return { name: '', price: '', qty: 1 }; }
  function newFriend() { return { id: nextId++, name: '', items: [newItem()] }; }
  function newShared() { return { name: '', price: '', qty: 1, payer: state.length ? state[0].id : 0, all: true, who: [] }; }
  function label(p, i) { return p.name.trim() || 'Amigo ' + (i + 1); }
  function sub(it) { return Math.max(0, Math.round(parseFloat(it.price) || 0)) * Math.max(0, parseInt(it.qty, 10) || 0); }
  function psub(p) { return p.items.reduce(function (a, it) { return a + sub(it); }, 0); }
  function allIds() { return state.map(function (p) { return p.id; }); }
  function isOn(s, id) { return s.all || s.who.indexOf(id) !== -1; }
  function benef(s) { return state.filter(function (p) { return isOn(s, p.id); }).map(function (p) { return p.id; }); }
  function hasPayer(s) { return state.some(function (p) { return p.id === s.payer; }); }
  function sharedPaid(p) { return shared.reduce(function (a, s) { return a + (s.payer === p.id ? sub(s) : 0); }, 0); }
  /* reparte un monto en pesos enteros entre los ids; los pesos sobrantes rotan entre los amigos */
  function split(total, list, off) {
    var n = list.length, map = {};
    if (!n || !total) return { map: map, off: off };
    var base = Math.floor(total / n), rem = total - base * n;
    list.forEach(function (id, j) { map[id] = base + ((((j - off) % n) + n) % n < rem ? 1 : 0); });
    return { map: map, off: (off + rem) % n };
  }

  /* ---------- cálculo: cuánto le correspondía a cada uno y quién le paga a quién ---------- */
  function compute() {
    var cons = {}, off = 0, allEqual = true, a = 0, b = 0, debtors = [], creditors = [], moves = [], total = 0;
    state.forEach(function (p) { cons[p.id] = 0; });
    function add(r) { off = r.off; Object.keys(r.map).forEach(function (id) { cons[id] += r.map[id]; }); }
    state.forEach(function (p) { p.items.forEach(function (it) { add(split(sub(it), allIds(), off)); }); });
    shared.forEach(function (s) {
      if (!s.all && sub(s) > 0) allEqual = false;
      add(split(sub(s), benef(s), off));
    });
    var people = state.map(function (p, i) {
      var paid = psub(p) + sharedPaid(p), share = cons[p.id], bal = paid - share;
      total += paid;
      if (bal < 0) debtors.push({ i: i, amt: -bal }); else if (bal > 0) creditors.push({ i: i, amt: bal });
      var parts = shared.filter(function (s) { return s.payer === p.id && sub(s) > 0; });
      return { name: label(p, i), items: p.items, parts: parts, paid: paid, share: share, bal: bal };
    });
    function desc(x, y) { return y.amt - x.amt; }
    debtors.sort(desc); creditors.sort(desc);
    while (a < debtors.length && b < creditors.length) {
      var x = Math.min(debtors[a].amt, creditors[b].amt);
      moves.push({ from: debtors[a].i, to: creditors[b].i, amt: x });
      debtors[a].amt -= x; creditors[b].amt -= x;
      if (!debtors[a].amt) a++;
      if (!creditors[b].amt) b++;
    }
    var n = state.length;
    return { n: n, total: total, avg: Math.round(total / n), approx: total % n !== 0, allEqual: allEqual, people: people, moves: moves };
  }

  /* ---------- formulario ---------- */
  function hasData() {
    return $('#r-nombre').value.trim() ||
      state.some(function (p) { return p.name.trim() || p.items.some(function (it) { return it.name.trim() || it.price !== ''; }); }) ||
      shared.some(function (s) { return s.name.trim() || s.price !== ''; });
  }
  function save() {
    if (hasData()) PCStore.save('repartir', { s: state, sh: shared, n: $('#r-nombre').value });
    else PCStore.clear('repartir');
  }
  function refresh() {
    var total = 0, allEqual = true;
    state.forEach(function (p, i) {
      var extra = sharedPaid(p), s = psub(p) + extra, sec = box.children[i];
      total += s;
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
    shared.forEach(function (s) { if (!s.all && sub(s) > 0) allEqual = false; });
    $('#r-total').textContent = clp.format(total);
    $('#r-each').textContent = clp.format(state.length ? Math.round(total / state.length) : 0);
    $('#r-each').closest('.totals__row').hidden = !allEqual;
    save();
  }

  function renderShared() {
    sbox.textContent = '';
    shared.forEach(function (s, i) {
      var li = el('li', 'sitem'), r = el('div', 'item item--plain'), pay = el('label', 'sitem__pay'),
          sel = el('select', 'field__input sitem__select', { 'aria-label': 'Quién pagó' }, { f: 'payer' }),
          who = el('fieldset', 'sitem__who');
      li.dataset.i = i;
      r.appendChild(el('input', 'field__input item__name', { type: 'text', placeholder: 'Ítem compartido', value: s.name, maxLength: 40, 'aria-label': 'Nombre del ítem compartido' }, { f: 'name' }));
      r.appendChild(el('input', 'field__input item__price', { type: 'number', inputMode: 'numeric', min: 0, step: 1, placeholder: '$ precio', value: s.price, 'aria-label': 'Precio' }, { f: 'price' }));
      r.appendChild(el('input', 'field__input item__qty', { type: 'number', inputMode: 'numeric', min: 1, step: 1, value: s.qty, 'aria-label': 'Cantidad' }, { f: 'qty' }));
      r.appendChild(el('span', 'item__sub'));
      r.appendChild(el('button', 'btn btn--ghost item__remove', { type: 'button', textContent: '✕', 'aria-label': 'Borrar ítem compartido' }, { act: 'rm-shared' }));
      state.forEach(function (p, k) {
        sel.appendChild(el('option', '', { value: p.id, textContent: label(p, k), selected: p.id === s.payer }));
      });
      pay.append('Pagó ', sel);
      who.appendChild(el('legend', 'sitem__legend', { textContent: 'Lo comparten:' }));
      state.forEach(function (p, k) {
        var on = isOn(s, p.id), lab = el('label', 'chip' + (on ? ' chip--on' : ''));
        lab.appendChild(el('input', 'chip__box', { type: 'checkbox', checked: on }, { id: p.id }));
        lab.appendChild(el('span', 'chip__text', { textContent: label(p, k) }));
        who.appendChild(lab);
      });
      li.append(r, pay, who);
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
      head.appendChild(el('input', 'field__input person__name', { type: 'text', placeholder: 'Amigo ' + (i + 1), value: p.name, maxLength: 30, 'aria-label': 'Nombre del amigo ' + (i + 1) }));
      head.appendChild(el('button', 'btn btn--ghost person__remove', { type: 'button', textContent: '✕', 'aria-label': 'Eliminar amigo' }, { act: 'rm-person' }));
      p.items.forEach(function (it, j) {
        var li = el('li', 'item'); li.dataset.i = j;
        li.appendChild(el('input', 'field__input item__name', { type: 'text', placeholder: 'Ítem', value: it.name, maxLength: 40, 'aria-label': 'Nombre del ítem' }, { f: 'name' }));
        li.appendChild(el('input', 'field__input item__price', { type: 'number', inputMode: 'numeric', min: 0, step: 1, placeholder: '$ precio', value: it.price, 'aria-label': 'Precio' }, { f: 'price' }));
        li.appendChild(el('input', 'field__input item__qty', { type: 'number', inputMode: 'numeric', min: 1, step: 1, value: it.qty, 'aria-label': 'Cantidad' }, { f: 'qty' }));
        li.appendChild(el('span', 'item__sub'));
        li.appendChild(el('button', 'btn btn--ghost item__remove', { type: 'button', textContent: '✕', 'aria-label': 'Borrar ítem' }, { act: 'rm-item' }));
        list.appendChild(li);
      });
      foot.appendChild(el('button', 'btn btn--ghost', { type: 'button', textContent: '+ Ítem' }, { act: 'add-item' }));
      tot.append('Pagó en total ');
      tot.appendChild(el('strong', 'person__sum'));
      tot.appendChild(el('small', 'person__extra', { hidden: true }));
      foot.appendChild(tot);
      sec.append(head, list, foot);
      box.appendChild(sec);
    });
    renderShared();
  }

  function removeFriend(i) {
    var gone = state.splice(i, 1)[0];
    shared = shared.filter(function (s) { return s.payer !== gone.id; });      // sus gastos compartidos se van con él
    shared.forEach(function (s) {
      if (s.all) return;
      s.who = s.who.filter(function (id) { return id !== gone.id; });
      if (state.every(function (p) { return s.who.indexOf(p.id) !== -1; })) { s.all = true; s.who = []; }
    });
  }

  function openForm(silent) {
    if (!state.length) state = [newFriend(), newFriend()];
    render();
    intro.hidden = true; form.hidden = false; card.classList.add('card--open');
    if (!silent) $('#r-nombre').focus();
  }
  function closeForm() {
    form.hidden = true; intro.hidden = false; card.classList.remove('card--open'); err.textContent = '';
  }

  $('#btn-abrir-r').addEventListener('click', function () { openForm(); });
  $('#btn-cancelar-r').addEventListener('click', function () {
    state = []; shared = []; nextId = 1; form.reset(); PCStore.clear('repartir'); closeForm();
  });
  $('#btn-amigo').addEventListener('click', function () {
    state.push(newFriend()); render();
    box.lastChild.querySelector('.person__name').focus();
  });
  $('#btn-r-compartido').addEventListener('click', function () {
    shared.push(newShared()); renderShared();
    sbox.lastChild.querySelector('.item__name').focus();
  });

  box.addEventListener('input', function (e) {
    var t = e.target, sec = t.closest('.person');
    if (!sec) return;
    var p = state[sec.dataset.p];
    if (t.classList.contains('person__name')) {
      p.name = t.value;
      sbox.querySelectorAll('.chip__box').forEach(function (cb) {         // actualizar nombres en las marcas y en "Pagó"
        var k = state.findIndex(function (q) { return q.id === +cb.dataset.id; });
        if (k >= 0) cb.nextSibling.textContent = label(state[k], k);
      });
      sbox.querySelectorAll('option').forEach(function (op) {
        var k = state.findIndex(function (q) { return q.id === +op.value; });
        if (k >= 0) op.textContent = label(state[k], k);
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
    if (act === 'rm-person') { removeFriend(i); }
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
    if (!li || !t.dataset.f || t.tagName === 'SELECT') return;
    shared[li.dataset.i][t.dataset.f] = t.value; refresh();
  });
  sbox.addEventListener('change', function (e) {
    var t = e.target, li = t.closest('.sitem');
    if (!li) return;
    var s = shared[li.dataset.i];
    if (t.tagName === 'SELECT') { s.payer = +t.value; refresh(); return; }
    if (!t.classList.contains('chip__box')) return;
    var id = +t.dataset.id, cur = benef(s).filter(function (x) { return x !== id; });
    if (t.checked) cur.push(id);
    if (state.every(function (p) { return cur.indexOf(p.id) !== -1; })) { s.all = true; s.who = []; }
    else { s.all = false; s.who = cur; }
    t.closest('.chip').classList.toggle('chip--on', t.checked);
    refresh();
  });
  sbox.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="rm-shared"]');
    if (!b) return;
    shared.splice(+b.closest('.sitem').dataset.i, 1); renderShared();
  });

  $('#r-nombre').addEventListener('input', save);

  /* restaurar el último cálculo (acepta formatos anteriores) */
  var saved = PCStore.load('repartir');
  if (saved && Array.isArray(saved.s) && saved.s.length && saved.s.every(function (p) { return p && Array.isArray(p.items) && p.items.length; })) {
    state = saved.s;
    var mx = 0;
    state.forEach(function (p) { if (typeof p.id === 'number' && p.id > mx) mx = p.id; });
    nextId = mx + 1;
    state.forEach(function (p) { if (typeof p.id !== 'number') p.id = nextId++; });
    var ids = allIds();
    shared = (Array.isArray(saved.sh) ? saved.sh : []).filter(function (s) { return s && typeof s.name === 'string' && Array.isArray(s.who); });
    state.forEach(function (p) {                      // versión anterior: un ítem "solo para algunos" pasa a ser ítem compartido
      var keep = [];
      p.items.forEach(function (it) {
        if (it.all === false && Array.isArray(it.who)) {
          shared.push({ name: it.name || '', price: it.price || '', qty: it.qty || 1, payer: p.id, all: false, who: it.who.slice() });
        } else { keep.push({ name: it.name || '', price: it.price || '', qty: it.qty || 1 }); }
      });
      p.items = keep.length ? keep : [newItem()];
    });
    shared = shared.map(function (s) {
      s.who = s.who.filter(function (id) { return ids.indexOf(id) !== -1; });
      if (ids.indexOf(s.payer) === -1) s.payer = ids[0];
      if (typeof s.all !== 'boolean') s.all = true;
      return s;
    });
    $('#r-nombre').value = saved.n || '';
    openForm(true);
  }

  /* ---------- ticket ---------- */
  function row(dl, dt, dd, mod) {
    var r = el('div', 'ticket__row' + (mod ? ' ticket__row--' + mod : ''));
    r.appendChild(el('dt', '', { textContent: dt }));
    r.appendChild(el('dd', '', { textContent: dd }));
    dl.appendChild(r);
  }

  function buildTicket(c) {
    var nombre = $('#r-nombre').value.trim(), lines = [];
    tk.textContent = '';
    var ttl = el('h2', 'ticket__title', { id: 'repartir-title', tabIndex: -1 });
    ttl.appendChild(PCLogo());
    tk.appendChild(ttl);
    if (nombre) tk.appendChild(el('p', 'ticket__line', { textContent: nombre, style: 'text-align:center;font-weight:700' }));

    var tot = el('dl', 'ticket__rows');
    row(tot, 'Total gastado', clp.format(c.total), 'total');
    if (c.allEqual) row(tot, 'Cada uno debería haber gastado' + (c.approx ? ' (aprox.)' : ''), clp.format(c.avg));
    tk.appendChild(tot);

    c.people.forEach(function (x) {
      var txt = x.name + ': pagó ' + clp.format(x.paid) + ' y su parte era ' + clp.format(x.share) + '. ' +
        (x.bal > 0 ? 'Debe recibir ' + clp.format(x.bal) + '.' : x.bal < 0 ? 'Debe pagar ' + clp.format(-x.bal) + '.' : 'Está al día.');
      tk.appendChild(el('p', 'ticket__pay', { textContent: txt }));
    });

    tk.appendChild(el('h3', 'ticket__sub', { textContent: 'Entonces:' }));
    if (c.moves.length) {
      c.moves.forEach(function (m) {
        var l = c.people[m.from].name + ' debe pagar ' + clp.format(m.amt) + ' a ' + c.people[m.to].name + '.';
        lines.push(l); tk.appendChild(el('p', 'ticket__pay', { textContent: l }));
      });
    } else {
      lines.push('Todos están a mano: no hay deudas.');
      tk.appendChild(el('p', 'ticket__pay', { textContent: lines[0] }));
    }

    c.people.forEach(function (x) {
      tk.appendChild(el('h3', 'ticket__sub', { textContent: x.name }));
      var dl = el('dl', 'ticket__rows');
      x.items.forEach(function (it) {
        if (sub(it) > 0) row(dl, (it.name.trim() || 'Ítem') + ' ' + clp.format(Math.round(parseFloat(it.price))) + ' x ' + (parseInt(it.qty, 10) || 0), clp.format(sub(it)));
      });
      x.parts.forEach(function (s) {
        row(dl, (s.name.trim() || 'Ítem compartido') + ' (' + (s.all ? 'todos' : 'entre ' + benef(s).length) + ')', clp.format(sub(s)));
      });
      row(dl, 'Total', clp.format(x.paid), 'total');
      tk.appendChild(dl);
    });

    tk.appendChild(PCThanks());

    shareText = '¡Paguen cabros!' + (nombre ? ' ' + nombre : '') + '\nTotal gastado: ' + clp.format(c.total) + '\n' + lines.join('\n');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (state.length < 2) { err.textContent = 'Agrega al menos 2 amigos con +Amigo.'; return; }
    for (var j = 0; j < shared.length; j++) {
      var s = shared[j], nm = '«' + (s.name.trim() || 'el ítem compartido') + '»';
      if (sub(s) > 0 && !hasPayer(s)) { err.textContent = 'Indica quién pagó ' + nm + '.'; return; }
      if (sub(s) > 0 && !benef(s).length) { err.textContent = 'Marca quiénes comparten ' + nm + '.'; return; }
    }
    var c = compute();
    if (c.total <= 0) { err.textContent = 'Agrega al menos un gasto con precio.'; return; }
    err.textContent = '';
    buildTicket(c);
    stepForm.hidden = true; screen.hidden = false;
    window.scrollTo(0, 0); $('#repartir-title').focus();
    pdf = PCPdf.prepare(tk);
  });

  $('#r-back').addEventListener('click', function () { screen.hidden = true; stepForm.hidden = false; });
  $('#r-print').addEventListener('click', function () { PCPdf.download(pdf, 'ticket-paguen-cabros'); });
  $('#r-share').addEventListener('click', function () { PCPdf.share(pdf, 'ticket-paguen-cabros', shareText); });
})();
