import fs from 'node:fs';
import path from 'node:path';
import pkg from '../apps/web/node_modules/@playwright/test/index.js';
const { chromium } = pkg;

const root = process.cwd();
const brandAssetsDir = path.join(root, 'packages/brand-assets');
const svgDir = path.join(brandAssetsDir, 'svg');
const pngDir = path.join(brandAssetsDir, 'png');
const webPublicDir = path.join(root, 'apps/web/public');
const mobileAssetsDir = path.join(root, 'apps/mobile/assets');

for (const dir of [brandAssetsDir, svgDir, pngDir, webPublicDir, mobileAssetsDir]) {
  fs.mkdirSync(dir, { recursive: true });
}

// 1. Standalone Brand Mark (L-geometry with interconnected life systems path)
// ViewBox: 0 0 120 120
// The mark features a continuous precision geometric system:
// - Vertical stem: Structure, focus, personal organization (Y: 20 -> 96, X: 24 -> 48)
// - Horizontal base: Forward momentum, daily progress (X: 24 -> 96, Y: 72 -> 96)
// - Intersecting flow: Smooth inner & outer geometry with an accent spark / focus nexus
function getSymbolSvg({ isDark = true, monochrome = false } = {}) {
  const bg = isDark ? '#0B0F17' : '#F8F9FA';
  const primaryGrad = monochrome
    ? (isDark ? '#FFFFFF' : '#0F172A')
    : 'url(#lifeos-cyan-grad)';
  const secondaryGrad = monochrome
    ? (isDark ? 'rgba(255,255,255,0.7)' : 'rgba(15,23,42,0.7)')
    : 'url(#lifeos-blue-grad)';
  const nodeGrad = monochrome
    ? (isDark ? '#FFFFFF' : '#0F172A')
    : 'url(#lifeos-accent-grad)';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <defs>
    <linearGradient id="lifeos-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8" />
      <stop offset="60%" stop-color="#0EA5E9" />
      <stop offset="100%" stop-color="#0284C7" />
    </linearGradient>
    <linearGradient id="lifeos-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0284C7" />
      <stop offset="100%" stop-color="#0369A1" />
    </linearGradient>
    <linearGradient id="lifeos-accent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E0F2FE" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <filter id="subtle-glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="3" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Geometric L Emblem: Structured Path & Personal Balance -->
  <g id="brand-mark">
    <!-- Vertical Spine (Focus & Organization) -->
    <rect x="24" y="20" width="22" height="56" rx="11" fill="${primaryGrad}" />
    
    <!-- Base Turn Nexus & Foundation Track (Habits & Progress) -->
    <path d="M 24 66
             A 11 11 0 0 1 46 66
             L 46 75
             L 85 75
             A 11 11 0 0 1 85 97
             L 35 97
             A 11 11 0 0 1 24 86
             Z"
          fill="${primaryGrad}" />

    <!-- Secondary Harmonic Node (Balance & Clarity in secondary life domain) -->
    <circle cx="78" cy="40" r="11" fill="${nodeGrad}" />
    
    <!-- Connected System Bridge (Linking Focus to Action) -->
    <path d="M 52 40 L 67 40" stroke="${secondaryGrad}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0.5 8" />
    
    <!-- Forward Momentum Accent (Action point at the horizontal tip) -->
    <circle cx="85" cy="86" r="4.5" fill="${isDark ? '#0B0F17' : '#FFFFFF'}" />
  </g>
</svg>`;
}

// 2. Horizontal Logo with Wordmark
function getHorizontalLogoSvg({ isDark = true } = {}) {
  const textColor = isDark ? '#F9FAFB' : '#0F172A';
  const subtitleColor = isDark ? '#94A3B8' : '#64748B';
  const accentColor = isDark ? '#38BDF8' : '#0284C7';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 72" width="340" height="72">
  <defs>
    <linearGradient id="h-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8" />
      <stop offset="60%" stop-color="#0EA5E9" />
      <stop offset="100%" stop-color="#0284C7" />
    </linearGradient>
    <linearGradient id="h-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0284C7" />
      <stop offset="100%" stop-color="#0369A1" />
    </linearGradient>
    <linearGradient id="h-accent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E0F2FE" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
  </defs>

  <!-- Scaled Brand Mark (48x48 placed at x=12, y=12) -->
  <g transform="translate(12, 12) scale(0.4)">
    <rect x="24" y="20" width="22" height="56" rx="11" fill="url(#h-cyan-grad)" />
    <path d="M 24 66
             A 11 11 0 0 1 46 66
             L 46 75
             L 85 75
             A 11 11 0 0 1 85 97
             L 35 97
             A 11 11 0 0 1 24 86
             Z"
          fill="url(#h-cyan-grad)" />
    <circle cx="78" cy="40" r="11" fill="url(#h-accent-grad)" />
    <path d="M 52 40 L 67 40" stroke="url(#h-blue-grad)" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0.5 8" />
    <circle cx="85" cy="86" r="4.5" fill="${isDark ? '#0B0F17' : '#FFFFFF'}" />
  </g>

  <!-- Wordmark Text -->
  <text x="76" y="44"
        font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        font-size="28"
        font-weight="700"
        letter-spacing="-0.03em"
        fill="${textColor}">
    Life<tspan dx="5" fill="${accentColor}">OS</tspan>
  </text>
</svg>`;
}

