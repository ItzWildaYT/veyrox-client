const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("VeyroxRecorder", {
    saveRecording(arrayBuffer, type, extension = "webm") {
        return ipcRenderer.invoke("save-recording", arrayBuffer, type, extension);
    },
    openRecordingsFolder() {
        return ipcRenderer.invoke("open-recordings-folder");
    },
    openClipsFolder() {
        return ipcRenderer.invoke("open-clips-folder");
    },
    openDataFolder() {
        return ipcRenderer.invoke("open-data-folder");
    },
    exitBloxd() {
        return ipcRenderer.invoke("exit-bloxd");
    },
    reloadBloxd() {
        return ipcRenderer.invoke("reload-bloxd");
    },
    toggleFullscreen() {
        return ipcRenderer.invoke("toggle-fullscreen");
    },
    toggleMaximized() {
        return ipcRenderer.invoke("set-window-maximized");
    },
    getWindowState() {
        return ipcRenderer.invoke("get-window-state");
    },
    getSystemInfo() {
        return ipcRenderer.invoke("get-system-info");
    },
    openExternal(url) {
        return ipcRenderer.invoke("open-external", url);
    }
});
