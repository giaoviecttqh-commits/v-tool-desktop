import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const [, , packId = "office-pdf", mode = "appx"] = process.argv;
const appConfigPath = path.join(rootDir, "apps", `${packId}.json`);

if (!fs.existsSync(appConfigPath)) {
  console.error(`Khong tim thay cau hinh goi: ${appConfigPath}`);
  process.exit(1);
}

const appConfig = JSON.parse(fs.readFileSync(appConfigPath, "utf8"));
const activeAppPath = path.join(rootDir, "electron", "active-app.json");
fs.writeFileSync(activeAppPath, JSON.stringify(appConfig, null, 2), "utf8");

function runBin(cmd, args, envExtra = {}) {
  const isWin = process.platform === "win32";
  const bin = isWin && cmd === "npx" ? "npx.cmd" : cmd;
  const res = spawnSync(bin, args, {
    cwd: rootDir,
    stdio: "inherit",
    shell: isWin,
    env: { ...process.env, ...envExtra },
  });
  if (res.status !== 0) {
    process.exit(res.status || 1);
  }
}

if (mode === "dev" || mode === "dev-local") {
  const envExtra =
    mode === "dev-local" ? { VTOOL_BASE_URL: "http://localhost:3000" } : {};
  console.log(
    `Launching ${appConfig.displayName} (${mode === "dev-local" ? "http://localhost:3000" : appConfig.baseUrl})...`
  );
  runBin("npx", ["electron", "."], envExtra);
  process.exit(0);
}

// Ensure icons exist before packaging
const iconIco = path.join(rootDir, "build", "icon.ico");
if (!fs.existsSync(iconIco)) {
  runBin("node", ["scripts/generate-icons.mjs"]);
}

const isLinux = mode === "linux";
const isMac = mode === "mac";

const targets =
  mode === "all"
    ? ["appx", "nsis"]
    : mode === "nsis"
    ? ["nsis"]
    : ["appx"];

const builderConfig = {
  appId: appConfig.appId,
  productName: appConfig.productName,
  copyright: `Copyright © ${new Date().getFullYear()} ${appConfig.store.publisherDisplayName}`,
  directories: {
    output: `dist/${packId}`,
    buildResources: "build",
  },
  files: [
    "electron/**/*",
    "build/icon.ico",
    "build/icon.png",
    "package.json",
  ],
  asar: true,
  win: {
    target: targets.map((t) => ({ target: t, arch: ["x64"] })),
    icon: "build/icon.ico",
    signAndEditExecutable: false,
  },
  linux: {
    target: ["AppImage", "deb"],
    icon: "build/icon.png",
    category: "Office",
    maintainer: "V-Tool <contact@vtool.io.vn>",
    synopsis: appConfig.displayName,
    description: appConfig.description,
  },
  mac: {
    target: ["dmg"],
    icon: "build/icon.png",
    category: "public.app-category.productivity",
  },
  publish: null,
  appx: {
    applicationId: appConfig.store.applicationId,
    identityName: appConfig.store.identityName,
    publisher: appConfig.store.publisher,
    publisherDisplayName: appConfig.store.publisherDisplayName,
    displayName: appConfig.displayName,
    backgroundColor: "#2563EB",
    languages: ["vi-VN", "en-US"],
    showNameOnTiles: true,
    setBuildNumber: false,
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: appConfig.displayName,
  },
};

const generatedConfigPath = path.join(rootDir, "electron-builder.generated.json");
fs.writeFileSync(generatedConfigPath, JSON.stringify(builderConfig, null, 2), "utf8");

if (isLinux) {
  console.log(`Building ${appConfig.displayName} (Linux AppImage + deb) -> dist/${packId}`);
  runBin("npx", ["electron-builder", "--linux", "--publish", "never", "--config", "electron-builder.generated.json"], {
    CSC_IDENTITY_AUTO_DISCOVERY: "false",
  });
} else if (isMac) {
  console.log(`Building ${appConfig.displayName} (macOS dmg) -> dist/${packId}`);
  runBin("npx", ["electron-builder", "--mac", "--publish", "never", "--config", "electron-builder.generated.json"], {
    CSC_IDENTITY_AUTO_DISCOVERY: "false",
  });
} else {
  console.log(`Building ${appConfig.displayName} (${targets.join(", ")}) -> dist/${packId}`);
  runBin("npx", ["electron-builder", "--win", "--publish", "never", "--config", "electron-builder.generated.json"], {
    CSC_IDENTITY_AUTO_DISCOVERY: "false",
  });
}
