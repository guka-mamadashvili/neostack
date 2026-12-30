import {mkdir,writeFile} from 'node:fs/promises';
import sharp from 'sharp';

const directory='public/brand';
await mkdir(directory,{recursive:true});
const mark=(fill)=>`<path d="M32 3.9a8 8 0 0 1 8 0l25 14.4a8 8 0 0 1 4 7v29.4a8 8 0 0 1-4 7L40 76.1a8 8 0 0 1-8 0L7 61.7a8 8 0 0 1-4-7V25.3a8 8 0 0 1 4-7Z" fill="none" stroke="${fill}" stroke-width="3.5"/><path d="m15 47 21 12.2L57 47v6.6L36 66 15 53.6Zm0-10 21 12.2L57 37v6.6L36 56 15 43.6ZM14 30l22-12.7L58 30 36 42.7Z" fill="${fill}"/>`;
const svg=(w,h,inner)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="NEOSTACK">${inner}</svg>`;
const letters=[
  'M0 45V0H8L28 31V0H36V45H28L8 14V45Z',
  'M43 0H75V7H51V18H73V25H51V38H75V45H43Z',
  'M98 0C110 0 118 8 118 22.5C118 37 110 45 98 45S78 37 78 22.5C78 8 86 0 98 0ZM98 8C90 8 86 13 86 22.5S90 37 98 37S110 32 110 22.5S106 8 98 8Z',
  'M122 35Q130 39 138 38Q146 38 146 32Q146 28 136 25Q122 21 122 12Q122 0 139 0Q147 0 153 3L151 10Q145 7 139 7Q130 7 130 12Q130 16 140 18Q154 22 154 32Q154 45 137 45Q128 45 121 42Z',
  'M157 0H193V8H179V45H171V8H157Z',
  'M187 45L203 0H213L229 45H220L216 34H200L196 45ZM202 27H214L208 9Z',
  'M266 4L263 11Q256 8 250 8Q237 8 237 22.5Q237 37 250 37Q257 37 263 33L267 40Q259 45 249 45Q229 45 229 22.5Q229 0 249 0Q260 0 266 4Z',
  'M272 0H280V20L297 0H307L289 21L309 45H298L280 23V45H272Z',
].join(' ');
const word=(fill,transform)=>`<path d="${letters}" fill="${fill}" fill-rule="evenodd" transform="${transform}"/>`;
const horizontal=(red,ink)=>svg(402,88,`<g transform="translate(4 4)">${mark(red)}</g>${word(ink,'translate(91 21)')}`);
const icon=svg(180,180,`<rect width="180" height="180" rx="33" fill="#0b0b0d"/><g transform="translate(36 30) scale(1.5)">${mark('#ff555b')}</g>`);
const files={
  'horizontal.svg':horizontal('#ff555b','#f2f0ee'),
  'horizontal-dark.svg':horizontal('#ff555b','#f2f0ee'),
  'horizontal-light.svg':horizontal('#c81d27','#1a191b'),
  'mono-white.svg':horizontal('#fff','#fff'),
  'mono-black.svg':horizontal('#000','#000'),
  'symbol.svg':svg(72,80,mark('#de202a')),
  'favicon.svg':icon,
  'vertical.svg':svg(330,220,`<g transform="translate(111 8) scale(1.5)">${mark('#ff555b')}</g>${word('#f2f0ee','translate(10 155)')}`),
};
await Promise.all(Object.entries(files).map(([name,value])=>writeFile(`${directory}/${name}`,value)));
await sharp(Buffer.from(icon)).png().toFile(`${directory}/apple-touch-icon.png`);
const openGraph=svg(1200,630,`<defs><pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0v48" fill="none" stroke="#2b2b30"/></pattern></defs><path fill="#0b0b0d" d="M0 0h1200v630H0z"/><path fill="url(#grid)" d="M0 0h1200v630H0z"/><path fill="#de202a" d="M0 612h1200v18H0z"/><g transform="translate(501 79) scale(2.75)">${mark('#ff555b')}</g>${word('#f2f0ee','translate(291 365) scale(2)')}`);
await sharp(Buffer.from(openGraph)).png().toFile(`${directory}/open-graph.png`);
