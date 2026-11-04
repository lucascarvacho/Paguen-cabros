/* PDF del mismo tamaño que el ticket + compartir. Requiere html2canvas y jsPDF (cargados en index.html). */
(function () {
  'use strict';

  function make(node) {
    var p;
    if (!window.html2canvas || !window.jspdf) {
      p = Promise.reject(new Error('Librerías PDF no cargadas'));
    } else {
      node.classList.add('ticket--flat');
      p = window.html2canvas(node, { scale: 2, backgroundColor: '#ffffff' }).then(function (canvas) {
        var w = node.offsetWidth, h = node.offsetHeight;
        var pdf = new window.jspdf.jsPDF({ unit: 'px', format: [w, h], orientation: h >= w ? 'p' : 'l', hotfixes: ['px_scaling'] });
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, w, h);
        return pdf.output('blob');
      });
      p.then(function () { node.classList.remove('ticket--flat'); }, function () { node.classList.remove('ticket--flat'); });
    }
    p.catch(function () {});
    return p;
  }

  function whatsapp(text) {
    var a = document.createElement('a');
    a.href = 'https://wa.me/?text=' + encodeURIComponent(text);
    a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }

  window.PCPdf = {
    prepare: make,

    download: function (p, name) {
      p.then(function (blob) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name + '.pdf';
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      }).catch(function () { window.print(); });
    },

    share: function (p, name, text) {
      var canFiles = window.File && navigator.canShare &&
        navigator.canShare({ files: [new File(['x'], 't.pdf', { type: 'application/pdf' })] });
      if (!canFiles) { whatsapp(text); return; }
      p.then(function (blob) {
        return navigator.share({ files: [new File([blob], name + '.pdf', { type: 'application/pdf' })], text: text });
      }).catch(function (e) { if (!e || e.name !== 'AbortError') whatsapp(text); });
    }
  };
})();
