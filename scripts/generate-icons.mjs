import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const buildDir = path.join(rootDir, "build");
const appxDir = path.join(buildDir, "appx");

const logoCandidates = [
  path.resolve(rootDir, "..", "V-Tool-Site", "public", "logo.png"),
  path.resolve(rootDir, "..", "V-Tool-Site", "public", "logo VTool.png"),
  path.resolve(rootDir, "..", "V-Tool-Site", "public", "favicon-192x192.png"),
];

const sourceLogo = logoCandidates.find((p) => fs.existsSync(p));
if (!sourceLogo) {
  console.error("Khong tim thay file logo nguon trong V-Tool-Site/public/");
  process.exit(1);
}

fs.mkdirSync(appxDir, { recursive: true });

// Trim transparent margins first (e.g. 2400x1200 -> 1200x1200) so taskbar/shortcut icons render full-size
async function loadTrimmedLogoBuffer() {
  return sharp(sourceLogo).trim().png().toBuffer();
}

async function generateSquarePng(trimmedBuf, size, outPath, paddingRatio = 0) {
  const inner = Math.max(1, Math.round(size * (1 - paddingRatio * 2)));
  const resized = await sharp(trimmedBuf)
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  if (paddingRatio <= 0) {
    await sharp(resized).png().toFile(outPath);
    return;
  }

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: resized, gravity: "center" }])
    .png()
    .toFile(outPath);
}

async function generateWidePng(trimmedBuf, width, height, outPath) {
  const logoSize = Math.round(height * 0.72);
  const resized = await sharp(trimmedBuf)
    .resize(logoSize, logoSize, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 37, g: 99, b: 235, alpha: 1 },
    },
  })
    .composite([{ input: resized, gravity: "center" }])
    .png()
    .toFile(outPath);
}

async function main() {
  console.log("Using source logo:", sourceLogo);
  const trimmedBuf = await loadTrimmedLogoBuffer();
  const meta = await sharp(trimmedBuf).metadata();
  console.log(`Trimmed logo dimensions: ${meta.width}x${meta.height}`);

  // Full-bleed desktop icon PNG + multi-size ICO (crisp & large on Windows Taskbar)
  await generateSquarePng(trimmedBuf, 512, path.join(buildDir, "icon.png"), 0);

  const icoTempSizes = [16, 24, 32, 48, 64, 128, 256];
  const icoBuffers = [];
  for (const s of icoTempSizes) {
    const buf = await sharp(trimmedBuf)
      .resize(s, s, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    icoBuffers.push(buf);
  }
  const icoBuf = await pngToIco(icoBuffers);
  fs.writeFileSync(path.join(buildDir, "icon.ico"), icoBuf);

  // Microsoft Store AppX/MSIX assets (full-size & unplated taskbar variants)
  await generateSquarePng(trimmedBuf, 50, path.join(appxDir, "StoreLogo.png"), 0);
  await generateSquarePng(trimmedBuf, 44, path.join(appxDir, "Square44x44Logo.png"), 0);
  await generateSquarePng(
    trimmedBuf,
    48,
    path.join(appxDir, "Square44x44Logo.altform-unplated_targetsize-48.png"),
    0
  );
  await generateSquarePng(
    trimmedBuf,
    256,
    path.join(appxDir, "Square44x44Logo.altform-unplated_targetsize-256.png"),
    0
  );
  await generateSquarePng(trimmedBuf, 150, path.join(appxDir, "Square150x150Logo.png"), 0.08);
  await generateWidePng(trimmedBuf, 310, 150, path.join(appxDir, "Wide310x150Logo.png"));

  console.log("Generated full-size icons successfully in:", buildDir);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
