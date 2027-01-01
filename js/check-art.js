'use strict';
// Drawings for the check: our own panda and hills, as inline SVG. Decoration only, never a question picture.
(() => {
  const svg = (box, cls, body) => {
    const t = document.createElement('template');
    t.innerHTML = `<svg viewBox="${box}" class="${cls}" aria-hidden="true" focusable="false">${body}</svg>`;
    return t.content.firstChild;
  };
  const INK = '#3b3350';
  // a panda head and body around 0,0; "happy" closes the eyes and lifts the paws
  const panda = (happy) => {
    const arm = happy
      ? `<ellipse cx="-33" cy="20" rx="9" ry="18" fill="${INK}" transform="rotate(-48 -33 20)"/><ellipse cx="33" cy="20" rx="9" ry="18" fill="${INK}" transform="rotate(48 33 20)"/>`
      : `<ellipse cx="-27" cy="44" rx="10" ry="17" fill="${INK}" transform="rotate(22 -27 44)"/><ellipse cx="27" cy="44" rx="10" ry="17" fill="${INK}" transform="rotate(-22 27 44)"/>`;
    const eyes = happy
      ? '<path d="M-17 -3q5 -7 10 0M7 -3q5 -7 10 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>'
      : '<circle cx="-11" cy="-4" r="4.5" fill="#fff"/><circle cx="11" cy="-4" r="4.5" fill="#fff"/><circle cx="-10" cy="-3" r="2.5" fill="#222"/><circle cx="10" cy="-3" r="2.5" fill="#222"/>';
    return `<ellipse cx="0" cy="48" rx="31" ry="27" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <ellipse cx="-17" cy="72" rx="13" ry="9" fill="${INK}"/><ellipse cx="17" cy="72" rx="13" ry="9" fill="${INK}"/>${arm}
      <circle cx="-26" cy="-24" r="12" fill="${INK}"/><circle cx="26" cy="-24" r="12" fill="${INK}"/>
      <ellipse cx="0" cy="0" rx="34" ry="30" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <ellipse cx="-13" cy="-3" rx="10" ry="12" fill="${INK}" transform="rotate(28 -13 -3)"/><ellipse cx="13" cy="-3" rx="10" ry="12" fill="${INK}" transform="rotate(-28 13 -3)"/>${eyes}
      <ellipse cx="0" cy="9" rx="5" ry="3.5" fill="${INK}"/><path d="M-7 15q7 7 14 0" stroke="${INK}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <circle cx="-23" cy="11" r="5" fill="#ffb3a7" opacity=".8"/><circle cx="23" cy="11" r="5" fill="#ffb3a7" opacity=".8"/>`;
  };
  const cloud = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 20a14 14 0 0 1 14-14 20 20 0 0 1 36-2 15 15 0 0 1 14 25H8A10 10 0 0 1 0 20z" fill="#fff"/>`;
  const bamboo = (x, h) => {
    let s = `<path d="M${x} 190v-${h}" stroke="#5f9e6e" stroke-width="9" stroke-linecap="round"/>`;
    for (let y = 190 - 30; y > 190 - h; y -= 30) s += `<path d="M${x - 6} ${y}h12" stroke="#3f7c50" stroke-width="3"/>`;
    return s + `<path d="M${x} ${190 - h + 12}q22 -18 38 -8q-18 16 -38 8zM${x} ${190 - h + 44}q-24 -14 -38 -2q18 14 38 2z" fill="#6fb37f"/>`;
  };
  const scene = () => svg('0 0 640 190', 'art-scene', `<rect width="640" height="190" rx="24" fill="#d3e8fb"/>
    <circle cx="540" cy="46" r="26" fill="#ffd866"/>${cloud(70, 24, 1)}${cloud(400, 16, 0.75)}
    <path d="M0 140q110 -80 240 -20t230 -10t170 0v56a24 24 0 0 1 -24 24H24a24 24 0 0 1 -24 -24z" fill="#b6dfb6"/>
    <path d="M0 162q150 -46 320 -8t320 -8v20a24 24 0 0 1 -24 24H24a24 24 0 0 1 -24 -24z" fill="#8fd3a6"/>
    ${bamboo(58, 130)}${bamboo(92, 88)}${bamboo(586, 104)}<g transform="translate(320 88)">${panda(false)}</g>`);
  const cheer = () => {
    const colours = ['#ffb08a', '#ffd866', '#8fd3a6', '#9cc8f2', '#b7a6ee'];
    let bits = '';
    for (let i = 0; i < 26; i++) bits += `<rect x="${(i * 67) % 300 - 150}" y="${(i * 41) % 150 - 72}" width="7" height="12" rx="2" fill="${colours[i % 5]}" transform="rotate(${i * 53} ${(i * 67) % 300 - 146} ${(i * 41) % 150 - 66})"/>`;
    return svg('-160 -80 320 195', 'art-cheer', `${bits}<g class="art-hop">${panda(true)}</g>`);
  };
  const head = () => svg('-42 -40 84 74', 'art-head', panda(false));
  window.Art = { scene, cheer, head };
})();