// 3. Android Splash Screen SVG
function getSplashSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">
  <defs>
    <linearGradient id="splash-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8" />
      <stop offset="60%" stop-color="#0EA5E9" />
      <stop offset="100%" stop-color="#0284C7" />
    </linearGradient>
    <linearGradient id="splash-accent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E0F2FE" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <linearGradient id="splash-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0284C7" />
      <stop offset="100%" stop-color="#0369A1" />
    </linearGradient>
  </defs>

  <!-- Background -->
  <rect width="1080" height="1920" fill="#0B0F17" />

  <!-- Center Group -->
  <g transform="translate(420, 800)">
    <!-- Symbol scaled to 240x240 -->
    <g transform="scale(2)">
      <rect x="24" y="20" width="22" height="56" rx="11" fill="url(#splash-cyan-grad)" />
      <path d="M 24 66
               A 11 11 0 0 1 46 66
               L 46 75
               L 85 75
               A 11 11 0 0 1 85 97
               L 35 97
               A 11 11 0 0 1 24 86
               Z"
            fill="url(#splash-cyan-grad)" />
      <circle cx="78" cy="40" r="11" fill="url(#splash-accent-grad)" />
      <path d="M 52 40 L 67 40" stroke="url(#splash-blue-grad)" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0.5 8" />
      <circle cx="85" cy="86" r="4.5" fill="#0B0F17" />
    </g>

    <!-- Wordmark below symbol -->
    <text x="120" y="320"
          text-anchor="middle"
          font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
          font-size="44"
          font-weight="700"
          letter-spacing="-0.03em"
          fill="#F9FAFB">
      Life<tspan dx="8" fill="#38BDF8">OS</tspan>
    </text>
  </g>
</svg>`;
}

// 4. Android Adaptive Icon Foreground SVG (1024x1024 canvas with symbol centered in safe-zone)
function getAdaptiveIconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="ai-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8" />
      <stop offset="60%" stop-color="#0EA5E9" />
      <stop offset="100%" stop-color="#0284C7" />
    </linearGradient>
    <linearGradient id="ai-accent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E0F2FE" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <linearGradient id="ai-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0284C7" />
      <stop offset="100%" stop-color="#0369A1" />
    </linearGradient>
  </defs>

  <!-- Centered symbol within 66% safe-zone (bounds: ~480x480 at center 512, 512) -->
  <g transform="translate(272, 272) scale(4)">
    <rect x="24" y="20" width="22" height="56" rx="11" fill="url(#ai-cyan-grad)" />
    <path d="M 24 66
             A 11 11 0 0 1 46 66
             L 46 75
             L 85 75
             A 11 11 0 0 1 85 97
             L 35 97
             A 11 11 0 0 1 24 86
             Z"
          fill="url(#ai-cyan-grad)" />
    <circle cx="78" cy="40" r="11" fill="url(#ai-accent-grad)" />
    <path d="M 52 40 L 67 40" stroke="url(#ai-blue-grad)" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0.5 8" />
    <circle cx="85" cy="86" r="4.5" fill="#0B0F17" />
  </g>
</svg>`;
}

