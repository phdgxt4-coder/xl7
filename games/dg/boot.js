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
    var seat = null, seats = {}, myName = '';
    try {
      var sess = await sb.auth.getSession();
      if (sess && sess.data && sess.data.session) {
        var me = await sb.rpc('my_seat');
        seat = me && me.data;
        var mem = await sb.rpc('members');
        var list = Array.isArray(mem.data) ? mem.data : [];
        list.forEach(function (m) {
          if (m && m.name) { seats[m.seat] = m.name; if (m.seat === seat) myName = m.name; }
        });
      }
    } catch (e) {}
    if (!seat && window.parent && window.parent !== window && window.parent.XL7) {
      try {
        var p = window.parent.XL7;
        seat = p.seat || 1;
        myName = p.name || ('لاعب ' + seat);
        (p.members || []).forEach(function (m) {
          if (m && m.name) seats[m.seat] = m.name;
        });
        if (!seats[seat]) seats[seat] = myName;
      } catch (e) {}
    }
    if (!seat) { fail('افتح الموقع وسجّل دخولك الأول عشان تلعب مع صاحبك.'); return; }
    /* اللعبة للاتنين بس: من غير مقعدين مسجلين مفيش لعب */
    var taken = 0;
    Object.keys(seats || {}).forEach(function (k) { if (seats[k]) taken++; });
    if (taken < 2) {
      fail('اللعبة دي محتاجة اتنين. المقعد التاني لسه فاضي — يستنى صاحبك يسجّل مقعده وبعدها العبوا مع بعض.');
      return;
    }
    window.XL7_SEATS = seats;
    window.XL7_ME = { seat: seat, name: myName || ('لاعب ' + seat) };
    var b = document.getElementById('dgBoot');
    if (b) b.classList.add('hidden');
    if (window.WaslaDraw && window.WaslaDraw.open) {
      /* الغرفة بتتفتح لما اللاعب يختار «العب مع أصحابك»، مش قبل كده،
         عشان وضع الفردي ما يتلخبطش بجولة شبكة بتفتح لوحدها */
      await window.WaslaDraw.open();
    } else {
      fail('اللعبة مش حملت، جرّب تقفل وتفتح.');
    }
  })();
})();
