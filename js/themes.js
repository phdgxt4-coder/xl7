/* Xl7 — theme engine (24 curated glass & classic themes).
   A wallpaper is a complete theme: backdrop, ambient animation, glass blur,
   bubbles, send button shape, header, sheets, and accessible ink contrast. */
(function () {
  'use strict';

  var T = {};

  /* ---------- hand-made themes (glass & classic, dark & light) ---------- */
  T.list = [
    /* ===== GLASS THEMES (Dark) ===== */
    {
      id: 'midnight', name: 'ليل زجاجي', hint: 'هادي ونيلي شفاف',
      style: 'glass', mode: 'dark', blur: '22px',
      wall: 'radial-gradient(120% 90% at 80% -10%, #18213b 0%, #0b0e18 55%, #06070c 100%)',
      ink: '#f3efe6', inkDim: 'rgba(243,239,230,.64)',
      headBg: 'rgba(13,17,28,.46)', headBorder: 'rgba(255,255,255,.10)', logo: '#e6c37a',
      meBg: 'rgba(230,195,122,.16)', meFg: '#fbf7ee', meBorder: '1px solid rgba(230,195,122,.36)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 8px 24px -14px rgba(230,195,122,.35)',
      themBg: 'rgba(255,255,255,.07)', themFg: '#f0ebe1', themBorder: '1px solid rgba(255,255,255,.11)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#f2d89b,#c9a25a)', sendFg: '#161018',
      sendShadow: '0 8px 22px -10px rgba(230,195,122,.6)',
      compBg: 'rgba(11,14,23,.52)', compBorder: '1px solid rgba(255,255,255,.11)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.08)', chipFg: 'rgba(243,239,230,.72)',
      deco: 'stars', decoTint: 'rgba(230,195,122,.45)', weight: 450
    },
    {
      id: 'obsidian', name: 'أوبسيديان', hint: 'زجاج مدخّن فاخر',
      style: 'glass', mode: 'dark', blur: '26px',
      wall: 'radial-gradient(110% 80% at 20% -5%, #1d1d24 0%, #0d0d11 52%, #050507 100%)',
      ink: '#f4f2ee', inkDim: 'rgba(244,242,238,.60)',
      headBg: 'rgba(14,14,18,.48)', headBorder: 'rgba(255,255,255,.12)', logo: '#f0d8a8',
      meBg: 'rgba(255,255,255,.12)', meFg: '#ffffff', meBorder: '1px solid rgba(255,255,255,.22)',
      meRadius: '18px 18px 5px 18px', meShadow: '0 10px 28px -16px rgba(0,0,0,.9)',
      themBg: 'rgba(255,255,255,.055)', themFg: '#eae7e1', themBorder: '1px solid rgba(255,255,255,.09)',
      themRadius: '18px 18px 18px 5px',
      sendShape: 'squircle', sendBg: 'linear-gradient(140deg,#f5e3be,#b89658)', sendFg: '#120f0b',
      sendShadow: '0 8px 24px -10px rgba(240,216,168,.55)',
      compBg: 'rgba(12,12,16,.54)', compBorder: '1px solid rgba(255,255,255,.12)', compRadius: '24px',
      chipBg: 'rgba(255,255,255,.07)', chipFg: 'rgba(244,242,238,.68)',
      deco: 'prism', decoTint: 'rgba(240,216,168,.18)', weight: 450
    },
    {
      id: 'aurora', name: 'شفق زجاجي', hint: 'زجاج وألوان الشمال',
      style: 'glass', mode: 'dark', blur: '26px',
      wall: 'linear-gradient(165deg,#04101d 0%,#07233a 38%,#0b1a2e 62%,#050a14 100%)',
      ink: '#eafcff', inkDim: 'rgba(234,252,255,.62)',
      headBg: 'rgba(7,22,36,.42)', headBorder: 'rgba(140,255,235,.18)', logo: '#7dfcd8',
      meBg: 'rgba(125,252,216,.15)', meFg: '#effffa', meBorder: '1px solid rgba(125,252,216,.36)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 0 24px -8px rgba(125,252,216,.45)',
      themBg: 'rgba(255,255,255,.065)', themFg: '#e8fbff', themBorder: '1px solid rgba(140,255,235,.16)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#7dfcd8,#3ba7ff)', sendFg: '#04222b',
      sendShadow: '0 0 26px -6px rgba(59,167,255,.72)',
      compBg: 'rgba(6,18,30,.50)', compBorder: '1px solid rgba(140,255,235,.18)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.08)', chipFg: 'rgba(234,252,255,.68)',
      deco: 'aurora', decoTint: 'rgba(96,240,220,.28)', weight: 450
    },
    {
      id: 'lilac', name: 'زجاج ليلكي', hint: 'بنفسجي شفاف ناعم',
      style: 'glass', mode: 'dark', blur: '24px',
      wall: 'linear-gradient(160deg,#1c1030 0%,#2a1650 45%,#120a20 100%)',
      ink: '#f3ecff', inkDim: 'rgba(243,236,255,.62)',
      headBg: 'rgba(26,14,46,.44)', headBorder: 'rgba(200,160,255,.20)', logo: '#c9a6ff',
      meBg: 'rgba(201,166,255,.16)', meFg: '#f7f1ff', meBorder: '1px solid rgba(201,166,255,.36)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 0 24px -8px rgba(201,166,255,.5)',
      themBg: 'rgba(255,255,255,.065)', themFg: '#f3ecff', themBorder: '1px solid rgba(200,160,255,.16)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'squircle', sendBg: 'linear-gradient(140deg,#c9a6ff,#7d4dff)', sendFg: '#150a26',
      sendShadow: '0 0 26px -6px rgba(125,77,255,.72)',
      compBg: 'rgba(20,10,36,.52)', compBorder: '1px solid rgba(200,160,255,.20)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.08)', chipFg: 'rgba(243,236,255,.68)',
      deco: 'nebula', decoTint: 'rgba(180,130,255,.22)', weight: 450
    },
    {
      id: 'emerald_glass', name: 'زمرد زجاجي', hint: 'أخضر زجاجي عميق',
      style: 'glass', mode: 'dark', blur: '24px',
      wall: 'radial-gradient(110% 85% at 80% 0%, #0f3f33 0%, #09251f 52%, #04120f 100%)',
      ink: '#e7fbf4', inkDim: 'rgba(231,251,244,.62)',
      headBg: 'rgba(7,30,24,.45)', headBorder: 'rgba(110,240,195,.18)', logo: '#69e7ba',
      meBg: 'rgba(105,231,186,.16)', meFg: '#effff9', meBorder: '1px solid rgba(105,231,186,.34)',
      meRadius: '22px 22px 6px 22px', meShadow: '0 8px 24px -10px rgba(105,231,186,.4)',
      themBg: 'rgba(255,255,255,.065)', themFg: '#e7fbf4', themBorder: '1px solid rgba(140,240,205,.15)',
      themRadius: '22px 22px 22px 6px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#6ee7bc,#1ea378)', sendFg: '#052218',
      sendShadow: '0 8px 22px -8px rgba(46,204,148,.65)',
      compBg: 'rgba(6,24,19,.52)', compBorder: '1px solid rgba(110,240,195,.18)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.08)', chipFg: 'rgba(231,251,244,.68)',
      deco: 'bubbles', decoTint: 'rgba(105,231,186,.28)', weight: 450
    },
    {
      id: 'crimson_glass', name: 'ياقوت', hint: 'أحمر مدخّن زجاجي',
      style: 'glass', mode: 'dark', blur: '24px',
      wall: 'radial-gradient(115% 85% at 75% 0%, #441322 0%, #240a14 50%, #0d0408 100%)',
      ink: '#fff0f3', inkDim: 'rgba(255,240,243,.62)',
      headBg: 'rgba(32,10,18,.46)', headBorder: 'rgba(255,140,165,.18)', logo: '#ff8da7',
      meBg: 'rgba(255,122,152,.17)', meFg: '#fff5f7', meBorder: '1px solid rgba(255,140,165,.34)',
      meRadius: '22px 22px 6px 22px', meShadow: '0 8px 24px -10px rgba(255,110,145,.42)',
      themBg: 'rgba(255,255,255,.065)', themFg: '#ffedf1', themBorder: '1px solid rgba(255,160,180,.14)',
      themRadius: '22px 22px 22px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#ff8ca6,#c42d56)', sendFg: '#ffffff',
      sendShadow: '0 8px 24px -8px rgba(220,60,100,.68)',
      compBg: 'rgba(26,8,15,.54)', compBorder: '1px solid rgba(255,140,165,.18)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.08)', chipFg: 'rgba(255,240,243,.68)',
      deco: 'bokeh', decoTint: 'rgba(255,115,150,.32)', weight: 450
    },
    {
      id: 'sunset_glass', name: 'غروب زجاجي', hint: 'كهرماني دافي شفاف',
      style: 'glass', mode: 'dark', blur: '24px',
      wall: 'linear-gradient(160deg,#2c1620 0%,#4b2226 38%,#2b1c15 72%,#110a08 100%)',
      ink: '#fff2e8', inkDim: 'rgba(255,242,232,.64)',
      headBg: 'rgba(34,16,18,.44)', headBorder: 'rgba(255,190,140,.20)', logo: '#ffb47b',
      meBg: 'rgba(255,170,110,.18)', meFg: '#fff7f0', meBorder: '1px solid rgba(255,180,120,.36)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 8px 24px -10px rgba(255,140,85,.45)',
      themBg: 'rgba(255,255,255,.07)', themFg: '#fff0e5', themBorder: '1px solid rgba(255,200,160,.15)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#ffc085,#e26b46)', sendFg: '#1f0d06',
      sendShadow: '0 8px 24px -8px rgba(235,120,75,.7)',
      compBg: 'rgba(28,14,14,.52)', compBorder: '1px solid rgba(255,190,140,.18)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.08)', chipFg: 'rgba(255,242,232,.7)',
      deco: 'bokeh', decoTint: 'rgba(255,165,105,.36)', weight: 450
    },
    {
      id: 'galaxy', name: 'مجرة', hint: 'زجاج ونجوم بعيدة',
      style: 'glass', mode: 'dark', blur: '24px',
      wall: 'radial-gradient(120% 90% at 75% -10%, #2b1055 0%, #160a33 42%, #070312 78%, #030109 100%)',
      ink: '#f1ebff', inkDim: 'rgba(241,235,255,.6)',
      headBg: 'rgba(18,8,40,.42)', headBorder: 'rgba(190,150,255,.18)', logo: '#d0b3ff',
      meBg: 'rgba(208,179,255,.14)', meFg: '#f8f4ff', meBorder: '1px solid rgba(208,179,255,.32)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 0 26px -8px rgba(208,179,255,.5)',
      themBg: 'rgba(255,255,255,.06)', themFg: '#f1ebff', themBorder: '1px solid rgba(190,150,255,.15)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#d0b3ff,#7d4dff)', sendFg: '#14082b',
      sendShadow: '0 0 26px -6px rgba(125,77,255,.78)',
      compBg: 'rgba(14,6,32,.50)', compBorder: '1px solid rgba(190,150,255,.18)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.07)', chipFg: 'rgba(241,235,255,.65)',
      deco: 'nebula', decoTint: 'rgba(150,110,255,.22)', weight: 450
    },
    {
      id: 'sea', name: 'بحر زجاجي', hint: 'تركوازي وأمواج هادية',
      style: 'glass', mode: 'dark', blur: '22px',
      wall: 'linear-gradient(180deg,#0e3b4a 0%,#0a5566 42%,#0b2a36 100%)',
      ink: '#f4feff', inkDim: 'rgba(244,254,255,.68)',
      headBg: 'rgba(8,40,50,.48)', headBorder: 'rgba(150,240,255,.18)', logo: '#8ee6f5',
      meBg: 'rgba(190,245,255,.88)', meFg: '#06303c', meBorder: '1px solid rgba(255,255,255,.5)',
      meRadius: '22px 22px 8px 22px', meShadow: '0 8px 20px -10px rgba(140,230,245,.55)',
      themBg: 'rgba(180,240,255,.12)', themFg: '#e8fbff', themBorder: '1px solid rgba(150,240,255,.20)',
      themRadius: '22px 22px 22px 8px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#b8f2ff,#54c7de)', sendFg: '#06303c',
      sendShadow: '0 10px 24px -8px rgba(120,220,240,.65)',
      compBg: 'rgba(6,36,46,.54)', compBorder: '1px solid rgba(150,240,255,.20)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.10)', chipFg: 'rgba(232,251,255,.72)',
      deco: 'waves', decoTint: 'rgba(140,230,245,.34)', weight: 500
    },
    {
      id: 'neon', name: 'نيون', hint: 'أسود وزجاج فوسفوري',
      style: 'glass', mode: 'dark', blur: '22px',
      wall: 'radial-gradient(100% 80% at 50% 120%, #1a0b2e 0%, #08060f 60%, #050409 100%)',
      ink: '#eaf6ff', inkDim: 'rgba(234,246,255,.60)',
      headBg: 'rgba(10,8,20,.50)', headBorder: 'rgba(120,220,255,.22)', logo: '#67e8f9',
      meBg: 'linear-gradient(140deg,#10b3d1,#8b3ff0)', meFg: '#04040a', meBorder: '1px solid rgba(160,240,255,.48)',
      meRadius: '18px 18px 4px 18px', meShadow: '0 0 22px -4px rgba(34,211,238,.55)',
      themBg: 'rgba(120,220,255,.08)', themFg: '#eaf6ff', themBorder: '1px solid rgba(120,220,255,.22)',
      themRadius: '18px 18px 18px 4px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#10b3d1,#8b3ff0)', sendFg: '#06060c',
      sendShadow: '0 0 26px -4px rgba(168,85,247,.72)',
      compBg: 'rgba(8,6,16,.58)', compBorder: '1px solid rgba(120,220,255,.22)', compRadius: '22px',
      chipBg: 'rgba(120,220,255,.10)', chipFg: 'rgba(234,246,255,.72)',
      deco: 'grid', decoTint: 'rgba(103,232,249,.16)', weight: 500
    },
    {
      id: 'forest', name: 'غابة', hint: 'أخضر زجاجي هادي',
      style: 'glass', mode: 'dark', blur: '22px',
      wall: 'radial-gradient(110% 80% at 20% 0%, #16382c 0%, #0c231c 55%, #071310 100%)',
      ink: '#e6f2e6', inkDim: 'rgba(230,242,230,.62)',
      headBg: 'rgba(10,28,22,.50)', headBorder: 'rgba(180,230,190,.15)', logo: '#a9d8a0',
      meBg: 'linear-gradient(140deg,#8fd08a,#4e9a5b)', meFg: '#0a1a12', meBorder: '1px solid rgba(255,255,255,.18)',
      meRadius: '22px 22px 8px 22px', meShadow: '0 8px 20px -10px rgba(120,200,130,.5)',
      themBg: 'rgba(210,240,215,.09)', themFg: '#e6f2e6', themBorder: '1px solid rgba(180,230,190,.16)',
      themRadius: '22px 22px 22px 8px',
      sendShape: 'squircle', sendBg: 'linear-gradient(140deg,#9ada93,#4f9b5c)', sendFg: '#0a1a12',
      sendShadow: '0 8px 22px -8px rgba(110,190,120,.65)',
      compBg: 'rgba(8,26,20,.56)', compBorder: '1px solid rgba(180,230,190,.16)', compRadius: '22px',
      chipBg: 'rgba(210,240,215,.08)', chipFg: 'rgba(230,242,230,.68)',
      deco: 'leaves', decoTint: 'rgba(150,220,160,.45)', weight: 500
    },
    {
      id: 'coffee', name: 'قهوة', hint: 'دافي وزجاج برونزي',
      style: 'glass', mode: 'dark', blur: '20px',
      wall: 'linear-gradient(170deg,#241611 0%,#332018 48%,#170d09 100%)',
      ink: '#f5e9dc', inkDim: 'rgba(245,233,220,.62)',
      headBg: 'rgba(32,19,13,.48)', headBorder: 'rgba(220,170,120,.18)', logo: '#e0a96d',
      meBg: 'linear-gradient(140deg,#b9805a,#8a5533)', meFg: '#fff7ec', meBorder: '1px solid rgba(255,255,255,.16)',
      meRadius: '18px 18px 5px 18px', meShadow: '0 8px 18px -10px rgba(138,85,51,.65)',
      themBg: 'rgba(255,244,232,.075)', themFg: '#f5e9dc', themBorder: '1px solid rgba(220,170,120,.16)',
      themRadius: '18px 18px 18px 5px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#c98d5f,#8a5533)', sendFg: '#fff6ea',
      sendShadow: '0 8px 20px -8px rgba(160,100,60,.65)',
      compBg: 'rgba(26,15,10,.54)', compBorder: '1px solid rgba(220,170,120,.18)', compRadius: '24px',
      chipBg: 'rgba(255,244,232,.08)', chipFg: 'rgba(245,233,220,.68)',
      deco: 'steam', decoTint: 'rgba(224,169,109,.30)', weight: 500
    },

    /* ===== GLASS THEMES (Light) ===== */
    {
      id: 'crystal', name: 'كريستال', hint: 'زجاج ثلجي فاتح',
      style: 'glass', mode: 'light', blur: '26px',
      wall: 'linear-gradient(155deg,#e9f1fb 0%,#dde7f6 42%,#f1eef9 100%)',
      ink: '#152033', inkDim: 'rgba(21,32,51,.62)',
      headBg: 'rgba(255,255,255,.52)', headBorder: 'rgba(255,255,255,.78)', logo: '#2856a3',
      meBg: 'linear-gradient(140deg,#3066be,#1d458a)', meFg: '#f7faff', meBorder: '1px solid rgba(255,255,255,.35)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 8px 22px -12px rgba(40,86,163,.5)',
      themBg: 'rgba(255,255,255,.68)', themFg: '#152033', themBorder: '1px solid rgba(255,255,255,.85)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#3b78dc,#1e4ea3)', sendFg: '#ffffff',
      sendShadow: '0 8px 22px -10px rgba(48,102,190,.6)',
      compBg: 'rgba(255,255,255,.58)', compBorder: '1px solid rgba(255,255,255,.85)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.58)', chipFg: 'rgba(21,32,51,.64)',
      deco: 'prism', decoTint: 'rgba(70,130,220,.14)', weight: 500
    },
    {
      id: 'champagne', name: 'شامبانيا', hint: 'لؤلؤي وزجاج ذهبي',
      style: 'glass', mode: 'light', blur: '24px',
      wall: 'linear-gradient(160deg,#fbf6ee 0%,#f2e7d7 50%,#e9dac8 100%)',
      ink: '#31261a', inkDim: 'rgba(49,38,26,.62)',
      headBg: 'rgba(255,252,246,.56)', headBorder: 'rgba(255,255,255,.78)', logo: '#8f642c',
      meBg: 'linear-gradient(140deg,#a67638,#7e5420)', meFg: '#fffaf2', meBorder: '1px solid rgba(255,255,255,.3)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 8px 20px -10px rgba(126,84,32,.48)',
      themBg: 'rgba(255,255,255,.68)', themFg: '#31261a', themBorder: '1px solid rgba(255,255,255,.82)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'squircle', sendBg: 'linear-gradient(140deg,#b78440,#875b22)', sendFg: '#ffffff',
      sendShadow: '0 8px 22px -10px rgba(135,91,34,.55)',
      compBg: 'rgba(255,251,245,.64)', compBorder: '1px solid rgba(255,255,255,.85)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.58)', chipFg: 'rgba(49,38,26,.64)',
      deco: 'bokeh', decoTint: 'rgba(255,220,165,.42)', weight: 500
    },
    {
      id: 'sand', name: 'رمل', hint: 'دافئ وترابي ناعم',
      style: 'glass', mode: 'light', blur: '20px',
      wall: 'linear-gradient(170deg,#f4e3c8 0%,#e8cda4 42%,#d9b183 100%)',
      ink: '#3a2a1b', inkDim: 'rgba(58,42,27,.68)',
      headBg: 'rgba(255,250,240,.56)', headBorder: 'rgba(120,80,40,.14)', logo: '#8a5a2b',
      meBg: 'linear-gradient(140deg,#a8562f,#7d3c1d)', meFg: '#fff4e6', meBorder: '1px solid rgba(255,255,255,.22)',
      meRadius: '18px 18px 5px 18px', meShadow: '0 6px 16px -8px rgba(125,60,29,.52)',
      themBg: 'rgba(255,255,255,.70)', themFg: '#3a2a1b', themBorder: '1px solid rgba(120,80,40,.14)',
      themRadius: '18px 18px 18px 5px',
      sendShape: 'pill', sendBg: 'linear-gradient(140deg,#b9603a,#8a4423)', sendFg: '#fff6ec',
      sendShadow: '0 8px 18px -8px rgba(138,68,35,.6)',
      compBg: 'rgba(255,251,244,.68)', compBorder: '1px solid rgba(120,80,40,.16)', compRadius: '24px',
      chipBg: 'rgba(255,255,255,.55)', chipFg: 'rgba(58,42,27,.65)',
      deco: 'bokeh', decoTint: 'rgba(255,214,150,.5)', weight: 500
    },
    {
      id: 'rose', name: 'ورد زجاجي', hint: 'وردي ناعم شفاف',
      style: 'glass', mode: 'light', blur: '22px',
      wall: 'linear-gradient(165deg,#fde6ea 0%,#f7ccd6 45%,#eeb0c1 100%)',
      ink: '#4a2233', inkDim: 'rgba(74,34,51,.62)',
      headBg: 'rgba(255,247,249,.58)', headBorder: 'rgba(180,90,120,.16)', logo: '#a8425f',
      meBg: 'linear-gradient(140deg,#c23a63,#8d2245)', meFg: '#fff5f7', meBorder: '1px solid rgba(255,255,255,.32)',
      meRadius: '24px 24px 8px 24px', meShadow: '0 8px 20px -10px rgba(184,63,99,.5)',
      themBg: 'rgba(255,255,255,.76)', themFg: '#4a2233', themBorder: '1px solid rgba(180,90,120,.16)',
      themRadius: '24px 24px 24px 8px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#d95a7f,#a33257)', sendFg: '#ffffff',
      sendShadow: '0 10px 24px -8px rgba(192,74,109,.6)',
      compBg: 'rgba(255,250,252,.72)', compBorder: '1px solid rgba(180,90,120,.18)', compRadius: '28px',
      chipBg: 'rgba(255,255,255,.64)', chipFg: 'rgba(74,34,51,.64)',
      deco: 'petals', decoTint: 'rgba(240,150,175,.55)', weight: 500
    },
    {
      id: 'sky', name: 'سماء', hint: 'نهار وسحاب زجاجي',
      style: 'glass', mode: 'light', blur: '22px',
      wall: 'linear-gradient(180deg,#aee3ff 0%,#cdeeff 55%,#e8f8ff 100%)',
      ink: '#123247', inkDim: 'rgba(18,50,71,.64)',
      headBg: 'rgba(255,255,255,.52)', headBorder: 'rgba(30,90,130,.14)', logo: '#1c6fa8',
      meBg: 'linear-gradient(140deg,#2b8fd8,#1668a8)', meFg: '#f2fbff', meBorder: '1px solid rgba(255,255,255,.32)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 8px 18px -10px rgba(22,104,168,.55)',
      themBg: 'rgba(255,255,255,.76)', themFg: '#123247', themBorder: '1px solid rgba(30,90,130,.14)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#3ba2e8,#1a6fb0)', sendFg: '#ffffff',
      sendShadow: '0 8px 20px -8px rgba(26,111,176,.62)',
      compBg: 'rgba(255,255,255,.66)', compBorder: '1px solid rgba(30,90,130,.16)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.58)', chipFg: 'rgba(18,50,71,.65)',
      deco: 'clouds', decoTint: 'rgba(255,255,255,.85)', weight: 500
    },
    {
      id: 'mint', name: 'نعناع', hint: 'فاتح ومنعش',
      style: 'glass', mode: 'light', blur: '22px',
      wall: 'linear-gradient(170deg,#e7fbf2 0%,#d2f4e5 55%,#c2ecdb 100%)',
      ink: '#0e3a2d', inkDim: 'rgba(14,58,45,.62)',
      headBg: 'rgba(255,255,255,.58)', headBorder: 'rgba(16,110,80,.15)', logo: '#0f8a62',
      meBg: 'linear-gradient(140deg,#17b586,#0b7a55)', meFg: '#f2fffa', meBorder: '1px solid rgba(255,255,255,.28)',
      meRadius: '20px 20px 6px 20px', meShadow: '0 8px 18px -10px rgba(11,122,85,.55)',
      themBg: 'rgba(255,255,255,.78)', themFg: '#0e3a2d', themBorder: '1px solid rgba(16,110,80,.14)',
      themRadius: '20px 20px 20px 6px',
      sendShape: 'circle', sendBg: 'linear-gradient(140deg,#1cc98f,#0b7a55)', sendFg: '#ffffff',
      sendShadow: '0 8px 20px -8px rgba(11,150,105,.6)',
      compBg: 'rgba(255,255,255,.70)', compBorder: '1px solid rgba(16,110,80,.16)', compRadius: '26px',
      chipBg: 'rgba(255,255,255,.60)', chipFg: 'rgba(14,58,45,.64)',
      deco: 'bubbles', decoTint: 'rgba(28,201,143,.28)', weight: 500
    },

    /* ===== CLASSIC & SOLID THEMES ===== */
    {
      id: 'slate', name: 'سليت', hint: 'كلاسيك داكن وهادئ',
      style: 'classic', mode: 'dark', blur: '14px',
      wall: 'linear-gradient(180deg,#151922 0%,#10131a 100%)',
      ink: '#eef1f6', inkDim: 'rgba(238,241,246,.58)',
      headBg: '#181d27', headBorder: 'rgba(255,255,255,.08)', logo: '#7db4ff',
      meBg: '#2b5ea8', meFg: '#ffffff', meBorder: '1px solid rgba(255,255,255,.06)',
      meRadius: '18px 18px 4px 18px', meShadow: '0 4px 12px -8px rgba(0,0,0,.6)',
      themBg: '#1f2532', themFg: '#eef1f6', themBorder: '1px solid rgba(255,255,255,.06)',
      themRadius: '18px 18px 18px 4px',
      sendShape: 'circle', sendBg: '#3b7be0', sendFg: '#ffffff',
      sendShadow: '0 6px 16px -8px rgba(59,123,224,.65)',
      compBg: '#181d27', compBorder: '1px solid rgba(255,255,255,.08)', compRadius: '24px',
      chipBg: 'rgba(255,255,255,.07)', chipFg: 'rgba(238,241,246,.65)',
      deco: 'none', decoTint: 'rgba(125,180,255,.2)', weight: 450
    },
    {
      id: 'porcelain', name: 'بورسلين', hint: 'أبيض صافي وكلاسيك',
      style: 'classic', mode: 'light', blur: '14px',
      wall: 'linear-gradient(180deg,#f7f8fa 0%,#eff1f5 100%)',
      ink: '#17191f', inkDim: 'rgba(23,25,31,.58)',
      headBg: '#ffffff', headBorder: 'rgba(0,0,0,.08)', logo: '#17191f',
      meBg: '#17191f', meFg: '#ffffff', meBorder: '1px solid rgba(0,0,0,.08)',
      meRadius: '18px 18px 4px 18px', meShadow: '0 4px 14px -10px rgba(0,0,0,.45)',
      themBg: '#ffffff', themFg: '#17191f', themBorder: '1px solid rgba(0,0,0,.08)',
      themRadius: '18px 18px 18px 4px',
      sendShape: 'circle', sendBg: '#17191f', sendFg: '#ffffff',
      sendShadow: '0 6px 16px -8px rgba(0,0,0,.45)',
      compBg: '#ffffff', compBorder: '1px solid rgba(0,0,0,.10)', compRadius: '24px',
      chipBg: 'rgba(0,0,0,.05)', chipFg: 'rgba(23,25,31,.62)',
      deco: 'none', decoTint: 'rgba(0,0,0,.05)', weight: 450
    },
    {
      id: 'ink', name: 'حبر', hint: 'ورق وأسود أنيق',
      style: 'classic', mode: 'light', blur: '10px',
      wall: 'linear-gradient(180deg,#f6f3ec 0%,#efe9dd 100%)',
      ink: '#15130f', inkDim: 'rgba(21,19,15,.58)',
      headBg: 'rgba(252,250,245,.92)', headBorder: 'rgba(0,0,0,.10)', logo: '#15130f',
      meBg: '#15130f', meFg: '#f8f5ee', meBorder: '1px solid rgba(0,0,0,.2)',
      meRadius: '10px 10px 2px 10px', meShadow: '0 4px 12px -8px rgba(0,0,0,.5)',
      themBg: 'rgba(255,255,255,.92)', themFg: '#15130f', themBorder: '1px solid rgba(0,0,0,.11)',
      themRadius: '10px 10px 10px 2px',
      sendShape: 'rect', sendBg: '#15130f', sendFg: '#f8f5ee',
      sendShadow: '0 6px 16px -8px rgba(0,0,0,.5)',
      compBg: 'rgba(255,253,248,.94)', compBorder: '1px solid rgba(0,0,0,.14)', compRadius: '14px',
      chipBg: 'rgba(0,0,0,.06)', chipFg: 'rgba(21,19,15,.58)',
      deco: 'grain', decoTint: 'rgba(0,0,0,.05)', weight: 450
    },
    {
      id: 'paper', name: 'ورق', hint: 'دفتر وقلم كلاسيك',
      style: 'classic', mode: 'light', blur: '8px',
      wall: 'linear-gradient(180deg,#fbf8f1 0%,#f4efe3 60%,#ece5d5 100%)',
      ink: '#2b2b33', inkDim: 'rgba(43,43,51,.58)',
      headBg: 'rgba(255,253,248,.92)', headBorder: 'rgba(0,0,0,.09)', logo: '#2f6f6a',
      meBg: '#2f6f6a', meFg: '#f6fbfa', meBorder: '1px solid rgba(0,0,0,.12)',
      meRadius: '14px 14px 4px 14px', meShadow: '0 6px 14px -10px rgba(47,111,106,.65)',
      themBg: '#fffdf8', themFg: '#2b2b33', themBorder: '1px solid rgba(0,0,0,.11)',
      themRadius: '14px 14px 14px 4px',
      sendShape: 'rect', sendBg: '#2f6f6a', sendFg: '#f6fbfa',
      sendShadow: '0 6px 14px -8px rgba(47,111,106,.55)',
      compBg: 'rgba(255,255,255,.94)', compBorder: '1px solid rgba(0,0,0,.13)', compRadius: '12px',
      chipBg: 'rgba(0,0,0,.05)', chipFg: 'rgba(43,43,51,.58)',
      deco: 'lines', decoTint: 'rgba(47,111,106,.16)', weight: 450,
      font: "'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif"
    },
    {
      id: 'terminal', name: 'ترمينال', hint: 'شاشة خضرا كلاسيك',
      style: 'classic', mode: 'dark', blur: '6px',
      wall: 'linear-gradient(180deg,#040a06 0%,#020604 100%)',
      ink: '#b8ffc6', inkDim: 'rgba(184,255,198,.62)',
      headBg: 'rgba(3,9,5,.90)', headBorder: 'rgba(110,255,150,.24)', logo: '#4dff88',
      meBg: 'rgba(77,255,136,.14)', meFg: '#dcffe6', meBorder: '1px solid rgba(77,255,136,.5)',
      meRadius: '4px', meShadow: 'none',
      themBg: 'rgba(0,0,0,.48)', themFg: '#b8ffc6', themBorder: '1px solid rgba(110,255,150,.22)',
      themRadius: '4px',
      sendShape: 'rect', sendBg: '#4dff88', sendFg: '#04140a',
      sendShadow: '0 0 18px -6px rgba(77,255,136,.8)',
      compBg: 'rgba(2,9,4,.94)', compBorder: '1px solid rgba(110,255,150,.28)', compRadius: '6px',
      chipBg: 'rgba(77,255,136,.08)', chipFg: 'rgba(184,255,198,.68)',
      deco: 'scan', decoTint: 'rgba(77,255,136,.07)', weight: 400,
      font: "ui-monospace,'SFMono-Regular',Menlo,Consolas,monospace"
    },
    {
      id: 'brutal', name: 'بوتقة', hint: 'جرافيك صريح ومميز',
      style: 'classic', mode: 'light', blur: '0px',
      wall: 'linear-gradient(160deg,#f5f0e2 0%,#efe8d6 100%)',
      ink: '#12100c', inkDim: 'rgba(18,16,12,.64)',
      headBg: '#ffe14d', headBorder: '#12100c', logo: '#12100c',
      meBg: '#12100c', meFg: '#fff8e1', meBorder: '2px solid #12100c',
      meRadius: '6px', meShadow: '4px 4px 0 #ffe14d',
      themBg: '#ffffff', themFg: '#12100c', themBorder: '2px solid #12100c',
      themRadius: '6px',
      sendShape: 'rect', sendBg: '#ff5d3b', sendFg: '#12100c',
      sendShadow: '4px 4px 0 #12100c',
      compBg: '#ffffff', compBorder: '2px solid #12100c', compRadius: '8px',
      chipBg: 'rgba(18,16,12,.08)', chipFg: 'rgba(18,16,12,.72)',
      deco: 'dots', decoTint: 'rgba(18,16,12,.16)', weight: 600
    }
  ];

  T.byId = function (id) {
    for (var i = 0; i < T.list.length; i++) if (T.list[i].id === id) return T.list[i];
    return T.list[0];
  };

  /* ---------- decorations ---------- */
  function stars(tint) {
    var s = '', i;
    for (i = 0; i < 24; i++) {
      var x = (i * 37 + 11) % 100, y = (i * 61 + 7) % 100, sz = 1.5 + (i % 3);
      s += '<i class="d d-star" style="left:' + x + '%;top:' + y + '%;width:' + sz + 'px;height:' + sz +
        'px;animation-delay:' + ((i % 9) * 0.45).toFixed(2) + 's;background:' + tint + '"></i>';
    }
    return s;
  }
  function prism(tint) {
    return '<i class="d d-prism d-prism1" style="background:linear-gradient(125deg,transparent 20%,' + tint + ' 50%,transparent 80%)"></i>' +
      '<i class="d d-prism d-prism2" style="background:linear-gradient(235deg,transparent 20%,' + tint + ' 50%,transparent 80%)"></i>';
  }
  function bokeh(tint) {
    var s = '', i;
    for (i = 0; i < 7; i++) {
      var sz = 70 + (i * 37) % 130;
      s += '<i class="d d-bokeh" style="left:' + ((i * 43) % 90) + '%;top:' + ((i * 29) % 85) +
        '%;width:' + sz + 'px;height:' + sz + 'px;background:radial-gradient(circle,' + tint +
        ',transparent 70%);animation-delay:' + (i * 1.5).toFixed(1) + 's"></i>';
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
  function grain() {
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
      stars('rgba(255,255,255,.75)');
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
      case 'prism': return prism(tint);
      case 'bokeh': return bokeh(tint);
      case 'petals': return petals(tint);
      case 'leaves': return leaves(tint);
      case 'waves': return waves(tint);
      case 'grid': return grid(tint);
      case 'grain': return grain();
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
    circle: 'border-radius:50%;width:44px;height:44px;',
    pill: 'border-radius:999px;width:54px;height:44px;',
    squircle: 'border-radius:15px;width:44px;height:44px;',
    rect: 'border-radius:11px;width:48px;height:44px;'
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

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    s = Math.max(0, Math.min(1, s / 100));
    l = Math.max(0, Math.min(1, l / 100));
    if (s === 0) return [l * 255, l * 255, l * 255];
    function hue2rgb(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [hue2rgb(p, q, h + 1 / 3) * 255, hue2rgb(p, q, h) * 255, hue2rgb(p, q, h - 1 / 3) * 255];
  }

  function anyColorLum(str) {
    str = String(str || '').trim();
    if (str.charAt(0) === '#') return hexLum(str);
    var rgb = /^rgba?\(([^)]+)\)$/i.exec(str);
    var ch = null;
    if (rgb) {
      var p = rgb[1].split(',').map(function (x) { return parseFloat(x); });
      if (p.length >= 3) ch = [p[0] / 255, p[1] / 255, p[2] / 255];
    } else {
      var hsl = /^hsla?\(([^)]+)\)$/i.exec(str);
      if (hsl) {
        var hp = hsl[1].split(',').map(function (x) { return parseFloat(x); });
        if (hp.length >= 3) {
          var conv = hslToRgb(hp[0], hp[1], hp[2]);
          ch = [conv[0] / 255, conv[1] / 255, conv[2] / 255];
        }
      }
    }
    if (!ch) return null;
    var lin = ch.map(function (u) {
      return u <= 0.03928 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function safeSendFg(t) {
    var stops = String(t.sendBg || '').match(/#[0-9a-f]{3,6}|rgba?\([^)]+\)|hsla?\([^)]+\)/gi) || [];
    var lums = stops.map(anyColorLum).filter(function (v) { return v !== null; });
    if (!lums.length) return t.sendFg;
    function worst(fgL) {
      return lums.reduce(function (m, bgL) { return Math.min(m, contrast(fgL, bgL)); }, 99);
    }
    var fgL = anyColorLum(String(t.sendFg || ''));
    if (fgL !== null && worst(fgL) >= 4.5) return t.sendFg;
    return worst(hexLum('#0d0b10')) >= worst(1) ? '#0d0b10' : '#ffffff';
  }

  function parseColor(v) {
    v = String(v || '').trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      return [((n >> 16) & 255), ((n >> 8) & 255), (n & 255), 1];
    }
    var r = /^rgba?\(([^)]+)\)$/i.exec(v);
    if (r) {
      var p = r[1].split(',').map(function (x) { return parseFloat(x); });
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    }
    return null;
  }

  function over(fg, bg) {
    var a = fg[3];
    return [Math.round(fg[0] * a + bg[0] * (1 - a)),
            Math.round(fg[1] * a + bg[1] * (1 - a)),
            Math.round(fg[2] * a + bg[2] * (1 - a))];
  }

  /* the header must be opaque: lay its translucent tint over the wallpaper's own tone */
  function solidHead(t) {
    var fg = parseColor(t.headBg);
    if (!fg) return t.headBg;
    var found = String(t.wall || '').match(/#[0-9a-f]{3,6}|rgba?\([^)]+\)/i);
    var base = (found && parseColor(found[0])) || [7, 8, 12, 1];
    var c = over(fg, base);
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }

  function strongDim(ink, dim) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(ink || ''));
    if (!m) return dim;
    var n = parseInt(m[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',.78)';
  }

  T.apply = function (t) {
    var chat = document.getElementById('chat');
    var box = document.getElementById('messages');
    var root = document.documentElement;
    if (!chat) return;
    var light = !isLightInk(t.ink);
    var glass = t.style !== 'classic';
    var blur = t.blur || (glass ? '22px' : '12px');
    var headBorderVal = String(t.headBorder || '');
    if (headBorderVal && !/solid/i.test(headBorderVal)) headBorderVal = '1px solid ' + headBorderVal;

    var vars = {
      '--ink': t.ink, '--ink-dim': t.inkDim,
      '--head-bg': t.headBg, '--head-border': t.headBorder, '--head-border-full': headBorderVal || '1px solid rgba(255,255,255,.1)',
      '--logo': t.logo,
      '--me-bg': t.meBg, '--me-fg': t.meFg, '--me-border': t.meBorder, '--me-radius': t.meRadius,
      '--me-shadow': t.meShadow || 'none',
      '--them-bg': t.themBg, '--them-fg': t.themFg, '--them-border': t.themBorder, '--them-radius': t.themRadius,
      '--send-bg': t.sendBg, '--send-fg': safeSendFg(t), '--send-shadow': t.sendShadow || 'none',
      '--comp-bg': t.compBg, '--comp-border': t.compBorder, '--comp-radius': t.compRadius,
      '--chip-bg': t.chipBg, '--chip-fg': t.chipFg,
      '--input-bg': light ? 'rgba(0,0,0,.045)' : 'rgba(255,255,255,.07)',
      '--glass-blur': blur,
      '--glass-sat': glass ? '160%' : '110%',
      '--glass-sheen': glass ? (light ? 'rgba(255,255,255,.65)' : 'rgba(255,255,255,.14)') : 'transparent',
      '--wall': t.wall, '--bubble-weight': String(t.weight || 480),
      '--font-chat': t.font || 'inherit',
      '--ink-dim2': strongDim(t.ink, t.inkDim),
      '--head-solid': solidHead(t),
      '--scrim': light ? 'rgba(18,22,30,.28)' : 'rgba(4,5,8,.56)',
      '--err-fg': light ? '#9a1829' : '#ff9aa4',
      '--ok-fg': light ? '#0d6a3c' : '#57e2a0',
      '--sheet-bg': light ? 'rgba(255,255,255,.86)' : 'rgba(14,17,26,.84)',
      '--menu-bg': light ? 'rgba(255,255,255,.94)' : 'rgba(16,19,28,.94)',
      '--link-bg': light ? 'rgba(0,0,0,.065)' : 'rgba(255,255,255,.11)',
      '--link-border': light ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.20)'
    };
    for (var k in vars) if (vars.hasOwnProperty(k)) root.style.setProperty(k, vars[k]);
    /* the games live in their own frames: hand them the live palette */
    try { localStorage.setItem('xl7.theme.live', JSON.stringify(vars)); } catch (e) { /* full */ }
    chat.setAttribute('data-theme', t.id || 'photo');
    chat.setAttribute('data-style', glass ? 'glass' : 'classic');
    chat.setAttribute('data-mode', light ? 'light' : 'dark');
    chat.setAttribute('data-send', t.sendShape || 'circle');
    root.setAttribute('data-mode', light ? 'light' : 'dark');
    root.setAttribute('data-style', glass ? 'glass' : 'classic');

    var send = document.getElementById('btn-send');
    if (send) {
      var shapeCss = SHAPES[t.sendShape] || SHAPES.circle;
      var rm = /border-radius:([^;]+)/.exec(shapeCss);
      var wm = /width:([^;]+)/.exec(shapeCss);
      var hm = /height:([^;]+)/.exec(shapeCss);
      if (rm) send.style.borderRadius = rm[1];
      if (wm) send.style.width = wm[1];
      if (hm) send.style.height = hm[1];
    }

    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      var bgMatch = String(t.wall || '').match(/#[0-9a-f]{6}/i);
      if (bgMatch) metaTheme.setAttribute('content', bgMatch[0]);
    }

    var decoKey = String(t.deco || '') + '|' + String(t.decoTint || 'rgba(255,255,255,.4)');
    var decoHtml = T.deco(t.deco, t.decoTint || 'rgba(255,255,255,.4)');
    ['deco', 'gate-deco', 'games-deco'].forEach(function (id) {
      var node = document.getElementById(id);
      if (node && node.dataset.decoKey !== decoKey) {
        node.dataset.decoKey = decoKey;
        node.innerHTML = decoHtml;
      }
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
    sr /= n; sg /= n; sb /= n;
    var L = lum / n;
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
    var inkDim = dark ? 'rgba(246,243,236,.64)' : 'rgba(23,21,18,.60)';
    var themBg = dark ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.72)';
    var themFg = dark ? '#f2efe7' : '#171512';
    var veil = dark ? 'rgba(6,7,11,.50)' : 'rgba(255,255,255,.42)';
    var deco = satAvg < 0.14 ? 'grain'
      : bestH < 60 || bestH >= 330 ? 'bokeh'
      : bestH < 160 ? 'leaves'
      : bestH < 260 ? 'stars' : 'petals';
    /* each photo gets its own bubble shape + send button, derived from its own colours */
    var SHAPES = ['circle', 'squircle', 'pill', 'rect'];
    var RADII = [
      { me: '20px 20px 6px 20px', them: '20px 20px 20px 6px' },
      { me: '16px 16px 16px 4px', them: '16px 16px 16px 16px' },
      { me: '999px 999px 999px 12px', them: '999px 999px 999px 999px' },
      { me: '12px 12px 12px 2px', them: '12px 12px 2px 12px' }
    ];
    var shapeIdx = Math.abs(Math.round(bestH / 90 + satAvg * 3 + L * 2)) % SHAPES.length;
    var shapeSet = { sendShape: SHAPES[shapeIdx], meRadius: RADII[shapeIdx].me, themRadius: RADII[shapeIdx].them };
    var tint = 'hsla(' + bestH + ',' + Math.round(Math.min(80, Math.max(35, satAvg * 120))) + '%,' +
      (dark ? 72 : 46) + '%,.46)';

    return {
      id: 'photo', name: 'صورتي', hint: 'ثيم زجاجي من صورتك',
      style: 'glass', mode: dark ? 'dark' : 'light', blur: '24px',
      wall: veil,
      ink: ink, inkDim: inkDim,
      headBg: dark ? 'rgba(8,9,14,.48)' : 'rgba(255,255,255,.58)',
      headBorder: dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.09)',
      logo: accent,
      meBg: 'linear-gradient(140deg,' + accent + ',' + accent2 + ')',
      meFg: dark ? '#0d0b10' : '#ffffff',
      meBorder: '1px solid rgba(255,255,255,.22)',
      meRadius: shapeSet.meRadius,
      meShadow: '0 8px 22px -10px ' + accent,
      themBg: themBg, themFg: themFg,
      themBorder: dark ? '1px solid rgba(255,255,255,.14)' : '1px solid rgba(0,0,0,.10)',
      themRadius: shapeSet.themRadius,
      sendShape: shapeSet.sendShape,
      sendBg: 'linear-gradient(140deg,' + accent + ',' + accent2 + ')',
      sendFg: dark ? '#0d0b10' : '#ffffff',
      sendShadow: '0 10px 24px -8px ' + accent,
      compBg: dark ? 'rgba(8,10,16,.56)' : 'rgba(255,255,255,.72)',
      compBorder: dark ? '1px solid rgba(255,255,255,.14)' : '1px solid rgba(0,0,0,.10)',
      compRadius: '26px',
      chipBg: dark ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.68)',
      chipFg: inkDim,
      deco: deco, decoTint: tint, weight: 480,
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
