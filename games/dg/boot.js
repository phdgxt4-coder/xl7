/* Xl7 boot: identity from the app's session, then hand over to Wasla's draw client. */
(function () {
  'use strict';
  var URL_ = 'https://tmxvjezrydvuncpgeidg.supabase.co';
  var KEY_ = 'sb_publishable_q_WmOkLkw02VO1jkmECnjA_uFIbsbD6';
  window.XL7_SB_CONFIG = { url: URL_, key: KEY_, options: { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } } };

  var sb = window.supabase.createClient(URL_, KEY_, window.XL7_SB_CONFIG.options);

  function fail(msg) {
    var d = document.getElementById('dgBoot');
    if (d) { d.textContent = msg; d.classList.remove('hidden'); }
  }

  (async function () {
    var sess = await sb.auth.getSession();
    if (!sess || !sess.data || !sess.data.session) { fail('افتح الموقع وسجّل دخولك الأول.'); return; }
    var me = await sb.rpc('my_seat');
    var seat = me && me.data;
    if (!seat) { fail('محتاج تكون واخد مقعد في الشات.'); return; }
    var mem = await sb.rpc('members');
    var list = Array.isArray(mem.data) ? mem.data : [];
    var seats = {}, myName = '';
    list.forEach(function (m) {
      if (m && m.name) { seats[m.seat] = m.name; if (m.seat === seat) myName = m.name; }
    });
    window.XL7_SEATS = seats;
    window.XL7_ME = { seat: seat, name: myName || ('لاعب ' + seat) };
    var b = document.getElementById('dgBoot');
    if (b) b.classList.add('hidden');
    if (window.WaslaDraw && window.WaslaDraw.open) {
      await window.WaslaDraw.open();
      window.WaslaDgNet.open();
    } else {
      fail('اللعبة مش حملت، جرّب تقفل وتفتح.');
    }
  })();
})();
