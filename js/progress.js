/* Xl7 — real transfer progress: one circular ring, true byte counts,
   batch counter, and an honest stall state instead of a fake crawl to 99%. */
(function () {
  'use strict';
  var P = {};
  var host = null, ring = null, pctEl = null, labelEl = null, batchEl = null;
  var hideTimer = null, lastMove = 0, stallTimer = null, currentLabel = '';
  var CIRC = 2 * Math.PI * 15;

  function ensure() {
    if (host) return;
    host = document.createElement('div');
    host.id = 'prog';
    host.className = 'prog hidden';
    host.innerHTML =
      '<div class="prog-card">' +
        '<div class="prog-ring">' +
          '<svg viewBox="0 0 36 36" width="36" height="36">' +
            '<circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="3"/>' +
            '<circle class="prog-arc" cx="18" cy="18" r="15" fill="none" stroke="currentColor" stroke-width="3" ' +
              'stroke-linecap="round" stroke-dasharray="' + CIRC.toFixed(1) + '" stroke-dashoffset="' + CIRC.toFixed(1) + '" ' +
              'transform="rotate(-90 18 18)"/>' +
          '</svg>' +
          '<b class="prog-pct">0%</b>' +
        '</div>' +
        '<div class="prog-text"><span class="prog-label">…</span><span class="prog-batch"></span></div>' +
      '</div>';
    document.body.appendChild(host);
    ring = host.querySelector('.prog-arc');
    pctEl = host.querySelector('.prog-pct');
    labelEl = host.querySelector('.prog-label');
    batchEl = host.querySelector('.prog-batch');
  }

  function paint(pct) {
    var p = Math.max(0, Math.min(100, pct));
    ring.setAttribute('stroke-dashoffset', String(CIRC * (1 - p / 100)));
    pctEl.textContent = Math.round(p) + '%';
  }

  P.begin = function (label) {
    ensure();
    host.classList.remove('hidden', 'stalled', 'done');
    currentLabel = label || '';
    labelEl.textContent = currentLabel;
    paint(0);
    lastMove = Date.now();
    clearTimeout(hideTimer);
    clearInterval(stallTimer);
    stallTimer = setInterval(function () {
      if (Date.now() - lastMove > 4500 && !host.classList.contains('done')) {
        host.classList.add('stalled');
        labelEl.textContent = (currentLabel ? currentLabel + ' · ' : '') + 'متوقف مؤقتًا…';
      }
    }, 900);
  };

  P.set = function (loaded, total, label) {
    ensure();
    if (!total) return;
    lastMove = Date.now();
    host.classList.remove('stalled');
    if (label) { currentLabel = label; labelEl.textContent = label; }
    paint(loaded / total * 100);
  };

  P.batch = function (done, total) {
    ensure();
    if (!total || total < 2) { batchEl.textContent = ''; return; }
    batchEl.textContent = 'وصل ' + done + ' من ' + total + ' · فاضل ' + Math.max(0, total - done);
  };

  P.end = function (msg, bad) {
    ensure();
    clearInterval(stallTimer);
    host.classList.remove('stalled');
    if (bad) {
      host.classList.add('done');
      paint(100);
      labelEl.textContent = msg || 'فشل';
      pctEl.textContent = '!';
      ring.style.stroke = '#ff8b8b';
    } else {
      host.classList.add('done');
      paint(100);
      labelEl.textContent = msg || 'خلص';
      ring.style.stroke = '';
    }
    hideTimer = setTimeout(function () {
      host.classList.add('hidden');
      host.classList.remove('done');
      batchEl.textContent = '';
      ring.style.stroke = '';
    }, 2200);
  };

  /* upload with true byte progress */
  P.upload = function (file, path, onProgress) {
    return new Promise(function (resolve) {
      var cfg = (window.XL7App && window.XL7App.config) || {};
      var sb = window.XL7 && window.XL7.sb;
      var go = function (token) {
        var xhr = new XMLHttpRequest();
        xhr.open('POST', cfg.url + '/storage/v1/object/media/' + path, true);
        xhr.setRequestHeader('Authorization', 'Bearer ' + token);
        xhr.setRequestHeader('apikey', cfg.key);
        xhr.setRequestHeader('x-upsert', 'false');
        xhr.setRequestHeader('cache-control', '3600');
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
        xhr.upload.onprogress = function (e) {
          if (e.lengthComputable && onProgress) onProgress(e.loaded, e.total);
        };
        xhr.onload = function () {
          resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, text: xhr.responseText || '' });
        };
        xhr.onerror = function () { resolve({ ok: false, status: 0, text: 'network' }); };
        xhr.onabort = function () { resolve({ ok: false, status: 0, text: 'abort' }); };
        xhr.send(file);
      };
      if (sb && sb.auth) {
        sb.auth.getSession().then(function (s) {
          go(s.data && s.data.session ? s.data.session.access_token : '');
        }, function () { go(''); });
      } else { go(''); }
    });
  };

  /* download with true byte progress, same ring */
  P.download = async function (url, name, onDone) {
    var res = await fetch(url);
    if (!res.ok) throw new Error('http ' + res.status);
    if (!res.body || typeof res.body.getReader !== 'function') {
      var fallbackBlob = await res.blob();
      P.set(fallbackBlob.size, fallbackBlob.size || 1, 'بنزّل ' + (name || 'ملف'));
      if (onDone) onDone(fallbackBlob, fallbackBlob.size, fallbackBlob.size);
      return { bytes: fallbackBlob.size, total: fallbackBlob.size, blob: fallbackBlob };
    }
    var total = Number(res.headers.get('content-length')) || 0;
    var reader = res.body.getReader();
    var chunks = [], got = 0;
    for (;;) {
      var r = await reader.read();
      if (r.done) break;
      chunks.push(r.value);
      got += r.value.length;
      P.set(got, total || got, 'بنزّل ' + (name || 'ملف'));
    }
    var blob = new Blob(chunks, { type: res.headers.get('content-type') || 'application/octet-stream' });
    if (onDone) onDone(blob, got, total);
    return { bytes: got, total: total, blob: blob };
  };

  window.XL7Progress = P;
})();
