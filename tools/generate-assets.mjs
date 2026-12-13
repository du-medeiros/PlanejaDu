// Gera logo, ícones adaptativos (todas as densidades), ícone monocromático e splash.
// Uso: npm run assets   (requer `npx cap add android` já executado)
import sharp from 'sharp';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RES = path.join(ROOT, 'android/app/src/main/res');
const NAVY = '#1B2A4A';
const TEAL = '#0D6E6E';
const TEAL_LIGHT = '#2FB5AC';

/** Gradientes sutis: dão profundidade sem mudar a identidade. */
const GRADS = `<defs>
  <linearGradient id="pdBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#24375F"/><stop offset="1" stop-color="#152138"/></linearGradient>
  <linearGradient id="pdBody" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="#13928C"/><stop offset="1" stop-color="#0A5A5C"/></linearGradient>
  <linearGradient id="pdRoof" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stop-color="#56D6CB"/><stop offset="1" stop-color="#23A79F"/></linearGradient>
</defs>`;

/** Glifo: casa (telhado + corpo) com check. Coordenadas num quadro de 512. */
const glyph = (opts = {}) => {
  const roof = opts.mono ? '#000' : 'url(#pdRoof)';
  const body = opts.mono ? '#000' : 'url(#pdBody)';
  const check = opts.mono ? '#000' : '#fff';
  const bodyPath = 'M142 240v152a22 22 0 0 0 22 22h184a22 22 0 0 0 22-22V240L256 150Z';
  const checkPath = 'm196 300 44 44 80-92';
  const checkStroke = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  const mask = opts.mono
    ? `<mask id="m"><rect width="512" height="512" fill="#fff"/><path d="${checkPath}" ${checkStroke} stroke="#000" stroke-width="44"/></mask>`
    : '';
  return `${opts.mono ? '' : GRADS}${mask}
    <path d="M96 258 256 120l160 138" fill="none" stroke="${roof}" stroke-width="34" stroke-linecap="round" stroke-linejoin="round" ${opts.mono ? 'mask="url(#m)"' : ''}/>
    <path d="${bodyPath}" fill="${body}" ${opts.mono ? 'mask="url(#m)"' : ''}/>
    ${opts.mono ? '' : `<path d="${checkPath}" ${checkStroke} stroke="${check}" stroke-width="32"/>`}`;
};

const logoSvg = (rx = 112) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${GRADS}<rect width="512" height="512" rx="${rx}" fill="url(#pdBg)"/>${glyph()}</svg>`;

/** Frente do ícone adaptativo: 108dp com o glifo (320 de largura) dentro da zona segura de 66dp. */
const foregroundSvg = (mono = false) => {
  const s = 52 / 320;
  const tx = 54 - 256 * s;
  const ty = 54 - 267 * s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><g transform="translate(${tx} ${ty}) scale(${s})">${glyph({ mono })}</g></svg>`;
};

const roundSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${GRADS}<circle cx="256" cy="256" r="256" fill="url(#pdBg)"/><g transform="translate(51.2 51.2) scale(.8)">${glyph()}</g></svg>`;

const png = (svg, size, file) => sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toFile(file);

const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

await mkdir(path.join(ROOT, 'assets'), { recursive: true });
await mkdir(path.join(ROOT, 'public'), { recursive: true });
await writeFile(path.join(ROOT, 'assets/logo.svg'), logoSvg());
await writeFile(path.join(ROOT, 'assets/icon-foreground.svg'), foregroundSvg());
await writeFile(path.join(ROOT, 'assets/icon-monochrome.svg'), foregroundSvg(true));
await writeFile(path.join(ROOT, 'public/logo.svg'), logoSvg());
await png(logoSvg(), 1024, path.join(ROOT, 'assets/logo.png'));
await png(logoSvg(), 512, path.join(ROOT, 'public/logo-512.png'));

if (!existsSync(RES)) {
  console.log('Pasta android/ não encontrada — gerei só os logos. Rode `npx cap add android` e depois `npm run assets`.');
  process.exit(0);
}

for (const [d, k] of Object.entries(DENS)) {
  const dir = path.join(RES, `mipmap-${d}`);
  await mkdir(dir, { recursive: true });
  await png(logoSvg(Math.round(112 * 0.8)), Math.round(48 * k), path.join(dir, 'ic_launcher.png'));
  await png(roundSvg(), Math.round(48 * k), path.join(dir, 'ic_launcher_round.png'));
  await png(foregroundSvg(), Math.round(108 * k), path.join(dir, 'ic_launcher_foreground.png'));
  await png(foregroundSvg(true), Math.round(108 * k), path.join(dir, 'ic_launcher_monochrome.png'));
}

// cor de fundo do ícone adaptativo + ícone temático (Android 13+)
await writeFile(path.join(RES, 'values/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${NAVY}</color>\n</resources>\n`);
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
await writeFile(path.join(RES, 'mipmap-anydpi-v26/ic_launcher.xml'), adaptive);
await writeFile(path.join(RES, 'mipmap-anydpi-v26/ic_launcher_round.xml'), adaptive);
for (const f of ['drawable-v24/ic_launcher_foreground.xml', 'drawable/ic_launcher_background.xml']) await rm(path.join(RES, f), { force: true });

// ícone do splash do Android 12+ (cabe no círculo central de 2/3 de 288dp)
await mkdir(path.join(RES, 'drawable-nodpi'), { recursive: true });
await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 288 288"><g transform="translate(48 48) scale(.375)">${glyph()}</g></svg>`, 1152, path.join(RES, 'drawable-nodpi/splash_icon.png'));

// splash clássico (retrato/paisagem em todas as densidades): fundo navy + marca centralizada
const SPLASH = { 'drawable': [480, 320], 'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280], 'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920], 'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480], 'drawable-land-xhdpi': [1280, 720], 'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280] };
for (const [dir, [w, h]] of Object.entries(SPLASH)) {
  const logo = Math.round(Math.min(w, h) * 0.34);
  const buf = await sharp(Buffer.from(logoSvg()), { density: 384 }).resize(logo, logo).png().toBuffer();
  await mkdir(path.join(RES, dir), { recursive: true });
  await sharp({ create: { width: w, height: h, channels: 4, background: NAVY } })
    .composite([{ input: buf, gravity: 'center' }])
    .png()
    .toFile(path.join(RES, dir, 'splash.png'));
}
console.log('Assets gerados.');
