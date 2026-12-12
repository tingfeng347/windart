// Two sizes of the same print: a spot illustration in the index, a full
// colour cover when selected. Lines are drawn in a 64-unit square.
const symbols = {
  astra: `<path d="m5 42 27-13 27 13v4L32 59 5 46Z" fill="#ffbc60"/>
    <path d="m5 31 27-13 27 13v4L32 48 5 35Z" fill="#7ed6bc"/>
    <path d="m5 20 27-13 27 13v4L32 37 5 24Z" fill="#45a396"/>
    <path d="m6 19 26 13 26-13M32 32v4" fill="none"/>
    <path d="m16 19 6 3 6-3m13-3 5-2m-5 10 4-2" stroke="#ffdf79" stroke-width="2"/>
    <path d="m20 14 12-6 12 6v5l-12 6-12-6Z" fill="#333b57"/>
    <path d="m21 14 11 5 11-5M32 19v5" fill="none"/>
    <circle cx="30" cy="13" r="1.6" fill="#ffdf79" stroke="none"/>`,
  palmline: `<circle cx="38" cy="24" r="19" fill="#ffdc68"/>
    <path d="M10 32h48l-3 19H10Z" fill="#7ed6bc"/>
    <path d="M12 43q8-8 6-25m2 1Q7 20 4 27q0-11 14-12Q10 10 6 13q6-10 15 0Q24 4 37 8q-10 3-13 8 12-1 12 10-6-6-15-7Z" fill="#78cb94"/>
    <path d="m10 44 9-10q2-3 6-3h19q4 0 6 3l5 9 4 5v8H5v-7Z" fill="#ff7950"/>
    <path d="m16 43 7-8h22l5 8Z" fill="#e2f7fc"/>
    <path d="M11 49h8m27 0h8" stroke="#fff7d6" stroke-width="3"/>
    <path d="M9 56v4h8v-4m30 0v4h8v-4M27 50h11" fill="#333b57"/>`,
  arcade: `<g transform="rotate(12 32 32)">
    <path d="M17 5h32q5 0 5 6v37q0 12-13 12H17q-4 0-6-5V12z" fill="#ff8d64"/>
    <path d="M13 4h32q5 0 5 5v36q0 11-12 11H13q-4 0-4-4V9q0-5 4-5Z" fill="#fff3d7"/>
    <rect x="14" y="9" width="31" height="23" rx="3" fill="#273253"/>
    <rect x="18.5" y="12.5" width="22" height="16" rx="1" fill="#97e5ce" stroke-width="1.7"/>
    <path d="m19 25 6-5 4 3 6-7 5 5v6H19Z" fill="#398790" stroke="none"/>
    <path d="M25 15.5v4m-2-2h4" stroke="#fff9db" stroke-width="2"/>
    <path d="M17 36h5v4h4v5h-4v4h-5v-4h-4v-5h4Z" fill="#25283a" stroke-width="1.5"/>
    <g fill="#ff6749" stroke-width="1.8"><circle cx="35" cy="43" r="3"/><circle cx="42" cy="39" r="3"/></g>
    <path d="M30 50h3m3 0h3M15 55v4m27-3v3" stroke-width="1.65"/></g>`,
  bay: `<path d="M11 19v39m41-39v39" stroke-width="4"/>
    <path d="M6 14h52v38H6z" fill="#ffc483"/><path d="M11 19h42v28H11z" fill="#ffe7ba"/>
    <path d="M14 35h13v11H14z" fill="#599ade"/><path d="M39 18v12m5-12v12m4-11 4 10" stroke-width="3"/>
    <path d="M19 18c-1-7-5-8-9-8 0 6 5 8 9 8Zm0 0Q19 7 29 5q0 10-10 13Z" fill="#72be85"/>
    <path d="M14 22h12l-2 8h-8z" fill="#ff7950"/><path d="M31 33v14m-20-15h42m-14 8h6"/>`,
  fruup: `<g transform="rotate(17 32 32)">
    <rect x="27" y="35" width="10" height="26" rx="5" fill="#ffc887"/>
    <path d="M12 23a20 20 0 0 1 40 0v17q0 5-5 5H17q-5 0-5-5Z" fill="#ffb2cf"/>
    <path d="M12 25v-2a20 20 0 0 1 40 0v11c-8 0-4-11-10-10s0 13-8 13-2-16-9-16-4 10-13 4Z" fill="#a074df"/>
    <path d="m21 15 2-2m8 3 1 2m3-8h3m5 7 2 2" stroke="#fff4bd" stroke-width="3"/></g>`,
  pollen: `<path d="M31 58Q40 42 35 30" fill="none"/>
    <path d="M34 51C19 55 13 45 10 36q18-2 24 15Zm1-3q1-14 21-17-2 17-21 17Z" fill="#78cb94"/>
    <path d="M23 12C20 1 39-1 39 12c11-7 20 10 7 14 10 9-6 20-14 9-5 12-23 4-15-8C3 26 8 8 23 12Z" fill="#ff8469"/>
    <circle cx="30" cy="21" r="8" fill="#ffe068"/><path d="m16 15-2 3m9-9 2-2" stroke="#fff1cc" stroke-width="2"/>`,
  groove: `<circle cx="31" cy="33" r="26" fill="#333b57"/>
    <path d="M11 33a20 20 0 0 1 18-20m2 40a20 20 0 0 0 20-20" fill="none" stroke="#8996c3"/>
    <path d="M16 33a15 15 0 0 1 11-14m8 28a15 15 0 0 0 11-15" fill="none" stroke="#fff1d2" stroke-width="1.8"/>
    <circle cx="31" cy="33" r="10" fill="#ff8b63"/><circle cx="31" cy="33" r="2.6" fill="#161f36" stroke="none"/>
    <path d="M56 6v19l-9 12h-5l10-14V6Z" fill="#ffdf79"/><circle cx="54" cy="8" r="4" fill="#fff2cc"/>`,
  post: `<g transform="rotate(-10 32 32)">
    <path d="M5 15h54v37H5z" fill="#fffae3"/>
    <path d="M5 15h54L35 36q-3 3-6 0Z" fill="#a4dcee"/><path d="m6 51 19-18m33 18L39 33" fill="none"/>
    <path d="M30 27q-9-6-5-10t7 0q4-4 7 0t-7 12Z" fill="#fa704f"/>
    <path d="M11 48h6m13 0h6m13 0h4" stroke="#ea7459"/><path d="M21 48h5m14 0h5" stroke="#3585ca"/></g>`,
  gravity: `<g transform="rotate(-24 32 32)">
    <circle cx="32" cy="32" r="20" fill="#b39cf5"/>
    <path d="M17 20q16 10 34 4m-37 4q12 8 25 7m-20 8q12 5 24 3" stroke="#7564c1" fill="none"/>
    <path d="M13 26c-18 3-17 16 19 16s37-13 19-16l1 5c9 3-4 5-20 5s-29-2-20-5Z" fill="#ffcf59"/>
    <path d="m29 17-5 2" stroke="#fff7e8" stroke-width="3"/></g>
    <path d="m48 3 2 5 5 2-5 2-2 6-2-6-5-2 5-2Z" fill="#ffdc6b"/>`,
  kiln: `<path d="M22 9h21c-9 16 11 15 11 31q0 11-12 17H22Q10 51 10 40C10 24 30 25 22 9Z" fill="#ffb482"/>
    <path d="M23 11c4 13-10 16-11 23 9 5 7-7 15-3s4 15 11 12 1-13 14-9c-1-8-15-10-10-23Z" fill="#8ecec2"/>
    <ellipse cx="32" cy="9" rx="13" ry="4" fill="#fff0d6"/><path d="M24 9h16M15 49q18 6 34 0" fill="none"/>
    <path d="M17 38v4" stroke="#ffead5" stroke-width="4"/>`,
  metro: `<path d="m20 45-9 14m34-14 9 14M15 55h35M22 5h20L32 15Z" fill="none"/>
    <rect x="10" y="10" width="44" height="39" rx="10" fill="#7ed6bc"/>
    <path d="M11 32h42v11H11Z" fill="#ffbc60"/>
    <rect x="16" y="16" width="32" height="16" rx="3" fill="#e2f7fc"/><path d="M32 17v15"/>
    <circle cx="20" cy="38" r="2.9" fill="#fff7d6"/><circle cx="44" cy="38" r="2.9" fill="#fff7d6"/>
    <path d="M28 39h8m-19 6h29"/>`,
  press: `<path d="m5 15 17-8 20 8 17-8v42l-17 8-20-8-17 8Z" fill="#fff0ca"/>
    <path d="m22 7 20 8v42l-20-8Z" fill="#ff91bb"/><path d="M5 16 22 7v42L5 57Z" fill="#e56792"/>
    <path d="m27 38 5-14 5 18m-8-9 6 2" fill="none" stroke-width="3"/>
    <path d="m47 21 7-3m-7 10 7-3m-7 10 7-3M11 25l6-3m-6 10 6-3" stroke-width="2"/>`,
  shadow: `<path d="m7 50 22-7 30 2-26 13Z" fill="#9378cd"/>
    <path d="M7 50 27 9l14 37Z" fill="#ffdc6c"/><path d="M27 9 55 34 41 46Z" fill="#fe8d5e"/>
    <path d="m44 15 4-8m1 13 9-5m-5 10 7-1" fill="none"/>
    <path d="M24 28 18 41" stroke="#fff7c9" stroke-width="4"/>`,
  grain: `<g transform="rotate(8 32 32)">
    <path d="M13 16h10l3-7h15l4 7h9q5 0 5 5v26q0 5-5 5H10q-5 0-5-5V21q0-5 8-5Z" fill="#a5bcff"/>
    <path d="M6 25h52v20H6Z" fill="#4f5a82"/>
    <circle cx="32" cy="34" r="15" fill="#fff7df"/><circle cx="32" cy="34" r="10" fill="#4b6ed2"/>
    <path d="M26 34q1-5 5-6" fill="none" stroke="#fff"/>
    <circle cx="51" cy="21" r="2" fill="#ff664b" stroke-width="1.3"/></g>`,
  garden: `<circle cx="32" cy="32" r="27" fill="#fdedba"/>
    <circle cx="39" cy="20" r="7" fill="#fc7655" stroke-width="2"/>
    <path d="M6 37 22 18l14 18 10-11 11 13Q52 57 32 58 12 57 6 37Z" fill="#89cba4"/>
    <path d="M8 42q16-15 29-7 13 8 19 6c-10 24-39 24-48 1Z" fill="#45a396"/>
    <path d="M10 46q19-12 43 0-22 26-43 0Z" fill="#a3dbe0"/>
    <path d="M20 47h10m2 5h10" stroke="#fff7dd" stroke-width="2.6"/>`,
}
export const badge = (slug) =>
  `<svg aria-hidden="true" viewBox="0 0 64 64" stroke="#161d30" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${symbols[slug]}</svg>`

