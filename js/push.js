/* Xl7 — Web Push client: service worker, permission at the right moment,
   subscription saved per seat. Honest about platforms that cannot do it. */
(function () {
  'use strict';
  var U = {};

  function supported() {
    return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  }

  function b64ToU8(base64) {
    var pad = '='.repeat((4 - base64.length % 4) % 4);
    var s = (base64 + pad).replace(/-/g, '+').replace(/_/g, '/');
    var raw = atob(s);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function u8ToB64(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  U.state = function () {
    if (!supported()) return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied';
    return 'ask';
  };

  U.isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  U.standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  U.enable = async function (S) {
    if (!supported()) return { ok: false, error: 'unsupported' };
    if (U.isIOS && !U.standalone) return { ok: false, error: 'ios_needs_home' };
    try {
      var perm = await Notification.requestPermission();
      if (perm !== 'granted') return { ok: false, error: perm };
      var reg = await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      var cfg = await S.sb.rpc('push_public');
      var key = cfg.data && cfg.data.key;
      if (!key) return { ok: false, error: 'no_vapid' };
      var sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: b64ToU8(key)
        });
      }
      var j = sub && sub.toJSON ? sub.toJSON() : null;
      if (!j || !j.endpoint || !j.keys || !j.keys.p256dh || !j.keys.auth) {
        return { ok: false, error: 'bad_sub' };
      }
      var r = await S.sb.rpc('push_sub', {
        p_endpoint: j.endpoint,
        p_p256dh: j.keys.p256dh,
        p_auth: j.keys.auth,
        p_ua: navigator.userAgent.slice(0, 180)
      });
      if (r.error) return { ok: false, error: 'save_failed' };
      try { localStorage.setItem('xl7.push', '1'); } catch (e) {}
      return { ok: true };
    } catch (e) {
      return { ok: false, error: 'push_error' };
    }
  };

  U.maybeAsk = function (S) {
    if (!supported() || Notification.permission !== 'default') return;
    if (localStorage.getItem('xl7.push.asked')) return;
    if (localStorage.getItem('xl7.msgs') && Number(localStorage.getItem('xl7.msgs')) >= 1) {
      localStorage.setItem('xl7.push.asked', '1');
      var bar = document.getElementById('push-bar');
      if (bar) bar.classList.remove('hidden');
    }
  };

  U.wire = function (S) {
    var bar = document.getElementById('push-bar');
    if (bar) {
      var yes = document.getElementById('push-yes'), no = document.getElementById('push-no');
      if (yes) yes.addEventListener('click', async function () {
        bar.classList.add('hidden');
        var r = await U.enable(S);
        if (!r.ok && window.XL7App) {
          window.XL7App.toast(r.error === 'ios_needs_home'
            ? 'على الآيفون: ضيف الموقع للشاشة الرئيسية الأول'
            : r.error === 'no_vapid' ? 'الإشعارات مش متظبطة على السيرفر لسه' : 'مش قادر أفعّل الإشعارات');
        } else if (r.ok && window.XL7App) {
          window.XL7App.toast('الإشعارات اتفعّلت');
        }
      });
      if (no) no.addEventListener('click', function () {
        try { localStorage.setItem('xl7.push.asked', '1'); } catch (e) {}
        bar.classList.add('hidden');
      });
    }
  };

  window.XL7Push = U;
})();
