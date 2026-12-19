// Generates the Android launcher icon, adaptive icon layers, launch-screen artwork, the Play Store
// icon and the Google sign-in mark from the Nivara brand (plum #251a34, lime #e0fa87, "apartment" glyph).
// Usage: node scripts/build-app-icons.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const res = "mobile/android/app/src/main/res";
const plum = "#251a34", lime = "#e0fa87";
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
// Material Symbols "apartment" (24×24), the glyph used by the in-app Brand widget.
const glyph = "M17 11V3H7v4H3v14h8v-4h2v4h8V11h-4zM7 19H5v-2h2v2zm0-4H5v-2h2v2zm0-4H5V9h2v2zm4 4H9v-2h2v2zm0-4H9V9h2v2zm0-4H9V5h2v2zm4 8h-2v-2h2v2zm0-4h-2V9h2v2zm0-4h-2V5h2v2zm4 12h-2v-2h2v2zm0-4h-2v-2h2v2z";

/** An SVG of `size` units: an optional rounded tile of `tile` units and the glyph at `mark` units, centred. */
function art({ size, tile = 0, radius = 0.28, tileColor = plum, mark, markColor = lime }) {
  const t = (size - tile) / 2, m = (size - mark) / 2, s = mark / 24;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
${tile ? `<rect x="${t}" y="${t}" width="${tile}" height="${tile}" rx="${tile * radius}" fill="${tileColor}"/>` : ""}
<path transform="translate(${m} ${m}) scale(${s})" fill="${markColor}" d="${glyph}"/></svg>`);
}
async function png(svg, px, file) {
  mkdirSync(file.slice(0, file.lastIndexOf("/")), { recursive: true });
  await sharp(svg, { density: 72 * (px / Number(/width="([\d.]+)"/.exec(svg.toString())[1])) }).resize(px, px).png().toFile(file);
}

for (const [name, k] of Object.entries(densities)) {
  // Legacy launcher icon (48 dp): plum tile, lime building.
  await png(art({ size: 48, tile: 44, radius: 0.24, mark: 28 }), 48 * k, `${res}/mipmap-${name}/ic_launcher.png`);
  // Adaptive icon layers (108 dp; the visible safe zone is the central 66 dp).
  await png(art({ size: 108, mark: 52 }), 108 * k, `${res}/mipmap-${name}/ic_launcher_foreground.png`);
  await png(art({ size: 108, mark: 52, markColor: "#ffffff" }), 108 * k, `${res}/mipmap-${name}/ic_launcher_monochrome.png`);
  // Launch screen before Android 12: the lime Brand tile with a plum building (96 dp).
  await png(art({ size: 96, tile: 96, tileColor: lime, mark: 62, markColor: plum }), 96 * k, `${res}/drawable-${name}/splash_logo.png`);
  // Android 12+ splash icon: 288 dp canvas, content inside the central 192 dp circle.
  await png(art({ size: 288, tile: 124, tileColor: lime, mark: 80, markColor: plum }), 288 * k, `${res}/drawable-${name}/splash_icon.png`);
}
mkdirSync(`${res}/mipmap-anydpi-v26`, { recursive: true });
writeFileSync(`${res}/mipmap-anydpi-v26/ic_launcher.xml`, `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`);
// Play Store listing icon (512 × 512, full-bleed; Google Play applies the rounding).
await png(art({ size: 512, tile: 512, radius: 0, mark: 300 }), 512, "mobile/store/play-store-icon-512.png");
// Google "G" for the Continue with Google button.
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`)).png().toFile("mobile/assets/google-g.png");
console.log("App icons, launch screen artwork, Play Store icon and Google mark generated.");
