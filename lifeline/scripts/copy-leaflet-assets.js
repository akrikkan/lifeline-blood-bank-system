/**
 * scripts/copy-leaflet-assets.js
 * Runs automatically after `npm install` via "postinstall" hook.
 * Copies Leaflet default marker images to /public/leaflet/
 */
const fs   = require("fs");
const path = require("path");

const src  = path.join(__dirname, "..", "node_modules", "leaflet", "dist", "images");
const dest = path.join(__dirname, "..", "public", "leaflet");

if (!fs.existsSync(src)) {
  console.warn("[copy-leaflet-assets] leaflet not installed yet — skipping.");
  process.exit(0);
}

fs.mkdirSync(dest, { recursive: true });

const files = ["marker-icon.png", "marker-icon-2x.png", "marker-shadow.png"];
files.forEach((file) => {
  const from = path.join(src, file);
  const to   = path.join(dest, file);
  if (fs.existsSync(from)) {
    fs.copyFileSync(from, to);
    console.log(`[copy-leaflet-assets] Copied ${file} → public/leaflet/${file}`);
  }
});
