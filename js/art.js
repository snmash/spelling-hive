/* Spelling Hive — drawings: the bee and the button icons (all original SVG). */
(function () {
  'use strict';
  var uid = 0;

  // mood: happy | cheer | sleepy | think ; queen: true adds a crown ; hue: stripe colour for bee friends
  function bee(o) {
    o = o || {};
    var id = 'bee' + (++uid), mood = o.mood || 'happy', stripe = o.stripe || '#3A2412', body = o.body || '#FFC233';
    var eyes, mouth, extra = '';
    if (mood === 'sleepy') {
      eyes = '<path d="M47 60 q7 6 14 0" /><path d="M79 60 q7 6 14 0" />';
      mouth = '<ellipse cx="70" cy="75" rx="3.5" ry="4.5" fill="#3A2412" stroke="none"/>';
      extra = '<g class="zzz" fill="#CFE8FF" font-family="Andika, sans-serif" font-weight="700"><text x="104" y="34" font-size="18">z</text><text x="116" y="20" font-size="13">z</text></g>';
    } else if (mood === 'cheer') {
      eyes = '<path d="M47 62 q7 -9 14 0" /><path d="M79 62 q7 -9 14 0" />';
      mouth = '<path d="M59 70 q11 16 22 0 z" fill="#7A2E2E" stroke="#3A2412" stroke-width="2.5"/>';
    } else if (mood === 'think') {
      eyes = '<circle cx="55" cy="58" r="6" fill="#3A2412" stroke="none"/><circle cx="87" cy="58" r="6" fill="#3A2412" stroke="none"/><circle cx="57" cy="56" r="2" fill="#fff" stroke="none"/><circle cx="89" cy="56" r="2" fill="#fff" stroke="none"/>';
      mouth = '<path d="M62 76 h14" />';
    } else {
      eyes = '<circle cx="54" cy="59" r="6.5" fill="#3A2412" stroke="none"/><circle cx="86" cy="59" r="6.5" fill="#3A2412" stroke="none"/><circle cx="56.5" cy="56.5" r="2.2" fill="#fff" stroke="none"/><circle cx="88.5" cy="56.5" r="2.2" fill="#fff" stroke="none"/>';
      mouth = '<path d="M60 71 q10 10 20 0" />';
    }
    var crown = o.queen
      ? '<path d="M50 30 l4 -20 l9 12 l7 -16 l7 16 l9 -12 l4 20 z" fill="#FFD766" stroke="#C98A12" stroke-width="2.5" stroke-linejoin="round"/><circle cx="70" cy="7" r="3.6" fill="#FF8FA3" stroke="none"/><circle cx="54" cy="10" r="3" fill="#8FD3FF" stroke="none"/><circle cx="86" cy="10" r="3" fill="#8FD3FF" stroke="none"/>'
      : '<path d="M58 36 q-6 -14 -14 -20" /><path d="M82 36 q6 -14 14 -20" /><circle cx="43" cy="15" r="4.5" fill="#3A2412" stroke="none"/><circle cx="97" cy="15" r="4.5" fill="#3A2412" stroke="none"/>';
    return '<svg class="bee bee-' + mood + '" viewBox="0 0 140 124" aria-hidden="true">' +
      '<g class="wing wing-l"><ellipse cx="26" cy="54" rx="20" ry="30" transform="rotate(-28 26 54)" fill="#E6F4FF" fill-opacity=".9" stroke="#A9D2F5" stroke-width="2.5"/></g>' +
      '<g class="wing wing-r"><ellipse cx="114" cy="54" rx="20" ry="30" transform="rotate(28 114 54)" fill="#E6F4FF" fill-opacity=".9" stroke="#A9D2F5" stroke-width="2.5"/></g>' +
      '<defs><clipPath id="' + id + '"><ellipse cx="70" cy="74" rx="42" ry="40"/></clipPath></defs>' +
      '<ellipse cx="70" cy="74" rx="42" ry="40" fill="' + body + '"/>' +
      '<g clip-path="url(#' + id + ')"><path d="M20 88 q50 14 100 0 v11 q-50 14 -100 0 z" fill="' + stripe + '"/><path d="M26 108 q44 12 88 0 v12 h-88 z" fill="' + stripe + '"/>' +
      '<ellipse cx="52" cy="52" rx="26" ry="16" fill="#fff" fill-opacity=".22"/></g>' +
      '<ellipse cx="70" cy="74" rx="42" ry="40" fill="none" stroke="#C47A0A" stroke-width="2.5"/>' +
      '<circle cx="44" cy="72" r="6" fill="#FF8FA3" fill-opacity=".65"/><circle cx="96" cy="72" r="6" fill="#FF8FA3" fill-opacity=".65"/>' +
      '<g fill="none" stroke="#3A2412" stroke-width="3.2" stroke-linecap="round">' + crown + eyes + mouth + '</g>' + extra + '</svg>';
  }

  var P = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  var icons = {
    speaker: '<path d="M8 18 h7 l9 -8 v28 l-9 -8 h-7 z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M30 17 q5 7 0 14" ' + P + '/><path d="M35 11 q10 13 0 26" ' + P + '/>',
    turtle: '<path d="M8 31 Q8 12 24.5 12 Q40 12 40 31 Z" fill="currentColor"/><path d="M16 29 Q17 19 24 14 M24.5 29 V13.5 M33 29 Q32 19 25 14" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/><path d="M37 24 h5 a4.6 4.6 0 0 1 0 9.2 h-5 z" fill="currentColor"/><circle cx="43" cy="27" r="1.3" fill="#fff"/><rect x="12" y="29" width="7" height="10" rx="3.2" fill="currentColor"/><rect x="29" y="29" width="7" height="10" rx="3.2" fill="currentColor"/><path d="M9 29 L3.5 33 L9 33 Z" fill="currentColor"/>',
    home: '<path d="M7 24 l17 -15 l17 15" ' + P + '/><path d="M12 22 v17 h24 v-17" ' + P + '/><path d="M21 39 v-9 h6 v9" ' + P + '/>',
    help: '<path d="M6 18 h6 l8 -7 v26 l-8 -7 h-6 z" fill="currentColor"/><path d="M27 17 q1 -7 8 -7 q8 0 8 7 q0 5 -5 7 q-3 2 -3 6" ' + P + '/><circle cx="35" cy="38" r="2.2" fill="currentColor"/>',
    erase: '<path d="M17 10 h23 v28 h-23 l-12 -14 z" ' + P + '/><path d="M22 18 l12 12 M34 18 l-12 12" ' + P + '/>',
    check: '<path d="M8 25 l11 11 l21 -24" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
    next: '<path d="M8 24 h30 M27 12 l12 12 l-12 12" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
    play: '<path d="M15 8 l26 16 l-26 16 z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>',
    gear: '<circle cx="24" cy="24" r="7" ' + P + '/><path d="M24 5 v6 M24 37 v6 M5 24 h6 M37 24 h6 M10.5 10.5 l4.3 4.3 M33.2 33.2 l4.3 4.3 M10.5 37.5 l4.3 -4.3 M33.2 14.8 l4.3 -4.3" ' + P + '/>',
    crown: '<path d="M7 36 l3 -22 l9 11 l5 -15 l5 15 l9 -11 l3 22 z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    close: '<path d="M12 12 l24 24 M36 12 l-24 24" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
    mic: '<rect x="18" y="6" width="12" height="22" rx="6" fill="currentColor"/><path d="M12 22 q0 12 12 12 q12 0 12 -12 M24 34 v8 M17 42 h14" ' + P + '/>',
    drop: '<path d="M24 5 q13 16 13 25 a13 13 0 0 1 -26 0 q0 -9 13 -25 z" fill="currentColor"/>',
    bubble: '<path d="M8 10 h32 a4 4 0 0 1 4 4 v16 a4 4 0 0 1 -4 4 h-17 l-9 8 v-8 h-6 a4 4 0 0 1 -4 -4 v-16 a4 4 0 0 1 4 -4 z" fill="currentColor"/><path d="M14 19 h20 M14 26 h13" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>',
    game: '<circle cx="17" cy="29" r="12" ' + P + '/><circle cx="35" cy="15" r="8" ' + P + '/><circle cx="38" cy="36" r="5" ' + P + '/><path d="M11 25 q2 -5 7 -6" ' + P + '/>',
    ear: '<path d="M14 22 q0 -13 12 -13 q11 0 11 11 q0 6 -5 9 q-4 3 -4 7 q0 5 -5 5 q-4 0 -5 -4" ' + P + '/><path d="M21 22 q0 -6 5 -6 q5 0 5 5" ' + P + '/>'
  };
  function icon(name, cls) {
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 48 48" aria-hidden="true">' + (icons[name] || '') + '</svg>';
  }

  window.Hive = window.Hive || {};
  window.Hive.Art = { bee: bee, icon: icon };
})();
