/* Xl7 — custom emoji.
   One visual language: flat "clay" tiles, 64x64, no outlines, one accent per
   family, three ink weights. Everything is generated from primitives so the
   set can grow without redrawing anything, and the palette reads from the
   theme variables so each wallpaper tints the same set. */
(function () {
  'use strict';

  var C = {
    face: '#ffc94d', faceDeep: '#f2a92b',
    ink: '#2b1c12', white: '#ffffff',
    red: '#ef4b5d', rose: '#ff8fb1', blue: '#3fa9f5', sky: '#8fd6ff',
    green: '#57c98a', leaf: '#2f9e63', sun: '#ffb02e', violet: '#a78bfa',
    brown: '#a9663c', grey: '#9aa3b2'
  };

  function svg(inner, bg) {
    return '<svg class="xl7-emo" viewBox="0 0 64 64" aria-hidden="true">' +
      '<rect width="64" height="64" rx="18" fill="' + bg + '"/>' + inner + '</svg>';
  }

  /* ---------- face primitives ---------- */
  function eyes(kind, ink) {
    ink = ink || C.ink;
    switch (kind) {
      case 'closed': return '<path d="M20 30q5-5 10 0" stroke="' + ink + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M34 30q5-5 10 0" stroke="' + ink + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
      case 'wide': return '<circle cx="25" cy="29" r="5" fill="' + C.white + '"/><circle cx="39" cy="29" r="5" fill="' + C.white + '"/>' +
        '<circle cx="25" cy="29" r="2.6" fill="' + ink + '"/><circle cx="39" cy="29" r="2.6" fill="' + ink + '"/>';
      case 'happy': return '<path d="M19 31q6-9 12 0" stroke="' + ink + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>' +
        '<path d="M33 31q6-9 12 0" stroke="' + ink + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
      case 'wink': return '<circle cx="25" cy="30" r="3.4" fill="' + ink + '"/>' +
        '<path d="M34 30q5-5 10 0" stroke="' + ink + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
      case 'heart': return '<path d="M25 33c-4-4-7-6-7-9a3.6 3.6 0 016-2 3.6 3.6 0 016 2c0 3-3 5-7 9z" fill="' + C.red + '"/>' +
        '<path d="M45 33c-4-4-7-6-7-9a3.6 3.6 0 016-2 3.6 3.6 0 016 2c0 3-3 5-7 9z" fill="' + C.red + '"/>';
      case 'star': return '<path d="M25 22l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="' + ink + '"/>' +
        '<path d="M41 22l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="' + ink + '"/>';
      case 'side': return '<circle cx="29" cy="30" r="3.4" fill="' + ink + '"/><circle cx="43" cy="30" r="3.4" fill="' + ink + '"/>';
      default: return '<circle cx="25" cy="30" r="3.6" fill="' + ink + '"/><circle cx="39" cy="30" r="3.6" fill="' + ink + '"/>';
    }
  }

  function mouth(kind, ink) {
    ink = ink || C.ink;
    switch (kind) {
      case 'smile': return '<path d="M24 40q8 7 16 0" stroke="' + ink + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
      case 'big': return '<path d="M23 39h18q-1 10-9 10t-9-10z" fill="' + ink + '"/><path d="M27 46q5 3 10 0" stroke="' + C.rose + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
      case 'open': return '<ellipse cx="32" cy="43" rx="7" ry="8" fill="' + ink + '"/>';
      case 'flat': return '<path d="M25 43h14" stroke="' + ink + '" stroke-width="3.4" stroke-linecap="round"/>';
      case 'frown': return '<path d="M24 46q8-7 16 0" stroke="' + ink + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
      case 'kiss': return '<path d="M27 41q5-3 10 0-5 7-10 0z" fill="' + C.red + '"/>';
      case 'tongue': return '<path d="M23 39h18q-1 7-9 7t-9-7z" fill="' + ink + '"/><path d="M29 46q3 6 6 0z" fill="' + C.rose + '"/>';
      case 'wavy': return '<path d="M24 43q4-4 8 0t8 0" stroke="' + ink + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
      default: return '<path d="M24 40q8 7 16 0" stroke="' + ink + '" stroke-width="3.6" fill="none" stroke-linecap="round"/>';
    }
  }

  function face(opts) {
    var b = opts.base || C.face;
    var inner = '<circle cx="32" cy="32" r="24" fill="' + b + '"/>' +
      '<ellipse cx="32" cy="22" rx="18" ry="10" fill="' + C.white + '" opacity=".16"/>' +
      eyes(opts.eyes) + mouth(opts.mouth);
    if (opts.blush) inner += '<ellipse cx="18" cy="38" rx="5" ry="3" fill="' + C.rose + '" opacity=".65"/>' +
      '<ellipse cx="46" cy="38" rx="5" ry="3" fill="' + C.rose + '" opacity=".65"/>';
    if (opts.tear) inner += '<path d="M21 34c2 4 3 6 0 7s-4-3 0-7z" fill="' + C.blue + '"/>';
    if (opts.tears) inner += '<path d="M18 34c2 4 3 6 0 7s-4-3 0-7z" fill="' + C.blue + '"/>' +
      '<path d="M46 34c2 4 3 6 0 7s-4-3 0-7z" fill="' + C.blue + '"/>';
    if (opts.sweat) inner += '<path d="M48 26c2 4 3 6 0 7s-4-3 0-7z" fill="' + C.sky + '"/>';
    if (opts.heart) inner += '<path d="M47 20c-3-3-6-4-6-7a3 3 0 015-1.6A3 3 0 0151 13c0 3-3 4-4 7z" fill="' + C.red + '"/>';
    return svg(inner, opts.bg || 'rgba(255,255,255,.06)');
  }

  /* ---------- object primitives ---------- */
  function heart(c) {
    return svg('<path d="M32 52C18 42 12 34 12 26a10 10 0 0118-6 10 10 0 0118 6c0 8-6 16-16 26z" fill="' + (c || C.red) + '"/>' +
      '<ellipse cx="24" cy="22" rx="6" ry="4" fill="#fff" opacity=".35"/>');
  }
  function star(c) {
    return svg('<path d="M32 10l6.6 14.2 15.4 2-11.4 10.6 3 15.2L32 44.8 18.4 52l3-15.2L10 26.2l15.4-2z" fill="' + (c || C.sun) + '"/>');
  }
  function sun() {
    var rays = '';
    for (var i = 0; i < 8; i++) {
      rays += '<rect x="30.5" y="4" width="3" height="8" rx="1.5" fill="' + C.sun + '" transform="rotate(' + (i * 45) + ' 32 32)"/>';
    }
    return svg(rays + '<circle cx="32" cy="32" r="13" fill="' + C.sun + '"/><circle cx="27" cy="29" r="2" fill="#2b1c12"/><circle cx="37" cy="29" r="2" fill="#2b1c12"/><path d="M27 36q5 4 10 0" stroke="#2b1c12" stroke-width="2.6" fill="none" stroke-linecap="round"/>');
  }
  function moon() {
    return svg('<path d="M40 8a24 24 0 100 48 26 26 0 010-48z" fill="#f7e7b0"/><circle cx="26" cy="24" r="2.6" fill="#e2cf8f"/><circle cx="22" cy="36" r="3.4" fill="#e2cf8f"/>');
  }
  function cloud(c) {
    return svg('<path d="M18 44a10 10 0 010-20 14 14 0 0126-3 9 9 0 011 17z" fill="' + (c || C.white) + '" opacity=".92"/>');
  }
  function rain() {
    return svg('<path d="M18 38a10 10 0 010-20 14 14 0 0126-3 9 9 0 011 17z" fill="' + C.white + '" opacity=".92"/>' +
      '<rect x="20" y="44" width="3.4" height="8" rx="1.7" fill="' + C.blue + '"/><rect x="30" y="46" width="3.4" height="8" rx="1.7" fill="' + C.blue + '"/><rect x="40" y="44" width="3.4" height="8" rx="1.7" fill="' + C.blue + '"/>');
  }
  function fire() {
    return svg('<path d="M32 8c10 12 16 17 16 26a16 16 0 11-32 0c0-7 5-12 9-17 2 5 5 7 7 4 2-4 0-9 0-13z" fill="#ff7a3d"/>' +
      '<path d="M32 30c5 6 8 9 8 13a8 8 0 11-16 0c0-4 3-7 8-13z" fill="#ffc94d"/>');
  }
  function leaf() {
    return svg('<path d="M50 12C30 12 14 22 14 38c0 8 6 14 14 14 16 0 22-18 22-40z" fill="' + C.leaf + '"/>' +
      '<path d="M46 16C34 24 26 34 22 48" stroke="#1f7a49" stroke-width="2.6" fill="none" stroke-linecap="round"/>');
  }
  function flower() {
    var p = '';
    for (var i = 0; i < 6; i++) p += '<ellipse cx="32" cy="16" rx="7" ry="10" fill="' + C.rose + '" transform="rotate(' + (i * 60) + ' 32 32)"/>';
    return svg(p + '<circle cx="32" cy="32" r="7" fill="' + C.sun + '"/>');
  }
  function thumbs(up) {
    return svg('<rect x="12" y="28" width="10" height="24" rx="4" fill="' + C.brown + '"/>' +
      '<path d="M26 30l8-16a5 5 0 019 4l-2 10h9a6 6 0 016 7l-4 12a6 6 0 01-6 4H26z" fill="' + C.face + '"' +
      (up ? '' : ' transform="rotate(180 32 32)"') + '/>');
  }
  function clap() {
    return svg('<path d="M22 26l-4-10a4 4 0 017-3l5 10z" fill="' + C.face + '"/><path d="M42 26l4-10a4 4 0 00-7-3l-5 10z" fill="' + C.faceDeep + '"/>' +
      '<rect x="18" y="26" width="28" height="26" rx="9" fill="' + C.face + '"/><rect x="24" y="34" width="16" height="3" rx="1.5" fill="' + C.faceDeep + '"/>');
  }
  function wave() {
    return svg('<rect x="24" y="10" width="6" height="26" rx="3" fill="' + C.face + '"/><rect x="32" y="8" width="6" height="28" rx="3" fill="' + C.face + '"/><rect x="40" y="12" width="6" height="24" rx="3" fill="' + C.face + '"/>' +
      '<path d="M22 34h26a12 12 0 01-12 20h-2a12 12 0 01-12-12z" fill="' + C.face + '"/>');
  }
  function check() {
    return svg('<circle cx="32" cy="32" r="22" fill="' + C.green + '"/><path d="M21 33l7 7 15-16" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
  }
  function cross() {
    return svg('<circle cx="32" cy="32" r="22" fill="' + C.red + '"/><path d="M24 24l16 16M40 24L24 40" stroke="#fff" stroke-width="5" stroke-linecap="round"/>');
  }
  function bell() {
    return svg('<path d="M32 10a12 12 0 0112 12v9l4 7H16l4-7v-9a12 12 0 0112-12z" fill="' + C.sun + '"/><circle cx="32" cy="46" r="5" fill="' + C.brown + '"/>');
  }
  function gift() {
    return svg('<rect x="12" y="26" width="40" height="26" rx="4" fill="' + C.red + '"/><rect x="28" y="26" width="8" height="26" fill="' + C.sun + '"/>' +
      '<path d="M32 26c-8 0-14-3-14-8a5 5 0 0110-2c2 4 4 10 4 10zm0 0c8 0 14-3 14-8a5 5 0 00-10-2c-2 4-4 10-4 10z" fill="' + C.sun + '"/>');
  }
  function cake() {
    return svg('<rect x="12" y="34" width="40" height="18" rx="5" fill="' + C.rose + '"/><rect x="12" y="30" width="40" height="8" rx="4" fill="' + C.white + '"/>' +
      '<rect x="30" y="14" width="4" height="12" rx="2" fill="' + C.blue + '"/><path d="M32 8c3 3 4 4 4 6a4 4 0 01-8 0c0-2 1-3 4-6z" fill="' + C.sun + '"/>');
  }
  function coffee() {
    return svg('<rect x="12" y="22" width="30" height="28" rx="7" fill="' + C.white + '"/><rect x="12" y="30" width="30" height="20" rx="6" fill="' + C.brown + '"/>' +
      '<path d="M42 28h6a6 6 0 010 12h-6" stroke="' + C.white + '" stroke-width="4" fill="none"/>' +
      '<path d="M22 14c0 4 4 4 4 8M32 14c0 4 4 4 4 8" stroke="' + C.grey + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>');
  }
  function ball() {
    return svg('<circle cx="32" cy="32" r="22" fill="' + C.white + '"/><path d="M32 20l10 7-4 12H26l-4-12z" fill="' + C.ink + '"/>' +
      '<path d="M32 10v10M12 26l10 6M52 26l-10 6M20 50l6-11M44 50l-6-11" stroke="' + C.ink + '" stroke-width="2.4"/>');
  }
  function music() {
    return svg('<circle cx="22" cy="44" r="7" fill="' + C.violet + '"/><rect x="27" y="14" width="4" height="30" fill="' + C.violet + '"/>' +
      '<path d="M31 14c10 2 16 6 16 12v6l-6-3v-3c0-3-4-5-10-6z" fill="' + C.violet + '"/>');
  }
  function camera() {
    return svg('<rect x="10" y="20" width="44" height="30" rx="7" fill="' + C.grey + '"/><circle cx="32" cy="35" r="9" fill="#2b1c12"/><circle cx="32" cy="35" r="5" fill="' + C.sky + '"/>' +
      '<rect x="24" y="14" width="16" height="8" rx="3" fill="' + C.grey + '"/>');
  }
  function mic() {
    return svg('<rect x="26" y="10" width="12" height="24" rx="6" fill="' + C.blue + '"/><path d="M20 32a12 12 0 0024 0" stroke="' + C.blue + '" stroke-width="4" fill="none"/>' +
      '<rect x="30" y="44" width="4" height="8" rx="2" fill="' + C.blue + '"/>');
  }
  function bolt() {
    return svg('<path d="M36 8L16 36h12l-4 20 24-30H34z" fill="' + C.sun + '"/>');
  }
  function crown() {
    return svg('<path d="M12 44l-4-22 14 8 10-16 10 16 14-8-4 22z" fill="' + C.sun + '"/><rect x="12" y="44" width="40" height="8" rx="3" fill="' + C.faceDeep + '"/>');
  }
  function diamond() {
    return svg('<path d="M32 8l20 16-20 32L12 24z" fill="' + C.sky + '"/><path d="M32 8l20 16H12z" fill="#cfefff"/>');
  }
  function money() {
    return svg('<rect x="10" y="20" width="44" height="24" rx="5" fill="' + C.green + '"/><circle cx="32" cy="32" r="7" fill="#0f3d26" opacity=".35"/>' +
      '<path d="M26 32h12M32 26v12" stroke="#0f3d26" stroke-width="2.6" opacity=".6"/>');
  }
  function clock() {
    return svg('<circle cx="32" cy="32" r="22" fill="' + C.white + '"/><circle cx="32" cy="32" r="22" fill="none" stroke="' + C.grey + '" stroke-width="3"/>' +
      '<path d="M32 18v15l10 6" stroke="#2b1c12" stroke-width="3.4" fill="none" stroke-linecap="round"/>');
  }
  function pin() {
    return svg('<path d="M32 8a16 16 0 0116 16c0 12-16 32-16 32S16 36 16 24A16 16 0 0132 8z" fill="' + C.red + '"/><circle cx="32" cy="24" r="6" fill="#fff"/>');
  }
  function book() {
    return svg('<rect x="12" y="14" width="18" height="36" rx="3" fill="' + C.blue + '"/><rect x="34" y="14" width="18" height="36" rx="3" fill="' + C.sky + '"/>' +
      '<rect x="29" y="14" width="6" height="36" fill="' + C.white + '" opacity=".8"/>');
  }
  function gift2() { return gift(); }
  function party() {
    return svg('<path d="M14 50l10-30 20 20z" fill="' + C.violet + '"/><circle cx="42" cy="18" r="4" fill="' + C.sun + '"/><circle cx="50" cy="34" r="3" fill="' + C.rose + '"/><circle cx="30" cy="12" r="2.6" fill="' + C.green + '"/>');
  }
  function phone() {
    return svg('<rect x="20" y="8" width="24" height="48" rx="6" fill="' + C.ink + '"/><rect x="24" y="14" width="16" height="34" rx="2" fill="' + C.sky + '"/>');
  }
  function eye() {
    return svg('<path d="M8 32c8-12 40-12 48 0-8 12-40 12-48 0z" fill="#fff"/><circle cx="32" cy="32" r="8" fill="' + C.blue + '"/><circle cx="32" cy="32" r="4" fill="#101828"/>');
  }

  /* ---------- the set ---------- */
  var E = {
    '😀': face({ eyes: 'happy', mouth: 'smile' }),
    '😃': face({ eyes: 'dot', mouth: 'big' }),
    '😄': face({ eyes: 'happy', mouth: 'big' }),
    '😁': face({ eyes: 'happy', mouth: 'big', blush: true }),
    '😆': face({ eyes: 'closed', mouth: 'big' }),
    '😅': face({ eyes: 'closed', mouth: 'big', sweat: true }),
    '😂': face({ eyes: 'happy', mouth: 'big', tears: true }),
    '🤣': face({ eyes: 'closed', mouth: 'big', tears: true, bg: 'rgba(255,255,255,.1)' }),
    '🙂': face({ eyes: 'dot', mouth: 'smile' }),
    '🙃': face({ eyes: 'dot', mouth: 'smile', bg: 'rgba(255,255,255,.1)' }),
    '😉': face({ eyes: 'wink', mouth: 'smile' }),
    '😊': face({ eyes: 'happy', mouth: 'smile', blush: true }),
    '🥰': face({ eyes: 'heart', mouth: 'smile', blush: true }),
    '😍': face({ eyes: 'heart', mouth: 'big' }),
    '😘': face({ eyes: 'wink', mouth: 'kiss' }),
    '😋': face({ eyes: 'closed', mouth: 'tongue' }),
    '😛': face({ eyes: 'dot', mouth: 'tongue' }),
    '😜': face({ eyes: 'wink', mouth: 'tongue' }),
    '🤪': face({ eyes: 'wide', mouth: 'tongue', bg: 'rgba(255,255,255,.12)' }),
    '🤗': face({ eyes: 'happy', mouth: 'smile', blush: true }),
    '🤔': face({ eyes: 'side', mouth: 'flat' }),
    '😐': face({ eyes: 'dot', mouth: 'flat' }),
    '🙄': face({ eyes: 'side', mouth: 'flat' }),
    '😏': face({ eyes: 'side', mouth: 'smile' }),
    '😴': face({ eyes: 'closed', mouth: 'open' }),
    '😌': face({ eyes: 'closed', mouth: 'smile' }),
    '😔': face({ eyes: 'closed', mouth: 'frown' }),
    '😞': face({ eyes: 'dot', mouth: 'frown' }),
    '😢': face({ eyes: 'closed', mouth: 'frown', tear: true }),
    '😭': face({ eyes: 'closed', mouth: 'big', tears: true }),
    '😤': face({ eyes: 'closed', mouth: 'wavy' }),
    '😡': face({ base: '#f2705c', eyes: 'dot', mouth: 'frown' }),
    '😱': face({ eyes: 'wide', mouth: 'open', bg: 'rgba(255,255,255,.12)' }),
    '🥵': face({ base: '#f2805c', eyes: 'closed', mouth: 'open', sweat: true }),
    '🥶': face({ base: '#8fd6ff', eyes: 'wide', mouth: 'wavy' }),
    '😳': face({ eyes: 'wide', mouth: 'flat', blush: true }),
    '🤯': face({ eyes: 'wide', mouth: 'open', bg: 'rgba(255,255,255,.14)' }),
    '😷': face({ eyes: 'dot', mouth: 'flat', bg: 'rgba(255,255,255,.1)' }),
    '🤒': face({ eyes: 'closed', mouth: 'flat', sweat: true }),
    '🥳': face({ eyes: 'happy', mouth: 'big' }),
    '🥺': face({ eyes: 'wide', mouth: 'wavy', blush: true }),
    '😎': face({ eyes: 'dot', mouth: 'smile', bg: 'rgba(255,255,255,.08)' }),
    '🤝': clap(),
    '❤️': heart(),
    '🧡': heart('#ff9f43'),
    '💚': heart(C.green),
    '💙': heart(C.blue),
    '💜': heart(C.violet),
    '🖤': heart('#2b1c12'),
    '💔': heart('#c9465a'),
    '⭐': star(),
    '✨': star('#ffe38a'),
    '☀️': sun(),
    '🌙': moon(),
    '☁️': cloud(),
    '🌧️': rain(),
    '🔥': fire(),
    '🌿': leaf(),
    '🌸': flower(),
    '👍': thumbs(true),
    '👎': thumbs(false),
    '👏': clap(),
    '👋': wave(),
    '✅': check(),
    '❌': cross(),
    '🔔': bell(),
    '🎁': gift(),
    '🎂': cake(),
    '☕': coffee(),
    '⚽': ball(),
    '🎵': music(),
    '📷': camera(),
    '🎤': mic(),
    '⚡': bolt(),
    '👑': crown(),
    '💎': diamond(),
    '💰': money(),
    '⏰': clock(),
    '📍': pin(),
    '📚': book(),
    '🎉': party(),
    '📱': phone(),
    '👀': eye()
  };

  var GROUPS = [
    { name: 'وشوش', keys: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '🙂', '🙃', '😉', '😊', '🥰', '😍', '😘', '😋', '😛', '😜', '🤪', '🤗', '🤔', '😐', '🙄', '😏', '😴', '😌', '😔', '😞', '😢', '😭', '😤', '😡', '😱', '🥵', '🥶', '😳', '🤯', '😷', '🤒', '🥳', '🥺', '😎'] },
    { name: 'قلوب', keys: ['❤️', '🧡', '💚', '💙', '💜', '🖤', '💔', '✨', '⭐'] },
    { name: 'حياة', keys: ['☀️', '🌙', '☁️', '🌧️', '🔥', '🌿', '🌸', '⚡'] },
    { name: 'إيدين', keys: ['👍', '👎', '👏', '👋', '🤝', '👀'] },
    { name: 'حاجات', keys: ['✅', '❌', '🔔', '🎁', '🎂', '☕', '⚽', '🎵', '📷', '🎤', '👑', '💎', '💰', '⏰', '📍', '📚', '🎉', '📱'] }
  ];

  var RE = /(\p{Extended_Pictographic}(?:\uFE0F)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F)?)*)/gu;

  function html(ch) {
    var s = E[ch];
    if (!s) {
      var bare = ch.replace(/\uFE0F/g, '');
      for (var k in E) if (k.replace(/\uFE0F/g, '') === bare) { s = E[k]; break; }
    }
    return s ? '<span class="xl7-emo-wrap">' + s + '</span>' : null;
  }

  /* replace known emoji in a text node, leaving the rest untouched.
     URLs inside the text become tappable links that open in a new tab. */
  var URL_RE = /((?:https?:\/\/|www\.)[^\s<]+[^\s<.,;:!?"'«»\u060C)\]}])/gi;

  function linkify(escText) {
    if (escText.indexOf('http') < 0 && escText.indexOf('www.') < 0) return escText;
    return escText.replace(URL_RE, function (u) {
      var href = /^https?:\/\//i.test(u) ? u : 'https://' + u;
      href = href.replace(/&amp;/g, '&').replace(/"/g, '%22');
      var label = u;
      return '<a class="chat-link" href="' + href + '" target="_blank" rel="noopener noreferrer nofollow" dir="ltr">' +
        '<span class="cl-text">' + label + '</span>' +
        '<svg class="cl-go" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg></a>';
    });
  }

  function renderText(text) {
    if (!text) return '';
    var out = '', last = 0, m;
    RE.lastIndex = 0;
    while ((m = RE.exec(text))) {
      var rep = html(m[1]);
      if (!rep) continue;
      out += linkify(escape(text.slice(last, m.index))) + rep;
      last = m.index + m[1].length;
    }
    out += linkify(escape(text.slice(last)));
    return out;
  }

  function escape(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  window.XL7Emoji = {
    set: E, groups: GROUPS, count: Object.keys(E).length,
    html: html, renderText: renderText, escape: escape
  };
})();

