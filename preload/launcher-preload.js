const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("VeyroxLauncher", {
    launchBloxd(mode) {
        return ipcRenderer.invoke("launch-bloxd", mode);
    },
    returnToLauncher() {
        return ipcRenderer.invoke("return-to-launcher");
    },
    toggleFullscreen() {
        return ipcRenderer.invoke("toggle-fullscreen");
    },
    toggleMaximized() {
        return ipcRenderer.invoke("set-window-maximized");
    },
    reloadBloxd() {
        return ipcRenderer.invoke("reload-bloxd");
    },
    getWindowState() {
        return ipcRenderer.invoke("get-window-state");
    },
    openDataFolder() {
        return ipcRenderer.invoke("open-data-folder");
    },
    openRecordingsFolder() {
        return ipcRenderer.invoke("open-recordings-folder");
    },
    openClipsFolder() {
        return ipcRenderer.invoke("open-clips-folder");
    },
    getSystemInfo() {
        return ipcRenderer.invoke("get-system-info");
    },
    openExternal(url) {
        return ipcRenderer.invoke("open-external", url);
    }
});