// The triple stream echoes the slanted bars in the WindArt mark.
export const coverArt = `<svg aria-hidden="true" viewBox="0 0 360 120" fill="none">
  <defs>
    <pattern id="menu-dots" width="5" height="5" patternUnits="userSpaceOnUse">
      <circle cx="1" cy="1" r=".85" fill="white" opacity=".42"/>
    </pattern>
    <path id="menu-spark" d="M0-11Q1-1 10 0 1 1 0 11-1 1-10 0-1-1 0-11" fill="#fff8e3"/>
  </defs>
  <circle cx="271" cy="65" r="107" fill="url(#menu-dots)"/>
  <g transform="rotate(-16 240 60)">
    <g class="menu-trail">
    <path d="M48 38h332v19H48a9.5 9.5 0 010-19" fill="#ff8058"/>
    <path d="M97 57h263v18H97a9 9 0 010-18" fill="#ffda65"/>
    <path d="M72 75h308v16H72a8 8 0 010-16" fill="#77d6ba"/>
    </g>
  </g>
  <circle cx="239" cy="63" r="50.5" fill="#ffdc68"/>
  <circle cx="239" cy="63" r="55" stroke="#fff4c4" stroke-width="1.4" stroke-dasharray="26 5 6 12 70 14 10 8 23 175"/>
  <use href="#menu-spark" x="116" y="23"/><use href="#menu-spark" x="319" y="90"/>
  <use href="#menu-spark" transform="translate(150 50) scale(.55)"/>
  <use href="#menu-spark" transform="translate(298 14) scale(.65)"/>
  <use href="#menu-spark" transform="translate(340 71) scale(.58)"/>
  <g fill="#fffbe7"><circle cx="90" cy="45" r="2"/><circle cx="176" cy="19" r="2.5"/><circle cx="295" cy="105" r="2.2"/></g>
</svg>`
