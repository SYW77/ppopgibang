// 모양에 펠트 천, 바느질, 단추 눈을 입힌다. 브라우저의 SVG 필터로 그리고 paint.mjs 가 그림 파일로 굽는다.
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const dark = (c, t = 0.4) => mix(c, '#2A1220', t), light = (c, t = 0.4) => mix(c, '#FFFFFF', t);
const lum = (c) => { const [r, g, b] = hex(c); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const GEO = { path: ['d'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'] };

function parts(art) {
  const root = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${DOLL_ART[art]}</svg>`, 'image/svg+xml').documentElement;
  const out = []; let face, last = '#888888';
  for (const el of root.children) {
    if (el.tagName === 'g') {
      const [a, b] = el.querySelectorAll('circle');
      const s = (b.getAttribute('cx') - a.getAttribute('cx')) / 16;
      face = { x: +a.getAttribute('cx') + 8 * s, y: +a.getAttribute('cy'), s };
      break;
    }
    const geo = (extra) => `<${el.tagName} ${GEO[el.tagName].map((k) => `${k}="${el.getAttribute(k)}"`).join(' ')} ${extra}/>`;
    const fill = el.getAttribute('fill'), stroke = el.getAttribute('stroke'), w = +(el.getAttribute('stroke-width') || 3);
    const color = /^#/.test(fill || '') ? fill : null;
    if (color) last = color;
    const small = el.tagName === 'circle' ? +el.getAttribute('r') < 7 : el.tagName === 'ellipse' ? +el.getAttribute('rx') < 8 : false;
    out.push({ geo, color, small, line: color ? null : { color: /^#/.test(stroke || '') ? stroke : null, w }, under: last });
  }
  return { list: out, face };
}

let uid = 0;
const line = (p, color, w, more = '') => p.geo(`fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}`);

const FELT_DEFS = `
      <filter id="felt-puff" x="-15%" y="-15%" width="130%" height="135%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="4" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.3" result="edge"/>
        <feColorMatrix in="edge" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="a"/>
        <feGaussianBlur in="a" stdDeviation="4.2" result="soft"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .5 .5 0 0 0" result="grain"/>
        <feComposite in="soft" in2="grain" operator="arithmetic" k1="0" k2=".9" k3=".1" k4="0" result="bump"/>
        <feDiffuseLighting in="bump" surfaceScale="4.6" diffuseConstant="1.12" lighting-color="#fff8ee" result="lit"><feDistantLight azimuth="238" elevation="62"/></feDiffuseLighting>
        <feComposite in="edge" in2="lit" operator="arithmetic" k1=".72" k2=".34" k3="0" k4="0" result="col"/>
        <feComposite in="col" in2="edge" operator="in" result="body"/>
        <feDropShadow in="body" dx=".5" dy="1.3" stdDeviation="1" flood-color="#3a1c1c" flood-opacity=".38"/>
      </filter>`;

function feltDoll(art) {
  const { list, face: f } = parts(art);
  let s = '';
  for (const p of list) {
    if (p.color) {
      const id = 'c' + ++uid, thread = lum(p.color) > 0.6 ? dark(p.color, 0.34) : light(p.color, 0.42);
      s += `<g filter="url(#felt-puff)">${p.geo(`fill="${p.color}"`)}</g>`;
      if (!p.small) s += `<clipPath id="${id}">${p.geo('')}</clipPath><g clip-path="url(#${id})">${p.geo(`fill="none" stroke="${thread}" stroke-width="5.4" stroke-dasharray="1.05 4.3" opacity=".85"`)}</g>`;
    } else if (p.line.color && p.line.w >= 5) s += `<g filter="url(#felt-puff)">${line(p, p.line.color, p.line.w > 5 ? 11 : 5)}</g>`;
    else if (p.line.color) s += line(p, p.line.color, 2.3, 'stroke-dasharray="3.4 3"');
    else if (p.line.w < 10) s += line(p, lum(p.under) > 0.6 ? dark(p.under, 0.45) : light(p.under, 0.3), 1.5, 'stroke-dasharray="2.6 2.6"');
  }
  const e = 3 * f.s, X = (d) => f.x + d * f.s, Y = (d) => f.y + d * f.s;
  for (const k of [-1, 1]) s += `<circle cx="${X(14 * k)}" cy="${Y(5.6)}" r="${3.5 * f.s}" fill="#F0705E" opacity=".62"/>
    <circle cx="${X(8 * k)}" cy="${Y(0.5)}" r="${e + 0.7}" fill="#000" opacity=".22"/><circle cx="${X(8 * k)}" cy="${Y(0)}" r="${e}" fill="#1d1216"/><circle cx="${X(8 * k) - 1}" cy="${Y(0) - 1.1}" r="${e * 0.32}" fill="#fff"/>`;
  return s + `<path d="M${X(-3.4)} ${Y(4.6)} q${3.4 * f.s} ${3.8 * f.s} ${6.8 * f.s} 0" fill="none" stroke="#3a1c1c" stroke-width="1.7" stroke-linecap="round"/>`;
}

// 뒷벽은 솜을 넣어 누빈 조각보, 바닥은 펠트 한 장. 400x392 칸.
function feltRoom() {
  const tint = ['#F2E6CC', '#EDD3BC', '#D6E1D3', '#EFDBA9', '#D5DDE5', '#ECC8BA'];
  const cols = [-6, 74, 138, 214, 262, 336, 406], rows = [-6, 52, 118, 160, 232, 290, 398];
  let s = '<rect width="400" height="392" fill="#D9BE98"/>';
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < cols.length - 1; i++) {
    const x = cols[i], y = rows[r], w = cols[i + 1] - x, h = rows[r + 1] - y;
    const c = tint[(i * 5 + r * 2 + ((i * r) % 3)) % 6], c2 = tint[(i + r * 3 + 1) % 6];
    s += `<g filter="url(#felt-wall)"><rect x="${x + 0.4}" y="${y + 0.4}" width="${w - 0.8}" height="${h - 0.8}" rx="3" fill="${c}"/>`;
    if ((i + r) % 4 === 1 && c !== c2) s += `<path d="M${x + 1} ${y + 1} H${x + w - 1} L${x + 1} ${y + h - 1}Z" fill="${c2}"/>`;
    s += `</g><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="2" fill="none" stroke="${dark(c, 0.3)}" stroke-width="1.1" stroke-dasharray="4 3.4" opacity=".55"/>`;
  }
  return s + `<g filter="url(#felt-puff)"><path d="M-20 331 C60 325 130 335 210 330 C290 325 350 334 420 329 V420 H-20Z" fill="#2B5E63"/></g>
    <path d="M0 339 C60 333 130 343 210 338 C290 333 350 342 400 338" fill="none" stroke="#A9CFC4" stroke-width="1.7" stroke-dasharray="6 5"/>`;
}
const WALL_DEFS = `
  <filter id="felt-wall" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3" seed="6" result="n"/>
    <feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="soft"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .5 .5 0 0 0" result="grain"/>
    <feComposite in="soft" in2="grain" operator="arithmetic" k1="0" k2=".86" k3=".14" k4="0" result="bump"/>
    <feDiffuseLighting in="bump" surfaceScale="3" diffuseConstant="1.12" lighting-color="#fffaf0" result="lit"><feDistantLight azimuth="238" elevation="63"/></feDiffuseLighting>
    <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1=".7" k2=".34" k3="0" k4="0" result="col"/>
    <feComposite in="col" in2="SourceGraphic" operator="in"/>
  </filter>`;
