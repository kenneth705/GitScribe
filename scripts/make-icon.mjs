// Render build/icon.svg to build/icon.png (1024²). electron-builder turns that PNG into
// .icns (mac), .ico (windows) and Linux icons. Run after editing the SVG: node scripts/make-icon.mjs
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
const svg = fs.readFileSync('build/icon.svg');
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1024 } }).render().asPng();
fs.writeFileSync('build/icon.png', png);
console.log('build/icon.png written', png.length, 'bytes');