// 5. Standard Launcher Icon (1024x1024 with Navy background + rounded container for preview/store)
function getLauncherIconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="launcher-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#111827" />
      <stop offset="100%" stop-color="#0B0F17" />
    </linearGradient>
    <linearGradient id="li-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8" />
      <stop offset="60%" stop-color="#0EA5E9" />
      <stop offset="100%" stop-color="#0284C7" />
    </linearGradient>
    <linearGradient id="li-accent-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E0F2FE" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <linearGradient id="li-blue-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0284C7" />
      <stop offset="100%" stop-color="#0369A1" />
    </linearGradient>
  </defs>

  <!-- Background Canvas -->
  <rect width="1024" height="1024" fill="url(#launcher-bg)" />

  <!-- Subtle Ambient Glow -->
  <circle cx="512" cy="512" r="340" fill="#0EA5E9" opacity="0.08" />

  <!-- Centered Symbol -->
  <g transform="translate(262, 262) scale(4.16)">
    <rect x="24" y="20" width="22" height="56" rx="11" fill="url(#li-cyan-grad)" />
    <path d="M 24 66
             A 11 11 0 0 1 46 66
             L 46 75
             L 85 75
             A 11 11 0 0 1 85 97
             L 35 97
             A 11 11 0 0 1 24 86
             Z"
          fill="url(#li-cyan-grad)" />
    <circle cx="78" cy="40" r="11" fill="url(#li-accent-grad)" />
    <path d="M 52 40 L 67 40" stroke="url(#li-blue-grad)" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0.5 8" />
    <circle cx="85" cy="86" r="4.5" fill="#0B0F17" />
  </g>
</svg>`;
}

async function main() {
  console.log('Generating vector SVG assets...');

  const symbolDark = getSymbolSvg({ isDark: true });
  const symbolLight = getSymbolSvg({ isDark: false });
  const symbolMonoDark = getSymbolSvg({ isDark: true, monochrome: true });
  const symbolMonoLight = getSymbolSvg({ isDark: false, monochrome: true });
  const logoHorizDark = getHorizontalLogoSvg({ isDark: true });
  const logoHorizLight = getHorizontalLogoSvg({ isDark: false });
  const adaptiveIconSvg = getAdaptiveIconSvg();
  const launcherIconSvg = getLauncherIconSvg();
  const splashSvg = getSplashSvg();

  // Save SVG sources in packages/brand-assets/svg/
  fs.writeFileSync(path.join(svgDir, 'symbol.svg'), symbolDark);
  fs.writeFileSync(path.join(svgDir, 'symbol-dark.svg'), symbolDark);
  fs.writeFileSync(path.join(svgDir, 'symbol-light.svg'), symbolLight);
  fs.writeFileSync(path.join(svgDir, 'symbol-mono-dark.svg'), symbolMonoDark);
  fs.writeFileSync(path.join(svgDir, 'symbol-mono-light.svg'), symbolMonoLight);
  fs.writeFileSync(path.join(svgDir, 'logo-horizontal.svg'), logoHorizDark);
  fs.writeFileSync(path.join(svgDir, 'logo-horizontal-dark.svg'), logoHorizDark);
  fs.writeFileSync(path.join(svgDir, 'logo-horizontal-light.svg'), logoHorizLight);
  fs.writeFileSync(path.join(svgDir, 'adaptive-icon.svg'), adaptiveIconSvg);
  fs.writeFileSync(path.join(svgDir, 'launcher-icon.svg'), launcherIconSvg);
  fs.writeFileSync(path.join(svgDir, 'splash.svg'), splashSvg);

  // Copy web SVGs to apps/web/public/
  fs.writeFileSync(path.join(webPublicDir, 'icon.svg'), symbolDark);
  fs.writeFileSync(path.join(webPublicDir, 'logo.svg'), symbolDark);
  fs.writeFileSync(path.join(webPublicDir, 'logo-horizontal.svg'), logoHorizDark);
  fs.writeFileSync(path.join(webPublicDir, 'logo-horizontal-light.svg'), logoHorizLight);

  console.log('Starting Playwright Chromium to render high-resolution PNG assets...');
  const browser = await chromium.launch();
  const page = await browser.newPage();

  async function renderSvgToPng(svgContent, width, height, outputPath, { transparent = false } = {}) {
    const html = `<!DOCTYPE html>
