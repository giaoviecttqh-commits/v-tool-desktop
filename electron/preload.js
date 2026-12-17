const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("vtoolDesktop", {
  appId: process.env.VTOOL_APP_ID || "vn.io.vtool.officepdf",
  packId: process.env.VTOOL_PACK_ID || "office-pdf",
  version: process.env.VTOOL_APP_VERSION || "1.0.0",
  storeId: process.env.VTOOL_STORE_ID || "",
  platform: process.platform,
  onSelectTool: (callback) => {
    if (typeof callback !== "function") return () => {};
    const listener = (_event, slug) => callback(slug);
    ipcRenderer.on("vtool:select-tool", listener);
    return () => ipcRenderer.removeListener("vtool:select-tool", listener);
  },
  retryConnection: () => ipcRenderer.invoke("vtool:retry-connection"),
  openExternal: (url) => ipcRenderer.invoke("vtool:open-external", url),
  openStoreUpdate: (storeUrl, storeProtocolUrl) =>
    ipcRenderer.invoke("vtool:open-store-update", { storeUrl, storeProtocolUrl }),
});
