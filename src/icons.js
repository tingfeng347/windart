const paths = {
  shadow: '<path d="m4 17 7-13 6 13Z"/><path d="m11 4 10 10-4 3M3 20h14l5-3"/>',
  grain:
    '<g fill="currentColor" stroke="none"><circle cx="5" cy="5" r="2.6"/><circle cx="12" cy="5" r="2.2"/><circle cx="19" cy="5" r="1.5"/><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.2"/><circle cx="5" cy="19" r="1.6"/><circle cx="12" cy="19" r="1.3"/><circle cx="19" cy="19" r="1"/></g>',
  garden:
    '<circle cx="12" cy="12" r="10"/><path d="m3 15 5-6 7 9m-3-5 4-5 5 7M5 18h14"/><circle cx="11" cy="7" r="1.3"/>',
  // GitHub Octicons — https://github.com/primer/octicons/blob/main/icons/mark-github-24.svg
  github:
    '<path fill="currentColor" stroke="none" d="M10.226 17.284c-2.965-.36-5.054-2.493-5.054-5.256 0-1.123.404-2.336 1.078-3.144-.292-.741-.247-2.314.09-2.965.898-.112 2.111.36 2.83 1.01.853-.269 1.752-.404 2.853-.404 1.1 0 1.999.135 2.807.382.696-.629 1.932-1.1 2.83-.988.315.606.36 2.179.067 2.942.72.854 1.101 2 1.101 3.167 0 2.763-2.089 4.852-5.098 5.234.763.494 1.28 1.572 1.28 2.807v2.336c0 .674.561 1.056 1.235.786 4.066-1.55 7.255-5.615 7.255-10.646C23.5 6.188 18.334 1 11.978 1 5.62 1 .5 6.188.5 12.545c0 4.986 3.167 9.12 7.435 10.669.606.225 1.19-.18 1.19-.786V20.63a2.9 2.9 0 0 1-1.078.224c-1.483 0-2.359-.808-2.987-2.313-.247-.607-.517-.966-1.034-1.033-.27-.023-.359-.135-.359-.27 0-.27.45-.471.898-.471.652 0 1.213.404 1.797 1.235.45.651.921.943 1.483.943.561 0 .92-.202 1.437-.719.382-.381.674-.718.944-.943"/>',
  qr: '<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM14 15v-2h3v4h4v4M13 21h3v-1M21 13v.5M6 6h.01M6 18h.01M18 6h.01"/>',
  orbit:
    '<ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(34 12 12)"/><ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-34 12 12)"/><circle cx="12" cy="12" r="2"/>',
  vase: '<path d="M8 3h8c-5 6 5 6 3 13l-3 5H8l-3-5C3 9 13 9 8 3zm-2 9h12m-13 4h14"/>',
  tram: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M12 3v8m-3 3h.2m5.6 0h.2M8 18l-3 3m11-3 3 3"/>',
  fold: '<path d="M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3zm6-3v15m8-12v15"/>',
  rewind: '<path d="M12 6 3 12l9 6V6Zm9 0-9 6 9 6V6Z"/>',
  camera: '<path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  moon: '<path d="M21.4 13A9.5 9.5 0 0 1 11 2.6 9.5 9.5 0 1 0 21.4 13Z"/>',
  flower:
    '<circle cx="12" cy="12" r="3"/><path d="M9 6a3 3 0 1 1 6 0 3.3 3.3 0 1 1 5 6 3.3 3.3 0 1 1-5 6 3 3 0 1 1-6 0 3.3 3.3 0 1 1-5-6 3.3 3.3 0 1 1 5-6Z"/>',
  vinyl:
    '<circle cx="12" cy="12" r="9.6"/><circle cx="12" cy="12" r="3"/><path d="M5.6 12A6.4 6.4 0 0 1 12 5.6M18.4 12a6.4 6.4 0 0 1-6.4 6.4"/>',
  postcard:
    '<rect x="2" y="4.5" width="20" height="15" rx="1.4"/><path d="M12 8v8M5 11h4M5 14h3M16 8h3v3h-3z"/>',
  mail: '<rect x="2" y="4.5" width="20" height="15" rx="2"/><path d="m3 6 9 7 9-7"/>',
  download: '<path d="M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5"/>',
  heart: '<path d="M12 21C6 16 2 13 2 8.4 2 3 8 1 12 6c4-5 10-3 10 2.4C22 13 18 16 12 21Z"/>',
  random:
    '<path d="M3 5h3c5 0 6 14 11 14h4m-3-3 3 3-3 3M3 19h3c2 0 3-2 4-4M14 9c1-2 2-4 4-4h3m-3 3 3-3-3-3"/>',
  undo: '<path d="M3 9h11c8 0 8 11 0 11H9M8 4 3 9l5 5"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  edit: '<path d="m3 16 13-13 5 5L8 21H3zm10-10 5 5"/>',
  music:
    '<path d="M9 17V6l12-3v12M9 10l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="18" cy="16" rx="3" ry="2.6"/>',
  apps: '<path stroke-width="3.8" d="M4.5 4.5h.01M12 4.5h.01M19.5 4.5h.01M4.5 12h.01M12 12h.01M19.5 12h.01M4.5 19.5h.01M12 19.5h.01M19.5 19.5h.01"/>',
  shelf: '<path d="M3 3h18v18H3zm0 6h18M3 15h18M9 3v6m5 0v6m-5 0v6"/>',
  ice: '<path d="M5 9a7 7 0 0 1 14 0v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zm5 7v4a2 2 0 0 0 4 0v-4M9 8v4m6-4v4"/>',
  stick:
    '<circle cx="20" cy="10.5" r="9"/><path d="M18 19.5v11h4v-11M18 27H6l-5 8v3h38v-3l-5-8H22M1 35h38"/>',
  sound: '<path d="M2 9h5l6-6v18l-6-6H2zM16 8q4 4 0 8M19 5q7 7 0 14"/>',
  mute: '<path d="M2 9h5l6-6v18l-6-6H2zM16 9l6 6m0-6-6 6"/>',
  play: '<path d="M5 3 20 12 5 21Z" fill="currentColor" stroke="none"/>',
  pause: '<path stroke-width="5" d="M7 5v14M17 5v14" stroke-linecap="butt"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="M21 12H3m7-7-7 7 7 7"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  layers: '<path d="M2 7 7 4v13l-5 3zm8 0 5-3v13l-5 3zm8 0 4-3v13l-4 3z"/>',
  flip: '<path d="M4 6l6-3v18l-6-3zm16 0-6-3v18l6-3z"/>',
  keyboard:
    '<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.5m3 0H9m3 0h.5m3 0h.5m3 0h.1M5 12.5h.5m3 0H9m3 0h.5m3 0h.5m3 0h.1M9 16h6"/>',
  exitFull: '<path d="M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  devices: '<path d="M12 18H3V4h17v3M6 21h6"/><rect x="15" y="10" width="7" height="11" rx="1.2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>',
  help: '<circle cx="12" cy="12" r="9.6"/><path d="M9 9a3 3 0 1 1 5 2.2c-1.4 1-2 1.2-2 2.6m0 3v.3"/>',
  reload: '<path d="M4 10a8 8 0 1 1 1.1 7M4 4v6h6"/>',
  pc: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-4 0h8"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 19h2"/>',
  handheld:
    '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 5h8v7H8zM8 17h4m-2-2v4m5-1h.1m1.8-2h.1"/>',
  share: '<path d="M5 13v7h14v-7M12 15V2m-5 5 5-5 5 5"/>',
}
export const icon = (name) =>
  name === 'windart'
    ? '<svg aria-hidden="true" viewBox="0 0 60 45"><path fill="#ff7445" d="M0 43 12 2h13L13 43Z"/><path fill="#f5ce52" d="M17 43 29 2h13L30 43Z"/><path fill="#89ddbc" d="M34 43 46 2h13L47 43Z"/></svg>'
    : `<svg aria-hidden="true" viewBox="0 0 ${name === 'stick' ? '40 40' : '24 24'}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`
