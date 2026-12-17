const path = require("path");
const fs = require("fs");
const { app, BrowserWindow, Menu, shell, ipcMain, dialog, session } = require("electron");

function loadAppConfig() {
  const candidates = [
    path.join(__dirname, "active-app.json"),
    path.join(__dirname, "..", "apps", "office-pdf.json"),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    }
  }
  throw new Error("Missing app configuration JSON.");
}

const APP_CONFIG = loadAppConfig();
const BASE_URL = (process.env.VTOOL_BASE_URL || APP_CONFIG.baseUrl || "https://vtool.io.vn").replace(
  /\/+$/,
  ""
);
const START_URL = `${BASE_URL}${APP_CONFIG.startPath}?utm_source=msstore&app=${encodeURIComponent(
  APP_CONFIG.packId
)}`;
const ALLOWED_ORIGIN = new URL(BASE_URL).origin;
const ALLOWED_PATH_PREFIX = APP_CONFIG.startPath;

process.env.VTOOL_APP_ID = APP_CONFIG.appId;
process.env.VTOOL_PACK_ID = APP_CONFIG.packId;
process.env.VTOOL_APP_VERSION = APP_CONFIG.version;
process.env.VTOOL_STORE_ID = APP_CONFIG.store?.storeId || "";

let mainWindow = null;

function isAllowedInternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.origin !== ALLOWED_ORIGIN) return false;
    return parsed.pathname === ALLOWED_PATH_PREFIX || parsed.pathname.startsWith(`${ALLOWED_PATH_PREFIX}/`);
  } catch {
    return false;
  }
}

function loadMainApp() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.loadURL(START_URL).catch(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadFile(path.join(__dirname, "offline.html"));
    }
  });
}

function buildNativeMenu() {
  const toolMenuItems = (APP_CONFIG.tools || []).map((tool, index) => ({
    label: tool.label,
    accelerator: index < 9 ? `CmdOrCtrl+${index + 1}` : undefined,
    click: () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("vtool:select-tool", tool.slug);
      }
    },
  }));

  const template = [
    {
      label: "Công cụ",
      submenu: [
        ...toolMenuItems,
        { type: "separator" },
        {
          label: "Tải lại ứng dụng",
          accelerator: "CmdOrCtrl+R",
          click: () => loadMainApp(),
        },
        { type: "separator" },
        { role: "quit", label: "Thoát" },
      ],
    },
    {
      label: "Chỉnh sửa",
      submenu: [
        { role: "undo", label: "Hoàn tác" },
        { role: "redo", label: "Làm lại" },
        { type: "separator" },
        { role: "cut", label: "Cắt" },
        { role: "copy", label: "Sao chép" },
        { role: "paste", label: "Dán" },
        { role: "selectAll", label: "Chọn tất cả" },
      ],
    },
    {
      label: "Hiển thị",
      submenu: [
        { role: "resetZoom", label: "Kích thước mặc định" },
        { role: "zoomIn", label: "Phóng to" },
        { role: "zoomOut", label: "Thu nhỏ" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Toàn màn hình" },
      ],
    },
    {
      label: "Trợ giúp",
      submenu: [
        {
          label: "Chính sách bảo mật",
          click: () => shell.openExternal(APP_CONFIG.privacyUrl),
        },
        {
          label: "Liên hệ & Hỗ trợ",
          click: () => shell.openExternal(APP_CONFIG.supportUrl),
        },
        { type: "separator" },
        {
          label: `Giới thiệu ${APP_CONFIG.displayName}`,
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: "info",
              title: APP_CONFIG.displayName,
              message: `${APP_CONFIG.displayName} v${APP_CONFIG.version}`,
              detail: `${APP_CONFIG.description}\n\nNhà phát hành: ${APP_CONFIG.store.publisherDisplayName}\nXử lý tệp trực tiếp trên thiết bị của bạn.`,
              buttons: ["Đóng"],
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const iconPath = path.join(__dirname, "..", "build", "icon.ico");

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: APP_CONFIG.displayName,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: "#f8fafc",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Identify Windows Store Desktop client in User-Agent for analytics
  const defaultUa = mainWindow.webContents.getUserAgent();
  mainWindow.webContents.setUserAgent(
    `${defaultUa} VToolDesktop/${APP_CONFIG.version} MSStorePack/${APP_CONFIG.packId}`
  );

  mainWindow.setMenuBarVisibility(false);

  mainWindow.on("page-title-updated", (event) => {
    event.preventDefault();
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  // Allow camera permission for Document Scanner tool inside allowed origin
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const url = webContents.getURL();
    if (permission === "media" && isAllowedInternalUrl(url)) {
      return callback(true);
    }
    return callback(false);
  });

  // Restrict navigation strictly to this Store pack route
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("file://")) return;
    if (!isAllowedInternalUrl(url)) {
      event.preventDefault();
      if (url.startsWith("https://") || url.startsWith("http://")) {
        shell.openExternal(url);
      }
    }
  });

  // Open target=_blank links safely in default system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  // Offline / Network failure fallback screen
  mainWindow.webContents.on("did-fail-load", (_event, errorCode, _errorDesc, validatedURL, isMainFrame) => {
    if (!isMainFrame) return;
    if (errorCode === -3) return; // ERR_ABORTED
    if (validatedURL && validatedURL.startsWith("file://")) return;
    mainWindow.loadFile(path.join(__dirname, "offline.html"));
  });

  buildNativeMenu();
  loadMainApp();
}

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    ipcMain.handle("vtool:retry-connection", () => {
      loadMainApp();
    });
    ipcMain.handle("vtool:open-external", (_event, rawUrl) => {
      if (
        typeof rawUrl === "string" &&
        (rawUrl.startsWith("https://") ||
          rawUrl.startsWith("http://") ||
          rawUrl.startsWith("ms-windows-store://"))
      ) {
        return shell.openExternal(rawUrl);
      }
    });
    ipcMain.handle("vtool:open-store-update", async (_event, payload) => {
      const storeId = APP_CONFIG.store?.storeId || "";
      const protocolUrl =
        payload?.storeProtocolUrl ||
        (storeId ? `ms-windows-store://pdp/?productid=${storeId}` : "");
      const webUrl =
        payload?.storeUrl ||
        (storeId ? `https://apps.microsoft.com/detail/${storeId}` : BASE_URL);

      if (protocolUrl && protocolUrl.startsWith("ms-windows-store://")) {
        try {
          await shell.openExternal(protocolUrl);
          return;
        } catch {
          // Fallback to Microsoft Store web URL
        }
      }
      if (webUrl && (webUrl.startsWith("https://") || webUrl.startsWith("http://"))) {
        await shell.openExternal(webUrl);
      }
    });

    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
