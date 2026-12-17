import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, "build", "store-assets");
const sourceLogo = path.resolve(rootDir, "..", "V-Tool-Site", "public", "logo.png");

fs.mkdirSync(outDir, { recursive: true });

async function main() {
  const trimmed = await sharp(sourceLogo).trim().png().toBuffer();

  // 1:1 Box art (1080x1080)
  const logoBox = await sharp(trimmed)
    .resize(480, 480, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const boxSvg = Buffer.from(`
    <svg width="1080" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1d4ed8"/>
          <stop offset="100%" stop-color="#312e81"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#g)"/>
      <circle cx="540" cy="430" r="290" fill="rgba(255,255,255,0.08)"/>
      <text x="540" y="845" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="64" font-weight="800">V-Tool QR PDF &amp; Office</text>
      <text x="540" y="920" text-anchor="middle" fill="#bfdbfe" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="600">PDF • VietQR • Signature • OCR • Scanner</text>
    </svg>
  `);

  await sharp(boxSvg)
    .composite([{ input: logoBox, top: 190, left: 300 }])
    .png()
    .toFile(path.join(outDir, "box-art-1080x1080.png"));

  // 9:16 Poster art (720x1080)
  const logoPoster = await sharp(trimmed)
    .resize(360, 360, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const posterSvg = Buffer.from(`
    <svg width="720" height="1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1d4ed8"/>
          <stop offset="100%" stop-color="#312e81"/>
        </linearGradient>
      </defs>
      <rect width="720" height="1080" fill="url(#g)"/>
      <circle cx="360" cy="410" r="220" fill="rgba(255,255,255,0.08)"/>
      <text x="360" y="730" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="52" font-weight="800">V-Tool</text>
      <text x="360" y="795" text-anchor="middle" fill="#e0e7ff" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="700">QR PDF &amp; Office</text>
      <text x="360" y="870" text-anchor="middle" fill="#bfdbfe" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600">7-in-1 Windows Office Suite</text>
    </svg>
  `);

  await sharp(posterSvg)
    .composite([{ input: logoPoster, top: 230, left: 180 }])
    .png()
    .toFile(path.join(outDir, "poster-art-720x1080.png"));

  console.log("Generated Store art in:", outDir);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
