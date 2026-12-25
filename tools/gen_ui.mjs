import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = '/Users/zhangjun/Documents/inkfall-survivors-3d/public/ui';
const TMP = '/tmp/inkfall_ui_render.html';

function renderSvg(svg, w, h, outFile) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    *{margin:0;padding:0;box-sizing:border-box}
    html,body{width:${w}px;height:${h}px;background:transparent;overflow:hidden}
    svg{display:block;width:${w}px;height:${h}px}
  </style></head><body>${svg}</body></html>`;
  fs.writeFileSync(TMP, html);
  execFileSync(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--default-background-color=00000000',
    `--window-size=${w},${h}`,
    `--screenshot=${path.join(OUT, outFile)}`,
    `file://${TMP}`,
  ], { stdio: 'ignore' });
  console.log('Rendered', outFile);
}

renderSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 260">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fffef2"/>
      <stop offset="38%" stop-color="#fae08e"/>
      <stop offset="72%" stop-color="#d49830"/>
      <stop offset="100%" stop-color="#87500e"/>
    </linearGradient>
    <linearGradient id="slash" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#3cd8ff" stop-opacity="0"/>
      <stop offset="35%" stop-color="#3cd8ff" stop-opacity="0.8"/>
      <stop offset="65%" stop-color="#ff4e36" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#ff4e36" stop-opacity="0"/>
    </linearGradient>
    <filter id="brush" x="-10%" y="-20%" width="120%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.03 0.1" numOctaves="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="sh" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000" flood-opacity="0.92"/>
      <feDropShadow dx="0" dy="0" stdDeviation="14" flood-color="#f5c962" flood-opacity="0.4"/>
    </filter>
  </defs>
  <path d="M40 136 Q240 72 430 124 T815 108 L800 184 Q560 208 415 170 T55 186 Z" fill="#050a14" fill-opacity="0.85" filter="url(#brush)"/>
  <path d="M90 198 Q430 144 760 72" fill="none" stroke="url(#slash)" stroke-width="5.5" stroke-linecap="round"/>
  <text x="398" y="164" text-anchor="middle" font-family="'Xingkai SC','STKaiti','Songti SC',serif" font-size="140" font-weight="700" letter-spacing="14" fill="url(#gold)" stroke="#241104" stroke-width="2.6" paint-order="stroke" filter="url(#sh)">墨渊割草</text>
  <g transform="translate(718, 120) rotate(-6)">
    <rect x="0" y="0" width="54" height="74" rx="6" fill="#ba1c18" stroke="#f6d680" stroke-width="2.2"/>
    <rect x="4" y="4" width="46" height="66" rx="3" fill="none" stroke="#ffdfd4" stroke-width="1" stroke-opacity="0.65"/>
    <text x="27" y="34" text-anchor="middle" font-family="'Xingkai SC','STKaiti',serif" font-size="25" fill="#fff7e8">无</text>
    <text x="27" y="62" text-anchor="middle" font-family="'Xingkai SC','STKaiti',serif" font-size="25" fill="#fff7e8">双</text>
  </g>
</svg>`, 860, 260, 'inkfall_logo.png');

renderSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 116">
  <defs>
    <linearGradient id="rb" x1="0" y1="0" x2="1" y2="0.2">
      <stop offset="0%" stop-color="#75100e" stop-opacity="0.9"/>
      <stop offset="28%" stop-color="#c9241e"/>
      <stop offset="56%" stop-color="#e33829"/>
      <stop offset="86%" stop-color="#a61814"/>
      <stop offset="100%" stop-color="#610c0a" stop-opacity="0.88"/>
    </linearGradient>
    <filter id="be" x="-8%" y="-15%" width="116%" height="130%">
      <feTurbulence type="fractalNoise" baseFrequency="0.04 0.14" numOctaves="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="11" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
  <path d="M20 26 Q260 8 500 24 L506 90 Q260 108 14 92 Z" fill="url(#rb)" filter="url(#be)"/>
  <path d="M36 28 Q260 16 484 28" fill="none" stroke="#fce29a" stroke-width="2.2" stroke-opacity="0.72"/>
  <path d="M36 88 Q260 98 484 88" fill="none" stroke="#fce29a" stroke-width="2.2" stroke-opacity="0.62"/>
</svg>`, 520, 116, 'inkfall_cta.png');
