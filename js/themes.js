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
      id: 'midnight', name: 'ليل', hint: 'هادي ونيلي',
      wall: 'radial-gradient(120% 90% at 80% -10%, #161d33 0%, #0b0e18 55%, #06070c 100%)',
      ink: '#f1ece1', inkDim: 'rgba(241,236,225,.62)',
      headBg: 'rgba(12,15,25,.48)', headBorder: 'rgba(255,255,255,.08)', logo: '#e6c37a',
      meBg: 'rgba(255,255,255,.11)', meFg: '#f6f2ea', meBorder: '1px solid rgba(230,195,122,.34)',
      meRadius: '18px 18px 6px 18px', meShadow: 'none',
      themBg: 'rgba(255,255,255,.055)', themFg: '#ece7dd', themBorder: '1px solid rgba(255,255,255,.07)',
      themRadius: '18px 18px 18px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#f0d493,#c9a25a)', sendFg: '#161018',
      sendShadow: '0 6px 16px -10px rgba(230,195,122,.5)',
      compBg: 'rgba(10,13,21,.58)', compBorder: '1px solid rgba(255,255,255,.09)', compRadius: '24px',
      chipBg: 'rgba(8,10,16,.45)', chipFg: 'rgba(241,236,225,.66)',
      deco: 'none', decoTint: 'rgba(230,195,122,.3)', weight: 450
    },
    {
      id: 'sand', name: 'رمل', hint: 'دافئ وترابي',
      wall: 'linear-gradient(170deg,#f4e3c8 0%,#e8cda4 42%,#d9b183 100%)',
      ink: '#3a2a1b', inkDim: 'rgba(58,42,27,.76)',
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
      meBg: 'linear-gradient(140deg,#c23a63,#8d2245)', meFg: '#fff5f7', meBorder: '1px solid rgba(255,255,255,.3)',
      meRadius: '24px 24px 10px 24px', meShadow: '0 8px 20px -10px rgba(184,63,99,.55)',
      themBg: 'rgba(255,255,255,.8)', themFg: '#4a2233', themBorder: '1px solid rgba(180,90,120,.18)',
      themRadius: '24px 24px 24px 10px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#d95a7f,#a33257)', sendFg: '#fff',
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
      meBg: 'linear-gradient(140deg,#10b3d1,#8b3ff0)', meFg: '#04040a', meBorder: '1px solid rgba(160,240,255,.5)',
      meRadius: '18px 18px 4px 18px', meShadow: '0 0 22px -4px rgba(34,211,238,.65)',
      themBg: 'rgba(120,220,255,.08)', themFg: '#eaf6ff', themBorder: '1px solid rgba(120,220,255,.22)',
      themRadius: '18px 18px 18px 4px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#10b3d1,#8b3ff0)', sendFg: '#06060c',
      sendShadow: '0 0 26px -4px rgba(168,85,247,.75)',
      compBg: 'rgba(8,6,16,.7)', compBorder: '1px solid rgba(120,220,255,.22)', compRadius: '22px',
      chipBg: 'rgba(6,6,14,.6)', chipFg: 'rgba(234,246,255,.55)',
      deco: 'grid', decoTint: 'rgba(103,232,249,.16)', weight: 500
    },
    {
      id: 'sea', name: 'بحر', hint: 'تركوازي',
      wall: 'linear-gradient(180deg,#0e3b4a 0%,#0a5566 40%,#0b2a36 100%)',
      ink: '#f4feff', inkDim: 'rgba(244,254,255,.66)',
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
    },
    {
      id: 'paper', name: 'ورق', hint: 'دفتر وقلم',
      wall: 'linear-gradient(180deg,#fbf8f1 0%,#f4efe3 60%,#ece5d5 100%)',
      ink: '#2b2b33', inkDim: 'rgba(43,43,51,.58)',
      headBg: 'rgba(255,255,255,.72)', headBorder: '1px solid rgba(0,0,0,.09)', logo: '#2f6f6a',
      meBg: '#2f6f6a', meFg: '#f6fbfa', meBorder: '1px solid rgba(0,0,0,.12)',
      meRadius: '14px 14px 4px 14px', meShadow: '0 6px 14px -10px rgba(47,111,106,.7)',
      themBg: '#fffdf8', themFg: '#2b2b33', themBorder: '1px solid rgba(0,0,0,.11)',
      themRadius: '14px 14px 14px 4px',
      sendShape: 'rect', sendBg: '#2f6f6a', sendFg: '#f6fbfa',
      sendShadow: '0 6px 14px -8px rgba(47,111,106,.6)',
      compBg: 'rgba(255,255,255,.92)', compBorder: '1px solid rgba(0,0,0,.13)', compRadius: '10px',
      chipBg: 'rgba(0,0,0,.05)', chipFg: 'rgba(43,43,51,.55)',
      deco: 'lines', decoTint: 'rgba(47,111,106,.16)', weight: 450,
      font: "'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif"
    },
    {
      id: 'terminal', name: 'ترمينال', hint: 'شاشة خضرا',
      wall: 'linear-gradient(180deg,#040a06 0%,#020604 100%)',
      ink: '#b8ffc6', inkDim: 'rgba(184,255,198,.6)',
      headBg: 'rgba(3,9,5,.86)', headBorder: '1px solid rgba(110,255,150,.24)', logo: '#4dff88',
      meBg: 'rgba(77,255,136,.14)', meFg: '#dcffe6', meBorder: '1px solid rgba(77,255,136,.5)',
      meRadius: '2px', meShadow: 'none',
      themBg: 'rgba(0,0,0,.42)', themFg: '#b8ffc6', themBorder: '1px solid rgba(110,255,150,.2)',
      themRadius: '2px',
      sendShape: 'rect', sendBg: '#4dff88', sendFg: '#04140a',
      sendShadow: '0 0 18px -6px rgba(77,255,136,.8)',
      compBg: 'rgba(2,9,4,.92)', compBorder: '1px solid rgba(110,255,150,.28)', compRadius: '3px',
      chipBg: 'rgba(0,0,0,.5)', chipFg: 'rgba(184,255,198,.6)',
      deco: 'scan', decoTint: 'rgba(77,255,136,.07)', weight: 400,
      font: "ui-monospace,'SFMono-Regular',Menlo,Consolas,monospace"
    },
    {
      id: 'brutal', name: 'بوتقة', hint: 'جرافيك صريح',
      wall: 'linear-gradient(160deg,#f5f0e2 0%,#efe8d6 100%)',
      ink: '#12100c', inkDim: 'rgba(18,16,12,.62)',
      headBg: '#ffe14d', headBorder: '2px solid #12100c', logo: '#12100c',
      meBg: '#12100c', meFg: '#fff8e1', meBorder: '2px solid #12100c',
      meRadius: '4px', meShadow: '4px 4px 0 #ffe14d',
      themBg: '#ffffff', themFg: '#12100c', themBorder: '2px solid #12100c',
      themRadius: '4px',
      sendShape: 'rect', sendBg: '#ff5d3b', sendFg: '#12100c',
      sendShadow: '4px 4px 0 #12100c',
      compBg: '#ffffff', compBorder: '2px solid #12100c', compRadius: '6px',
      chipBg: 'rgba(18,16,12,.08)', chipFg: 'rgba(18,16,12,.62)',
      deco: 'dots', decoTint: 'rgba(18,16,12,.16)', weight: 600
    },
    {
      id: 'aurora', name: 'شفق زجاجي', hint: 'زجاج وألوان الشمال',
      wall: 'linear-gradient(165deg,#04101d 0%,#07233a 38%,#0b1a2e 62%,#050a14 100%)',
      ink: '#eafcff', inkDim: 'rgba(234,252,255,.55)',
      headBg: 'rgba(7,22,36,.42)', headBorder: '1px solid rgba(140,255,235,.16)', logo: '#7dfcd8',
      meBg: 'rgba(125,252,216,.13)', meFg: '#effffa', meBorder: '1px solid rgba(125,252,216,.32)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 0 24px -8px rgba(125,252,216,.45)',
      themBg: 'rgba(255,255,255,.06)', themFg: '#e8fbff', themBorder: '1px solid rgba(140,255,235,.14)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#7dfcd8,#3ba7ff)', sendFg: '#04222b',
      sendShadow: '0 0 26px -6px rgba(59,167,255,.75)',
      compBg: 'rgba(6,18,30,.5)', compBorder: '1px solid rgba(140,255,235,.18)', compRadius: '26px',
      chipBg: 'rgba(4,12,20,.5)', chipFg: 'rgba(234,252,255,.55)',
      deco: 'aurora', decoTint: 'rgba(96,240,220,.28)', weight: 450
    },
    {
      id: 'sky', name: 'سماء', hint: 'نهار وسحاب',
      wall: 'linear-gradient(180deg,#aee3ff 0%,#cdeeff 55%,#e8f8ff 100%)',
      ink: '#123247', inkDim: 'rgba(18,50,71,.6)',
      headBg: 'rgba(255,255,255,.55)', headBorder: '1px solid rgba(30,90,130,.14)', logo: '#1c6fa8',
      meBg: 'linear-gradient(140deg,#2b8fd8,#1668a8)', meFg: '#f2fbff', meBorder: '1px solid rgba(255,255,255,.3)',
      meRadius: '18px 18px 6px 18px', meShadow: '0 8px 18px -10px rgba(22,104,168,.65)',
      themBg: 'rgba(255,255,255,.78)', themFg: '#123247', themBorder: '1px solid rgba(30,90,130,.15)',
      themRadius: '18px 18px 18px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#3ba2e8,#1a6fb0)', sendFg: '#fff',
      sendShadow: '0 8px 20px -8px rgba(26,111,176,.7)',
      compBg: 'rgba(255,255,255,.72)', compBorder: '1px solid rgba(30,90,130,.16)', compRadius: '24px',
      chipBg: 'rgba(255,255,255,.6)', chipFg: 'rgba(18,50,71,.55)',
      deco: 'clouds', decoTint: 'rgba(255,255,255,.85)', weight: 500
    },
    {
      id: 'lilac', name: 'زجاج ليلكي', hint: 'بنفسجي شفاف',
      wall: 'linear-gradient(160deg,#1c1030 0%,#2a1650 45%,#120a20 100%)',
      ink: '#f3ecff', inkDim: 'rgba(243,236,255,.55)',
      headBg: 'rgba(26,14,46,.44)', headBorder: '1px solid rgba(200,160,255,.18)', logo: '#c9a6ff',
      meBg: 'rgba(201,166,255,.14)', meFg: '#f7f1ff', meBorder: '1px solid rgba(201,166,255,.34)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 0 24px -8px rgba(201,166,255,.5)',
      themBg: 'rgba(255,255,255,.06)', themFg: '#f3ecff', themBorder: '1px solid rgba(200,160,255,.15)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'squircle', sendBg: 'linear-gradient(140deg,#c9a6ff,#7d4dff)', sendFg: '#150a26',
      sendShadow: '0 0 26px -6px rgba(125,77,255,.75)',
      compBg: 'rgba(20,10,36,.52)', compBorder: '1px solid rgba(200,160,255,.2)', compRadius: '26px',
      chipBg: 'rgba(12,6,22,.5)', chipFg: 'rgba(243,236,255,.55)',
      deco: 'nebula', decoTint: 'rgba(180,130,255,.22)', weight: 450
    },
    {
      id: 'coffee', name: 'قهوة', hint: 'دافي وترابي',
      wall: 'linear-gradient(170deg,#241611 0%,#332018 48%,#170d09 100%)',
      ink: '#f5e9dc', inkDim: 'rgba(245,233,220,.55)',
      headBg: 'rgba(32,19,13,.55)', headBorder: '1px solid rgba(220,170,120,.16)', logo: '#e0a96d',
      meBg: 'linear-gradient(140deg,#b9805a,#8a5533)', meFg: '#fff7ec', meBorder: '1px solid rgba(255,255,255,.14)',
      meRadius: '16px 16px 5px 16px', meShadow: '0 8px 18px -10px rgba(138,85,51,.7)',
      themBg: 'rgba(255,244,232,.07)', themFg: '#f5e9dc', themBorder: '1px solid rgba(220,170,120,.15)',
      themRadius: '16px 16px 16px 5px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#c98d5f,#8a5533)', sendFg: '#fff6ea',
      sendShadow: '0 8px 20px -8px rgba(160,100,60,.7)',
      compBg: 'rgba(26,15,10,.6)', compBorder: '1px solid rgba(220,170,120,.18)', compRadius: '22px',
      chipBg: 'rgba(18,10,6,.5)', chipFg: 'rgba(245,233,220,.55)',
      deco: 'steam', decoTint: 'rgba(224,169,109,.3)', weight: 500
    },
    {
      id: 'mint', name: 'نعناع', hint: 'فاتح ومنعش',
      wall: 'linear-gradient(170deg,#e7fbf2 0%,#d2f4e5 55%,#c2ecdb 100%)',
      ink: '#0e3a2d', inkDim: 'rgba(14,58,45,.58)',
      headBg: 'rgba(255,255,255,.66)', headBorder: '1px solid rgba(16,110,80,.15)', logo: '#0f8a62',
      meBg: 'linear-gradient(140deg,#17b586,#0b7a55)', meFg: '#f2fffa', meBorder: '1px solid rgba(255,255,255,.25)',
      meRadius: '18px 18px 6px 18px', meShadow: '0 8px 18px -10px rgba(11,122,85,.65)',
      themBg: 'rgba(255,255,255,.8)', themFg: '#0e3a2d', themBorder: '1px solid rgba(16,110,80,.16)',
      themRadius: '18px 18px 18px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#1cc98f,#0b7a55)', sendFg: '#fff',
      sendShadow: '0 8px 20px -8px rgba(11,150,105,.7)',
      compBg: 'rgba(255,255,255,.78)', compBorder: '1px solid rgba(16,110,80,.17)', compRadius: '24px',
      chipBg: 'rgba(255,255,255,.62)', chipFg: 'rgba(14,58,45,.55)',
      deco: 'bubbles', decoTint: 'rgba(28,201,143,.3)', weight: 500
    },
    {
      id: 'galaxy', name: 'مجرة', hint: 'زجاج ونجوم بعيدة',
      wall: 'radial-gradient(120% 90% at 75% -10%, #2b1055 0%, #160a33 42%, #070312 78%, #030109 100%)',
      ink: '#f1ebff', inkDim: 'rgba(241,235,255,.52)',
      headBg: 'rgba(18,8,40,.42)', headBorder: '1px solid rgba(190,150,255,.16)', logo: '#d0b3ff',
      meBg: 'rgba(208,179,255,.13)', meFg: '#f8f4ff', meBorder: '1px solid rgba(208,179,255,.3)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 0 26px -8px rgba(208,179,255,.5)',
      themBg: 'rgba(255,255,255,.055)', themFg: '#f1ebff', themBorder: '1px solid rgba(190,150,255,.14)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#d0b3ff,#7d4dff)', sendFg: '#14082b',
      sendShadow: '0 0 26px -6px rgba(125,77,255,.8)',
      compBg: 'rgba(14,6,32,.5)', compBorder: '1px solid rgba(190,150,255,.18)', compRadius: '26px',
      chipBg: 'rgba(8,3,20,.5)', chipFg: 'rgba(241,235,255,.55)',
      deco: 'nebula', decoTint: 'rgba(150,110,255,.2)', weight: 450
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
  function lines(tint) {
    return '<i class="d d-lines" style="background-image:repeating-linear-gradient(180deg,transparent 0 27px,' +
      tint + ' 27px 28px)"></i><i class="d d-margin" style="background:' + tint + '"></i>';
  }
  function scan(tint) {
    return '<i class="d d-scan" style="background-image:repeating-linear-gradient(180deg,' + tint +
      ' 0 1px,transparent 1px 3px)"></i>';
  }
  function dots(tint) {
    return '<i class="d d-dots" style="background-image:radial-gradient(' + tint + ' 1.4px,transparent 1.5px)"></i>';
  }
  function aurora(tint) {
    return '<i class="d d-aurora d-aurora1" style="background:linear-gradient(115deg,transparent,' + tint + ',transparent)"></i>' +
      '<i class="d d-aurora d-aurora2" style="background:linear-gradient(245deg,transparent,' + tint + ',transparent)"></i>' +
      '<i class="d d-aurora d-aurora3" style="background:linear-gradient(180deg,transparent,' + tint + ',transparent)"></i>';
  }
  function clouds(tint) {
    var s = '', i;
    for (i = 0; i < 5; i++) {
      var w = 120 + (i * 47) % 140;
      s += '<i class="d d-cloud" style="left:' + ((i * 41) % 90 - 15) + '%;top:' + (6 + (i * 23) % 55) +
        '%;width:' + w + 'px;height:' + Math.round(w * 0.34) + 'px;background:' + tint +
        ';animation-duration:' + (46 + (i % 4) * 14) + 's;animation-delay:' + (i * -9) + 's"></i>';
    }
    return s;
  }
  function nebula(tint) {
    return '<i class="d d-neb d-neb1" style="background:radial-gradient(circle,' + tint + ',transparent 70%)"></i>' +
      '<i class="d d-neb d-neb2" style="background:radial-gradient(circle,' + tint + ',transparent 70%)"></i>' +
      '<i class="d d-neb d-neb3" style="background:radial-gradient(circle,' + tint + ',transparent 70%)"></i>' +
      stars('rgba(255,255,255,.8)');
  }
  function steam(tint) {
    var s = '', i;
    for (i = 0; i < 7; i++) {
      s += '<i class="d d-steam" style="left:' + (8 + (i * 15) % 84) + '%;bottom:-8%;width:8px;height:52px;' +
        'background:linear-gradient(180deg,transparent,' + tint + ',transparent);animation-delay:' + (i * 2.1) +
        's;animation-duration:' + (9 + (i % 3) * 3) + 's"></i>';
    }
    return s;
  }
  function bubbles(tint) {
    var s = '', i;
    for (i = 0; i < 10; i++) {
      var sz = 10 + (i * 13) % 34;
      s += '<i class="d d-bubble" style="left:' + ((i * 37) % 94) + '%;bottom:-6%;width:' + sz + 'px;height:' + sz +
        'px;border:1.5px solid ' + tint + ';animation-delay:' + (i * 1.4) + 's;animation-duration:' +
        (12 + (i % 4) * 4) + 's"></i>';
    }
    return s;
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
      case 'lines': return lines(tint);
      case 'scan': return scan(tint);
      case 'dots': return dots(tint);
      case 'aurora': return aurora(tint);
      case 'clouds': return clouds(tint);
      case 'nebula': return nebula(tint);
      case 'steam': return steam(tint);
      case 'bubbles': return bubbles(tint);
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

  function isLightInk(ink) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(ink || ''));
    if (!m) return false;
    var n = parseInt(m[1], 16);
    var r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 0.55;
  }

  function hexLum(h) {
    h = String(h || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return null;
    var n = parseInt(h, 16);
    if (isNaN(n)) return null;
    var c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(function (u) {
      return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrast(a, b) {
    var hi = Math.max(a, b), lo = Math.min(a, b);
    return (hi + 0.05) / (lo + 0.05);
  }

  /* the accent button reads its own gradient: keep its label legible on every theme */
  function safeSendFg(t) {
    var stops = String(t.sendBg || '').match(/#[0-9a-f]{3,6}/gi) || [];
    if (!stops.length) return t.sendFg;
    var lums = stops.map(hexLum).filter(function (v) { return v !== null; });
    if (!lums.length) return t.sendFg;
    var bgL = lums.reduce(function (a, b) { return a + b; }, 0) / lums.length;
    var fgL = hexLum(String(t.sendFg || ''));
    if (fgL !== null && contrast(fgL, bgL) >= 4.5) return t.sendFg;
    return contrast(hexLum('#0d0b10'), bgL) >= contrast(1, bgL) ? '#0d0b10' : '#ffffff';
  }

  function strongDim(ink, dim) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(ink || ''));
    if (!m) return dim;
    var n = parseInt(m[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',.86)';
  }

  T.apply = function (t) {
    var chat = document.getElementById('chat');
    var box = document.getElementById('messages');
    var root = document.documentElement;
    if (!chat) return;
    var light = !isLightInk(t.ink);   /* ink dark => the surface itself is light */
    var vars = {
      '--ink': t.ink, '--ink-dim': t.inkDim,
      '--head-bg': t.headBg, '--head-border': t.headBorder, '--logo': t.logo,
      '--me-bg': t.meBg, '--me-fg': t.meFg, '--me-border': t.meBorder, '--me-radius': t.meRadius,
      '--me-shadow': t.meShadow || 'none',
      '--them-bg': t.themBg, '--them-fg': t.themFg, '--them-border': t.themBorder, '--them-radius': t.themRadius,
      '--send-bg': t.sendBg, '--send-fg': safeSendFg(t), '--send-shadow': t.sendShadow || 'none',
      '--comp-bg': t.compBg, '--comp-border': t.compBorder, '--comp-radius': t.compRadius,
      '--chip-bg': t.chipBg, '--chip-fg': t.chipFg,
      '--wall': t.wall, '--bubble-weight': String(t.weight || 500),
      '--font-chat': t.font || 'inherit',
      '--ink-dim2': strongDim(t.ink, t.inkDim),
      '--scrim': light ? 'rgba(250,246,238,.55)' : 'rgba(4,5,8,.62)',
      '--err-fg': light ? '#8d1422' : '#ff9aa4',
      '--ok-fg': light ? '#0d6a3c' : '#57e2a0'
    };
    for (var k in vars) if (vars.hasOwnProperty(k)) root.style.setProperty(k, vars[k]);
    chat.setAttribute('data-theme', t.id || 'photo');
    chat.setAttribute('data-send', t.sendShape || 'circle');
    var send = document.getElementById('btn-send');
    if (send) send.setAttribute('style', SHAPES[t.sendShape] || SHAPES.circle);
    var decoHtml = T.deco(t.deco, t.decoTint || 'rgba(255,255,255,.4)');
    ['deco', 'gate-deco', 'games-deco'].forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.innerHTML = decoHtml;
    });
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

