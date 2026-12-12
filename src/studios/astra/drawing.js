const ink = '#1c3236',
  gray = '#638083',
  green = '#176c66'
const path = (d, extra = '') => `<path d="${d}" ${extra}/>`
const line = (x, y, X, Y, extra = '') => path(`M${x} ${y}L${X} ${Y}`, extra)
const txt = (x, y, label, size = 14, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" ${extra}>${label}</text>`
const circle = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`
const tip = 'marker-start="url(#tip)" marker-end="url(#tip)"'
const ctr = 'stroke-dasharray="9 3 2 3"'
function horiz(x, r, y, base, label) {
  return (
    line(x, base, x, y - 7) +
    line(r, base, r, y - 7) +
    line(x, y, r, y, tip) +
    txt((x + r) / 2, y - 8, label, 13)
  )
}
function vert(x, top, bottom, base, label) {
  return (
    line(base, top, x - 6, top) +
    line(base, bottom, x - 6, bottom) +
    line(x, top, x, bottom, tip) +
    `<g transform="translate(${x - 7} ${(top + bottom) / 2}) rotate(-90)">${txt(0, 0, label, 13)}</g>`
  )
}
export function bracketSheet() {
  // Front, right and section use a common millimetre coordinate system.
  const hubX = 262,
    hubY = 320,
    scale = 8.9,
    side = 570
  const x = (v) => hubX + v * scale,
    y = (v) => hubY - v * scale,
    z = (v) => side + v * scale
  const D = 12.31,
    R = 2.65
  function transition(cx, sign) {
    const cy = Math.sqrt((D + R) ** 2 - cx * cx) * sign
    return [cy, (cx * D) / (D + R), (cy * D) / (D + R)]
  }
  const [ly, lx1, ly1] = transition(-9.41, 1)
  const [ry, rx1, ry1] = transition(1.75, 1)
  const [by, bx1, by1] = transition(11.51, -1)
  const outline = `M-6.76 28.2H-.9V${ry}A2.65 2.65 0 0 1 ${rx1} ${ry1}
    A12.31 12.31 0 0 0 ${bx1} ${by1}A2.65 2.65 0 0 1 8.86 ${by}V-24.42H-8.86V${by}
    A2.65 2.65 0 0 1 ${-bx1} ${by1}A12.31 12.31 0 0 0 ${lx1} ${ly1}
    A2.65 2.65 0 0 1 -6.76 ${ly}Z`
  const front =
    path(outline) +
    [10.511, 9.78, 9.68, 8.35, 7.16].map((r) => circle(0, 0, r)).join('') +
    path('M-3.25 -12.6H3.25a1.8 1.8 0 0 0 0-3.6H-3.25a1.8 1.8 0 0 0 0 3.6Z') +
    path('M-6.76 26.5H-.9 M-8.86 -20.858H8.86')
  const right =
    path('M0 26.5L1.7 28.2H8.7L10.85 25.743V-21.37L8.377 -24.42H3.43L0 -20.858Z') +
    path('M10.85 9.75H19.90V-9.75H10.85') +
    circle(5, 23.6, 2.22) +
    circle(5, 23.6, 2) +
    circle(6.4, -20, 2.023)
  const sect = 'M0 12.31H10.85V9.75H19.9V8.009H15.3V7.16H11.3L6.2 8.35 5.04 9.68 4.45 9.78V10.511H0Z'
  const hidden = 'M0 10.511H4.45V9.78L5.04 9.68 6.2 8.35 11.3 7.16H15.3V8.009H19.9'
  const secX = 1060,
    secY = 283,
    k = 12.8
  const edge = 'marker-start="url(#tip)"'
  const machining = (p) => path(p) + `<g transform="scale(1 -1)">${path(p)}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 670" class="bracket-sheet" role="img" aria-label="后支架正视图、右视图与 D-D 内孔剖面，示意重建">
  <title>Rear Bracket · Reconstructed study · mm</title>
  <defs>
    <pattern id="hatch" width=".62" height=".62" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0V.62" stroke="${gray}" stroke-width=".085"/>
    </pattern>
    <marker id="tip" viewBox="0 0 8 6" refX="7.8" refY="3" markerWidth="9" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0 8 3 0 6Z" fill="${ink}"/>
    </marker>
  </defs>
  <style>
    .bracket-sheet text{fill:${ink};font-family:Arial,sans-serif;stroke:none;text-anchor:middle}
    .bracket-sheet .viewname{font-weight:600;letter-spacing:2px;fill:${green}}
    .bracket-sheet .detail{font-size:12px;fill:${gray};letter-spacing:.8px}
  </style>
  <rect width="1440" height="670" fill="#fdfefd"/>
  <g fill="none" stroke="${ink}" stroke-width="1.25" stroke-linejoin="round" class="draft-lines">
    <rect x="2" y="2" width="1436" height="666"/>
    <g transform="translate(${hubX} ${hubY}) scale(${scale} ${-scale})" stroke-width=".17">${front}</g>
    <g transform="translate(${side} ${hubY}) scale(${scale} ${-scale})" stroke-width=".17">${right}
      <g stroke-width=".1" stroke-dasharray=".52 .32">${machining(hidden)}${path('M0 -12.6H10.85M0 -16.2H10.85')}</g>
    </g>
    <g transform="translate(${secX} ${secY}) scale(${k} ${-k})" fill="url(#hatch)" stroke-width=".12">${machining(sect)}</g>
    ${path('M2 607H1438M478 607V668M836 607V668M1175 607V668M1318 607V668')}
  </g>
  <g class="draft-dims" fill="none" stroke="${gray}" stroke-width=".92">
    <g ${ctr}>
      ${line(x(-14), hubY, x(14), hubY)}${line(hubX, 64, hubX, 457)}
      ${line(x(-7.6), y(23.6), x(0.4), y(23.6))}${line(x(-10), y(-20), x(10), y(-20))}
      ${line(x(-6), y(-14.4), x(6), y(-14.4))}
      ${line(z(-2), hubY, z(21.9), hubY)}
      ${[
        [-20, 6.4],
        [23.6, 5],
      ]
        .map(([Y, Z]) => line(z(Z - 3), y(Y), z(Z + 3), y(Y)) + line(z(Z), y(Y - 3), z(Z), y(Y + 3)))
        .join('')}
      ${line(1022, secY, 1352, secY)}
    </g>
    ${vert(54, y(28.2), y(-24.42), x(-8.86), '52.62')}
    ${vert(92, y(28.2), y(0), x(-6.76), '28.20')}${vert(124, y(0), y(-24.42), x(-8.86), '24.42')}
    ${horiz(x(-6.76), x(-0.9), 39, y(28.2), '5.86')}
    ${horiz(x(-8.86), x(8.86), 565, y(-24.42), '17.72')}
    ${path(`M${x(-9.41 + R * Math.cos(0.44))} ${y(ly - R * Math.sin(0.44))}L163 151H122`, edge)}
    ${path(`M${x(D * Math.cos(1.12))} ${y(D * Math.sin(1.12))}L342 147H430`, edge)}
    ${path(`M${x(10.511 * Math.cos(0.68))} ${y(10.511 * Math.sin(0.68))}L403 203H465`, edge)}
    ${txt(150, 143, '4× R 2.65', 13)}${txt(390, 139, '2× R 12.31', 13)}${txt(435, 195, 'Ø 21.022', 13)}
    ${path(`M${x(5.05)} ${y(-14.4)}H372L399 421H460`, edge)}
    ${txt(421, 413, '3.60 THRU', 13)}
    ${line(x(3.25), y(-11.8), x(3.25), y(-17.2), ctr)}
    ${line(x(-3.25), y(-11.8), x(-3.25), y(-17.2), ctr)}
    ${vert(151, y(0), y(-14.4), x(-3.25), '14.40')}
    ${path(`M${x(-0.9)} 58H${hubX}L298 36H354`)}
    ${txt(328, 29, '0.90', 13)}
    ${vert(495, y(23.6), y(0), side, '23.60')}${vert(516, y(0), y(-20), side, '20.00')}
    ${horiz(side, z(5), 40, 68, '5.00')}${horiz(side, z(6.4), 567, y(-24.42), '6.40')}
    ${path('M630.8 117.1L719 153H853', edge)}
    ${path('M642.7 489.1L713 454H853', edge)}
    ${txt(777, 145, 'Ø 4.000 ±0.015 THRU', 13)}${txt(777, 447, 'Ø 4.046 ±0.015 THRU', 13)}
    ${path('M628.5 123.8L710 205H853', edge)}${txt(783, 197, 'Ø 4.44 × 90°', 13)}
    ${horiz(z(8.7), z(10.85), 40, 68, '2.15')}
    ${horiz(z(8.377), z(10.85), 567, y(-24.42), '2.473')}
    ${path('M549 287V320H570M747 320H773V287', 'stroke-width="1.6"')}
    ${txt(549, 277, 'D', 16)}${txt(773, 277, 'D', 16)}
    ${horiz(secX, secX + 11.3 * k, 32, seqY(7.16), '11.30')}
    ${horiz(secX, secX + 6.2 * k, 59, seqY(8.35), '6.20')}
    ${horiz(secX, secX + 5.04 * k, 86, seqY(9.68), '5.04')}
    ${horiz(secX, secX + 4.45 * k, 113, seqY(9.78), '4.45')}
    ${vert(918, seqY(12.31), seqY(-12.31), secX, 'Ø 24.62')}
    ${vert(966, seqY(10.511), seqY(-10.511), secX, 'Ø 21.022')}
    ${vert(1009, seqY(8.35), seqY(-8.35), secX + 6.2 * k, 'Ø 16.70')}
    ${vert(1375, seqY(9.75), seqY(-9.75), secX + 19.9 * k, 'Ø 19.50')}
    ${vert(1229, seqY(7.16), seqY(-7.16), secX + 15.3 * k, 'Ø 14.32')}
    ${vert(1289, seqY(8.009), seqY(-8.009), secX + 19.9 * k, 'Ø 16.018')}
    ${horiz(secX, secX + 10.85 * k, 474, seqY(-12.31), '10.85')}
    ${horiz(secX, secX + 15.3 * k, 513, seqY(-8.009), '15.30')}
    ${horiz(secX, secX + 19.9 * k, 553, seqY(-9.75), '19.90')}
    ${txt(hubX, 594, 'FRONT', 14, 'class="viewname"')}${txt(661, 594, 'RIGHT', 14, 'class="viewname"')}
    ${txt(1186, 594, 'SECTION  D–D', 14, 'class="viewname"')}
    ${txt(240, 632, 'REAR BRACKET', 20, 'class="viewname"')}
    ${txt(240, 651, 'RECONSTRUCTED STUDY  /  NOT FOR PRODUCTION', 11, 'class="detail"')}
    ${txt(658, 632, 'PROJECTION', 11, 'class="detail"')}${txt(658, 652, 'ORTHOGRAPHIC', 14)}
    ${txt(1006, 632, 'DRAWING', 11, 'class="detail"')}${txt(1006, 652, 'A02R  ·  RIGHT', 14)}
    ${txt(1246, 632, 'UNITS', 11, 'class="detail"')}${txt(1246, 652, 'mm', 14)}
    ${txt(1377, 632, 'SHEET', 11, 'class="detail"')}${txt(1377, 652, '1 / 1', 14)}
  </g></svg>`
  function seqY(value) {
    return secY - value * k
  }
}
