// Derives listing-sized views from the seven Unsplash-licensed source photographs in public/photos.
// The Unsplash License permits modification; crops give the demo listings varied covers.
// Usage: node scripts/build-demo-photos.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

// [output, source, left, top, width, height] as fractions of the source image.
const views = [
  ["living-sunlit", "apartment", 0, 0, 1, 1],
  ["living-sofa", "apartment", 0.42, 0.28, 0.58, 0.62],
  ["living-chairs", "apartment", 0, 0.3, 0.6, 0.66],
  ["living-gallery-wall", "apartment", 0.2, 0.05, 0.62, 0.62],
  ["dining-stair", "flat", 0, 0, 1, 1],
  ["dining-table", "flat", 0, 0.3, 0.62, 0.66],
  ["kitchen-open", "flat", 0.44, 0.16, 0.5, 0.56],
  ["lounge-courtyard", "flat", 0.6, 0.12, 0.4, 0.6],
  ["villa-pool", "hero", 0, 0, 1, 1],
  ["villa-facade", "hero", 0.38, 0, 0.62, 0.72],
  ["villa-deck", "hero", 0, 0.45, 0.72, 0.55],
  ["house-pool", "house", 0, 0, 1, 1],
  ["house-terrace", "house", 0.04, 0.02, 0.66, 0.68],
  ["house-stair", "house", 0.56, 0.2, 0.44, 0.62],
  ["office-glass", "office", 0, 0, 1, 1],
  ["office-corridor", "office", 0.44, 0.08, 0.56, 0.84],
  ["office-cabin", "office", 0, 0.18, 0.58, 0.7],
  ["plot-sunset", "plot", 0, 0, 1, 1],
  ["plot-field", "plot", 0, 0.4, 0.72, 0.6],
  ["plot-horizon", "plot", 0.32, 0.2, 0.68, 0.62],
  ["family-lounge", "villa", 0, 0, 1, 1],
  ["family-kitchen", "villa", 0.3, 0.12, 0.5, 0.56],
  ["family-sofa", "villa", 0.06, 0.38, 0.62, 0.62],
  ["family-feature-wall", "villa", 0.6, 0.06, 0.4, 0.84],
];

mkdirSync("public/photos/demo", { recursive: true });
for (const [name, source, left, top, width, height] of views) {
  const input = sharp("public/photos/" + source + ".jpg");
  const meta = await input.metadata();
  const region = {
    left: Math.round(meta.width * left), top: Math.round(meta.height * top),
    width: Math.round(meta.width * width), height: Math.round(meta.height * height),
  };
  await input.extract(region).resize(1600, 1200, { fit: "cover", position: "attention" })
    .jpeg({ quality: 78, mozjpeg: true }).toFile("public/photos/demo/" + name + ".jpg");
}
console.log("Wrote " + views.length + " demo photographs to public/photos/demo.");