<html>
<head>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: ${width}px; height: ${height}px; background: ${transparent ? 'transparent' : 'transparent'}; overflow: hidden; }
    svg { width: 100%; height: 100%; display: block; }
  </style>
</head>
<body>
  ${svgContent}
</body>
</html>`;
    await page.setViewportSize({ width, height });
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: outputPath, omitBackground: transparent });
    console.log(`Rendered: ${path.relative(root, outputPath)} (${width}x${height})`);
  }

  // Render launcher icon (1024x1024)
  await renderSvgToPng(launcherIconSvg, 1024, 1024, path.join(pngDir, 'icon-1024.png'));
  await renderSvgToPng(launcherIconSvg, 1024, 1024, path.join(mobileAssetsDir, 'icon.png'));

  // Render adaptive icon foreground (1024x1024 transparent)
  await renderSvgToPng(adaptiveIconSvg, 1024, 1024, path.join(pngDir, 'adaptive-icon.png'), { transparent: true });
  await renderSvgToPng(adaptiveIconSvg, 1024, 1024, path.join(mobileAssetsDir, 'adaptive-icon.png'), { transparent: true });

  // Render splash screen (1080x1920)
  await renderSvgToPng(splashSvg, 1080, 1920, path.join(pngDir, 'splash.png'));
  await renderSvgToPng(splashSvg, 1080, 1920, path.join(mobileAssetsDir, 'splash.png'));

  // Render Apple Touch Icon (180x180)
  await renderSvgToPng(launcherIconSvg, 180, 180, path.join(pngDir, 'apple-touch-icon-180.png'));
  await renderSvgToPng(launcherIconSvg, 180, 180, path.join(webPublicDir, 'apple-icon.png'));

  // Render Web Favicon PNGs (32x32, 16x16)
  await renderSvgToPng(launcherIconSvg, 32, 32, path.join(pngDir, 'favicon-32.png'));
  await renderSvgToPng(launcherIconSvg, 32, 32, path.join(webPublicDir, 'icon.png'));
  await renderSvgToPng(launcherIconSvg, 16, 16, path.join(pngDir, 'favicon-16.png'));

  // Create standard multi-size favicon.ico from 32x32 PNG
  // Simple ICO container for 32x32 PNG data
  const png32Buffer = fs.readFileSync(path.join(webPublicDir, 'icon.png'));
  const icoHeader = Buffer.alloc(6);
  icoHeader.writeUInt16LE(0, 0); // reserved
  icoHeader.writeUInt16LE(1, 2); // ICO type 1
  icoHeader.writeUInt16LE(1, 4); // 1 image

  const icoEntry = Buffer.alloc(16);
  icoEntry.writeUInt8(32, 0); // width
  icoEntry.writeUInt8(32, 1); // height
  icoEntry.writeUInt8(0, 2);  // color palette
  icoEntry.writeUInt8(0, 3);  // reserved
  icoEntry.writeUInt16LE(1, 4); // color planes
  icoEntry.writeUInt16LE(32, 6); // bpp
  icoEntry.writeUInt32LE(png32Buffer.length, 8); // image size
  icoEntry.writeUInt32LE(22, 12); // offset (6 + 16)

  const icoBuffer = Buffer.concat([icoHeader, icoEntry, png32Buffer]);
  fs.writeFileSync(path.join(webPublicDir, 'favicon.ico'), icoBuffer);
  fs.writeFileSync(path.join(pngDir, 'favicon.ico'), icoBuffer);
  console.log(`Rendered: ${path.relative(root, path.join(webPublicDir, 'favicon.ico'))}`);

  await browser.close();
  console.log('Brand asset generation complete.');
}

main().catch(err => {
  console.error('Asset generation failed:', err);
  process.exit(1);
});
