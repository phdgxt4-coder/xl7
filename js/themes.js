/* Xl7 — theme engine.
   A wallpaper is a theme: it owns the backdrop, the bubbles, the send button,
   the header, the decorations and the type. Presets are hand-made; any photo
   gets a theme derived from its own colours. */
(function () {
  'use strict';

  var T = {};

  /* ---------- hand-made themes ---------- */
  T.list = [
    {
      id: 'midnight', name: 'ليل', hint: 'نيلي وذهبي',
      wall: 'radial-gradient(120% 90% at 80% -10%, #1b2340 0%, #0b0e18 55%, #06070c 100%)',
      ink: '#f1ece1', inkDim: 'rgba(241,236,225,.55)',
      headBg: 'rgba(12,15,25,.55)', headBorder: 'rgba(255,255,255,.09)', logo: '#e6c37a',
      meBg: 'linear-gradient(140deg,#e9c983,#c9a25a)', meFg: '#141018', meBorder: '1px solid rgba(255,255,255,.14)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 6px 18px -8px rgba(230,195,122,.55)',
      themBg: 'rgba(255,255,255,.075)', themFg: '#eee9df', themBorder: '1px solid rgba(255,255,255,.10)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#f0d493,#c9a25a)', sendFg: '#161018',
      sendShadow: '0 8px 20px -6px rgba(230,195,122,.6)',
      compBg: 'rgba(10,13,21,.62)', compBorder: '1px solid rgba(255,255,255,.10)', compRadius: '26px',
      chipBg: 'rgba(8,10,16,.55)', chipFg: 'rgba(241,236,225,.6)',
      deco: 'stars', decoTint: 'rgba(230,195,122,.65)', weight: 500
    },
    {
      id: 'sand', name: 'رمل', hint: 'دافئ وترابي',
      wall: 'linear-gradient(170deg,#f4e3c8 0%,#e8cda4 42%,#d9b183 100%)',
      ink: '#3a2a1b', inkDim: 'rgba(58,42,27,.55)',
      headBg: 'rgba(255,250,240,.62)', headBorder: 'rgba(120,80,40,.14)', logo: '#8a5a2b',
      meBg: 'linear-gradient(140deg,#a8562f,#7d3c1d)', meFg: '#fff4e6', meBorder: '1px solid rgba(255,255,255,.18)',
      meRadius: '16px 16px 4px 16px', meShadow: '0 6px 16px -8px rgba(125,60,29,.6)',
      themBg: 'rgba(255,255,255,.72)', themFg: '#3a2a1b', themBorder: '1px solid rgba(120,80,40,.16)',
      themRadius: '16px 16px 16px 4px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#b9603a,#8a4423)', sendFg: '#fff6ec',
      sendShadow: '0 8px 18px -8px rgba(138,68,35,.7)',
      compBg: 'rgba(255,251,244,.78)', compBorder: '1px solid rgba(120,80,40,.18)', compRadius: '24px',
      chipBg: 'rgba(255,255,255,.6)', chipFg: 'rgba(58,42,27,.55)',
      deco: 'bokeh', decoTint: 'rgba(255,214,150,.55)', weight: 500
    },
    {
      id: 'forest', name: 'غابة', hint: 'أخضر عميق',
      wall: 'radial-gradient(110% 80% at 20% 0%, #16382c 0%, #0c231c 55%, #071310 100%)',
      ink: '#e6f2e6', inkDim: 'rgba(230,242,230,.55)',
      headBg: 'rgba(10,28,22,.6)', headBorder: 'rgba(180,230,190,.12)', logo: '#a9d8a0',
      meBg: 'linear-gradient(140deg,#8fd08a,#4e9a5b)', meFg: '#0a1a12', meBorder: '1px solid rgba(255,255,255,.16)',
      meRadius: '22px 22px 8px 22px', meShadow: '0 8px 20px -10px rgba(120,200,130,.6)',
      themBg: 'rgba(210,240,215,.09)', themFg: '#e6f2e6', themBorder: '1px solid rgba(180,230,190,.14)',
      themRadius: '22px 22px 22px 8px',
      sendShape: 'squircle', sendBg: 'linear-gradient(140deg,#9ada93,#4f9b5c)', sendFg: '#0a1a12',
      sendShadow: '0 8px 22px -8px rgba(110,190,120,.7)',
      compBg: 'rgba(8,26,20,.66)', compBorder: '1px solid rgba(180,230,190,.14)', compRadius: '20px',
      chipBg: 'rgba(6,20,15,.5)', chipFg: 'rgba(230,242,230,.6)',
      deco: 'leaves', decoTint: 'rgba(150,220,160,.5)', weight: 500
    },
    {
      id: 'rose', name: 'ورد', hint: 'وردي ناعم',
      wall: 'linear-gradient(165deg,#fde6ea 0%,#f7ccd6 45%,#eeb0c1 100%)',
      ink: '#4a2233', inkDim: 'rgba(74,34,51,.55)',
      headBg: 'rgba(255,247,249,.66)', headBorder: 'rgba(180,90,120,.16)', logo: '#a8425f',
      meBg: 'linear-gradient(140deg,#e0628a,#b83f63)', meFg: '#fff5f7', meBorder: '1px solid rgba(255,255,255,.3)',
      meRadius: '24px 24px 10px 24px', meShadow: '0 8px 20px -10px rgba(184,63,99,.55)',
      themBg: 'rgba(255,255,255,.8)', themFg: '#4a2233', themBorder: '1px solid rgba(180,90,120,.18)',
      themRadius: '24px 24px 24px 10px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#f28aa6,#c04a6d)', sendFg: '#fff',
      sendShadow: '0 10px 24px -8px rgba(192,74,109,.65)',
      compBg: 'rgba(255,250,252,.82)', compBorder: '1px solid rgba(180,90,120,.2)', compRadius: '28px',
      chipBg: 'rgba(255,255,255,.7)', chipFg: 'rgba(74,34,51,.55)',
      deco: 'petals', decoTint: 'rgba(240,150,175,.6)', weight: 500
    },
    {
      id: 'ink', name: 'حبر', hint: 'ورق وأسود',
      wall: 'linear-gradient(180deg,#f6f3ec 0%,#efe9dd 100%)',
      ink: '#15130f', inkDim: 'rgba(21,19,15,.5)',
      headBg: 'rgba(255,255,255,.7)', headBorder: 'rgba(0,0,0,.1)', logo: '#15130f',
      meBg: '#15130f', meFg: '#f8f5ee', meBorder: '1px solid rgba(0,0,0,.2)',
      meRadius: '8px 8px 2px 8px', meShadow: '0 4px 12px -8px rgba(0,0,0,.5)',
      themBg: 'rgba(255,255,255,.85)', themFg: '#15130f', themBorder: '1px solid rgba(0,0,0,.12)',
      themRadius: '8px 8px 8px 2px',
      sendShape: 'rect', sendBg: '#15130f', sendFg: '#f8f5ee',
      sendShadow: '0 6px 16px -8px rgba(0,0,0,.6)',
      compBg: 'rgba(255,255,255,.85)', compBorder: '1px solid rgba(0,0,0,.14)', compRadius: '12px',
      chipBg: 'rgba(0,0,0,.06)', chipFg: 'rgba(21,19,15,.5)',
      deco: 'grain', decoTint: 'rgba(0,0,0,.05)', weight: 450
    },
    {
      id: 'neon', name: 'نيون', hint: 'أسود وفوسفوري',
      wall: 'radial-gradient(100% 80% at 50% 120%, #1a0b2e 0%, #08060f 60%, #050409 100%)',
      ink: '#eaf6ff', inkDim: 'rgba(234,246,255,.5)',
      headBg: 'rgba(10,8,20,.6)', headBorder: 'rgba(120,220,255,.2)', logo: '#67e8f9',
      meBg: 'linear-gradient(140deg,#22d3ee,#a855f7)', meFg: '#06060c', meBorder: '1px solid rgba(160,240,255,.5)',
      meRadius: '18px 18px 4px 18px', meShadow: '0 0 22px -4px rgba(34,211,238,.65)',
      themBg: 'rgba(120,220,255,.08)', themFg: '#eaf6ff', themBorder: '1px solid rgba(120,220,255,.22)',
      themRadius: '18px 18px 18px 4px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#22d3ee,#a855f7)', sendFg: '#06060c',
      sendShadow: '0 0 26px -4px rgba(168,85,247,.75)',
      compBg: 'rgba(8,6,16,.7)', compBorder: '1px solid rgba(120,220,255,.22)', compRadius: '22px',
      chipBg: 'rgba(6,6,14,.6)', chipFg: 'rgba(234,246,255,.55)',
      deco: 'grid', decoTint: 'rgba(103,232,249,.16)', weight: 500
    },
    {
      id: 'sea', name: 'بحر', hint: 'تركوازي',
      wall: 'linear-gradient(180deg,#0e3b4a 0%,#0a5566 40%,#0b2a36 100%)',
      ink: '#e8fbff', inkDim: 'rgba(232,251,255,.55)',
      headBg: 'rgba(8,40,50,.55)', headBorder: 'rgba(150,240,255,.16)', logo: '#8ee6f5',
      meBg: 'rgba(190,245,255,.92)', meFg: '#06303c', meBorder: '1px solid rgba(255,255,255,.5)',
      meRadius: '22px 22px 8px 22px', meShadow: '0 8px 20px -10px rgba(140,230,245,.6)',
      themBg: 'rgba(180,240,255,.12)', themFg: '#e8fbff', themBorder: '1px solid rgba(150,240,255,.2)',
      themRadius: '22px 22px 22px 8px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#b8f2ff,#54c7de)', sendFg: '#06303c',
      sendShadow: '0 10px 24px -8px rgba(120,220,240,.7)',
      compBg: 'rgba(6,36,46,.62)', compBorder: '1px solid rgba(150,240,255,.2)', compRadius: '26px',
      chipBg: 'rgba(4,28,36,.5)', chipFg: 'rgba(232,251,255,.55)',
      deco: 'waves', decoTint: 'rgba(140,230,245,.35)', weight: 500
    }
  ];

  T.byId = function (id) {
    for (var i = 0; i < T.list.length; i++) if (T.list[i].id === id) return T.list[i];
    return T.list[0];
  };

  /* ---------- decorations ---------- */
  function stars(tint) {
    var s = '', i;
    for (i = 0; i < 26; i++) {
      var x = (i * 37 + 11) % 100, y = (i * 61 + 7) % 100, sz = 1 + (i % 3);
      s += '<i class="d d-star" style="left:' + x + '%;top:' + y + '%;width:' + sz + 'px;height:' + sz +
        'px;animation-delay:' + ((i % 9) * 0.5).toFixed(1) + 's;background:' + tint + '"></i>';
    }
    return s;
  }
  function bokeh(tint) {
    var s = '', i;
    for (i = 0; i < 8; i++) {
      var sz = 60 + (i * 37) % 120;
      s += '<i class="d d-bokeh" style="left:' + ((i * 43) % 90) + '%;top:' + ((i * 29) % 85) +
        '%;width:' + sz + 'px;height:' + sz + 'px;background:radial-gradient(circle,' + tint +
        ',transparent 70%);animation-delay:' + (i * 1.7).toFixed(1) + 's"></i>';
    }
    return s;
  }
  function petals(tint) {
    var s = '', i;
    for (i = 0; i < 12; i++) {
      s += '<i class="d d-petal" style="left:' + ((i * 53) % 96) + '%;top:' + ((i * 31) % 90) +
        '%;background:' + tint + ';animation-delay:' + (i * 1.3).toFixed(1) + 's;animation-duration:' +
        (11 + (i % 5) * 2) + 's;transform:rotate(' + (i * 37) + 'deg)"></i>';
    }
    return s;
  }
  function leaves(tint) {
    var s = '', i;
    var leaf = "M8 0C8 0 16 8 8 18C0 8 8 0 8 0Z";
    for (i = 0; i < 10; i++) {
      s += '<i class="d d-leaf" style="left:' + ((i * 47) % 94) + '%;top:' + ((i * 33) % 88) +
        '%;animation-delay:' + (i * 1.6).toFixed(1) + 's;animation-duration:' + (14 + (i % 4) * 3) + 's">' +
        '<svg viewBox="0 0 16 18" width="16" height="18"><path d="' + leaf + '" fill="' + tint + '"/></svg></i>';
    }
    return s;
  }
  function waves(tint) {
    return '<svg class="d-waves" viewBox="0 0 400 120" preserveAspectRatio="none">' +
      '<path d="M0 60 Q50 30 100 60 T200 60 T300 60 T400 60 V120 H0Z" fill="' + tint + '" opacity=".55"/>' +
      '<path d="M0 80 Q50 50 100 80 T200 80 T300 80 T400 80 V120 H0Z" fill="' + tint + '" opacity=".35"/></svg>' +
      '<svg class="d-waves d-waves2" viewBox="0 0 400 120" preserveAspectRatio="none">' +
      '<path d="M0 70 Q50 45 100 70 T200 70 T300 70 T400 70 V120 H0Z" fill="' + tint + '" opacity=".25"/></svg>';
  }
  function grid(tint) {
    return '<i class="d d-grid" style="background-image:linear-gradient(' + tint + ' 1px,transparent 1px),linear-gradient(90deg,' +
      tint + ' 1px,transparent 1px)"></i>';
  }
  function grain(tint) {
    return '<i class="d d-grain" style="opacity:1"></i>';
  }

  T.deco = function (kind, tint) {
    switch (kind) {
      case 'stars': return stars(tint);
      case 'bokeh': return bokeh(tint);
      case 'petals': return petals(tint);
      case 'leaves': return leaves(tint);
      case 'waves': return waves(tint);
      case 'grid': return grid(tint);
      case 'grain': return grain(tint);
      default: return '';
    }
  };

  /* ---------- apply ---------- */
  var SHAPES = {
    circle: 'border-radius:50%;width:52px;height:52px;',
    pill: 'border-radius:26px;width:64px;height:48px;',
    squircle: 'border-radius:18px;width:52px;height:52px;',
    rect: 'border-radius:12px;width:60px;height:46px;'
  };

  T.apply = function (t) {
    var chat = document.getElementById('chat');
    var box = document.getElementById('messages');
    var root = document.documentElement;
    if (!chat) return;
    var vars = {
      '--ink': t.ink, '--ink-dim': t.inkDim,
      '--head-bg': t.headBg, '--head-border': t.headBorder, '--logo': t.logo,
      '--me-bg': t.meBg, '--me-fg': t.meFg, '--me-border': t.meBorder, '--me-radius': t.meRadius,
      '--me-shadow': t.meShadow || 'none',
      '--them-bg': t.themBg, '--them-fg': t.themFg, '--them-border': t.themBorder, '--them-radius': t.themRadius,
      '--send-bg': t.sendBg, '--send-fg': t.sendFg, '--send-shadow': t.sendShadow || 'none',
      '--comp-bg': t.compBg, '--comp-border': t.compBorder, '--comp-radius': t.compRadius,
      '--chip-bg': t.chipBg, '--chip-fg': t.chipFg,
      '--wall': t.wall, '--bubble-weight': String(t.weight || 500)
    };
    for (var k in vars) if (vars.hasOwnProperty(k)) root.style.setProperty(k, vars[k]);
    chat.setAttribute('data-theme', t.id || 'photo');
    chat.setAttribute('data-send', t.sendShape || 'circle');
    var send = document.getElementById('btn-send');
    if (send) send.setAttribute('style', SHAPES[t.sendShape] || SHAPES.circle);
    var deco = document.getElementById('deco');
    if (deco) deco.innerHTML = T.deco(t.deco, t.decoTint || 'rgba(255,255,255,.4)');
    if (box) {
      box.style.backgroundImage = '';
      box.style.backgroundColor = 'transparent';
    }
  };

  /* ---------- automatic theme from a photo ---------- */
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
    var d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }

  T.autoFromImage = function (img) {
    var c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    var x = c.getContext('2d');
    x.drawImage(img, 0, 0, 32, 32);
    var d = x.getImageData(0, 0, 32, 32).data;
    var n = 0, sr = 0, sg = 0, sb = 0, lum = 0;
    var hs = [], ss = [], ls = [];
    for (var i = 0; i < d.length; i += 4) {
      var r = d[i], g = d[i + 1], b = d[i + 2];
      sr += r; sg += g; sb += b;
      lum += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      var hsl = rgb2hsl(r, g, b);
      hs.push(hsl[0]); ss.push(hsl[1]); ls.push(hsl[2]);
      n++;
    }
    sr = sr / n; sg = sg / n; sb = sb / n;
    var L = lum / n;
    // dominant hue among the more saturated pixels
    var buckets = {}, bestH = 220, bestW = -1;
    for (i = 0; i < hs.length; i++) {
      if (ss[i] < 0.18) continue;
      var k = Math.round(hs[i] / 20) * 20 % 360;
      buckets[k] = (buckets[k] || 0) + ss[i];
      if (buckets[k] > bestW) { bestW = buckets[k]; bestH = k; }
    }
    var satAvg = 0;
    for (i = 0; i < ss.length; i++) satAvg += ss[i];
    satAvg /= ss.length;

    var dark = L < 0.55;
    var accent = 'hsl(' + bestH + ',' + Math.round(Math.min(78, Math.max(38, satAvg * 130))) + '%,' +
      (dark ? 62 : 44) + '%)';
    var accent2 = 'hsl(' + ((bestH + 24) % 360) + ',' + Math.round(Math.min(80, Math.max(40, satAvg * 120))) + '%,' +
      (dark ? 52 : 36) + '%)';
    var ink = dark ? '#f6f3ec' : '#171512';
    var inkDim = dark ? 'rgba(246,243,236,.6)' : 'rgba(23,21,18,.55)';
    var themBg = dark ? 'rgba(255,255,255,.085)' : 'rgba(255,255,255,.72)';
    var themFg = dark ? '#f2efe7' : '#171512';
    var veil = dark ? 'rgba(6,7,11,.52)' : 'rgba(255,255,255,.42)';
    var deco = satAvg < 0.14 ? 'grain'
      : bestH < 60 || bestH >= 330 ? 'bokeh'
      : bestH < 160 ? 'leaves'
      : bestH < 260 ? 'stars' : 'petals';
    var tint = 'hsla(' + bestH + ',' + Math.round(Math.min(80, Math.max(35, satAvg * 120))) + '%,' +
      (dark ? 72 : 46) + '%,.5)';

    return {
      id: 'photo', name: 'صورتي', hint: 'ثيم من صورتك',
      wall: veil,
      ink: ink, inkDim: inkDim,
      headBg: dark ? 'rgba(8,9,14,.5)' : 'rgba(255,255,255,.6)',
      headBorder: dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.08)',
      logo: accent,
      meBg: 'linear-gradient(140deg,' + accent + ',' + accent2 + ')',
      meFg: dark ? '#0d0b10' : '#fff',
      meBorder: '1px solid rgba(255,255,255,.18)',
      meRadius: '22px 22px 8px 22px',
      meShadow: '0 8px 22px -10px ' + accent,
      themBg: themBg, themFg: themFg,
      themBorder: dark ? '1px solid rgba(255,255,255,.12)' : '1px solid rgba(0,0,0,.1)',
      themRadius: '22px 22px 22px 8px',
      sendShape: 'circle',
      sendBg: 'linear-gradient(140deg,' + accent + ',' + accent2 + ')',
      sendFg: dark ? '#0d0b10' : '#fff',
      sendShadow: '0 10px 24px -8px ' + accent,
      compBg: dark ? 'rgba(8,10,16,.62)' : 'rgba(255,255,255,.78)',
      compBorder: dark ? '1px solid rgba(255,255,255,.12)' : '1px solid rgba(0,0,0,.1)',
      compRadius: '26px',
      chipBg: dark ? 'rgba(6,7,12,.5)' : 'rgba(255,255,255,.7)',
      chipFg: inkDim,
      deco: deco, decoTint: tint, weight: 500,
      auto: true, sample: { h: bestH, s: Math.round(satAvg * 100), l: Math.round(L * 100) }
    };
  };

  T.autoFromFile = function (file) {
    return new Promise(function (res) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { try { res(T.autoFromImage(img)); } catch (e) { res(null); } finally { URL.revokeObjectURL(url); } };
      img.onerror = function () { URL.revokeObjectURL(url); res(null); };
      img.src = url;
    });
  };

  window.XL7Themes = T;
})();
