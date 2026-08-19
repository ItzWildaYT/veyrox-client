const {
    app,
    BrowserWindow,
    ipcMain,
    session,
    shell,
    dialog
} = require("electron");


const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { autoUpdater } = require("electron-updater");

const APP_NAME = "VeyroxClient";
const BLOXD_URL = "https://bloxd.io/";
const BLOXD_PARTITION = "persist:veyrox-bloxd";

const APP_PATH = app.getAppPath();

const launcherPreload = path.join(
    APP_PATH,
    "preload",
    "launcher-preload.js"
);

const bloxdPreload = path.join(
    APP_PATH,
    "preload",
    "bloxd-preload.js"
);

const optimizerPath = path.join(
    APP_PATH,
    "optimizer",
    "optimizer.js"
);

const recorderPath = path.join(
    APP_PATH,
    "renderer",
    "recorder.js"
);

const rendererPath = path.join(
    APP_PATH,
    "renderer",
    "index.html"
);

const iconPath = path.join(
    APP_PATH,
    "assets",
    "icon.ico"
);

const userDataPath = app.getPath("userData");

const veyroxDataPath = path.join(
    userDataPath,
    "veyrox-client"
);

const recordingsDir = path.join(
    veyroxDataPath,
    "recordings"
);

const clipsDir = path.join(
    veyroxDataPath,
    "clips"
);

let mainWindow = null;

let performanceMode = "maxfps";

let currentPage = "launcher";

let navigationGeneration = 0;

let optimizerSource = null;

let recorderSource = null;
let updateDownloaded = false;
let updateVersion = null;
let bloxdPreloadRegistered = false;

const popupWindows = new Set();

const allowedModes = [
    "maxfps",
    "competitive",
    "balanced",
    "quality"
];

const allowedPermissions = [
    "media",
    "display-capture",
    "fullscreen",
    "pointerLock",
    "keyboardLock",
    "clipboard-read",
    "clipboard-sanitized-write",
    "notifications"
];

const blockedHosts = [
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "googletagservices.com",
    "adservice.google.com",
    "adnxs.com",
    "adsrvr.org",
    "taboola.com",
    "outbrain.com",
    "criteo.com",
    "amazon-adsystem.com",
    "pubmatic.com",
    "rubiconproject.com",
    "smartadserver.com",
    "openx.net",
    "scorecardresearch.com",
    "zedo.com",
    "adform.net",
    "moatads.com"
];

app.setName(APP_NAME);

app.setAppUserModelId(
    "com.veyrox.client"
);
function setupAutoUpdater() {
    if (!app.isPackaged) {
        console.log(
            "[Veyrox] Auto updater disabled in development mode."
        );

        return;
    }

    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on(
        "checking-for-update",
        () => {
            console.log(
                "[Veyrox] Checking for updates..."
            );
        }
    );

    autoUpdater.on(
        "update-available",
        async info => {
            console.log(
                "[Veyrox] Update available:",
                info.version
            );

            updateVersion =
                info.version;

            const result =
                await dialog.showMessageBox(
                    {
                        type:
                            "info",

                        title:
                            "VeyroxClient Update",

                        message:
                            `VeyroxClient ${info.version} is available.`,

                        detail:
                            "A new version of VeyroxClient is available. Would you like to download it now?",

                        buttons:
                            [
                                "Download Update",
                                "Later"
                            ],

                        defaultId:
                            0,

                        cancelId:
                            1
                    }
                );

            if (
                result.response ===
                0
            ) {
                try {
                    await autoUpdater.downloadUpdate();
                } catch (
                    error
                ) {
                    console.error(
                        "[Veyrox] Update download failed:",
                        error
                    );

                    dialog.showErrorBox(
                        "VeyroxClient Update",
                        "The update could not be downloaded."
                    );
                }
            }
        }
    );

    autoUpdater.on(
        "update-not-available",
        info => {
            console.log(
                "[Veyrox] VeyroxClient is up to date:",
                info.version
            );
        }
    );

    autoUpdater.on(
        "download-progress",
        progress => {
            console.log(
                `[Veyrox] Update download: ${Math.round(
                    progress.percent
                )}%`
            );
        }
    );

    autoUpdater.on(
        "update-downloaded",
        async info => {
            updateDownloaded =
                true;

            updateVersion =
                info.version;

            const result =
                await dialog.showMessageBox(
                    {
                        type:
                            "info",

                        title:
                            "VeyroxClient Update Ready",

                        message:
                            `VeyroxClient ${info.version} is ready to install.`,

                        detail:
                            "Restart VeyroxClient now to install the update.",

                        buttons:
                            [
                                "Restart & Install",
                                "Later"
                            ],

                        defaultId:
                            0,

                        cancelId:
                            1
                    }
                );

            if (
                result.response ===
                0
            ) {
                autoUpdater.quitAndInstall(
                    false,
                    true
                );
            }
        }
    );

    autoUpdater.on(
        "error",
        error => {
            console.error(
                "[Veyrox] Auto updater error:",
                error
            );
        }
    );

    setTimeout(
        () => {
            autoUpdater
                .checkForUpdates()
                .catch(
                    error => {
                        console.error(
                            "[Veyrox] Update check failed:",
                            error
                        );
                    }
                );
        },
        5000
    );
}
function ensureDirectories() {
    fs.mkdirSync(
        veyroxDataPath,
        {
            recursive: true
        }
    );

    fs.mkdirSync(
        recordingsDir,
        {
            recursive: true
        }
    );

    fs.mkdirSync(
        clipsDir,
        {
            recursive: true
        }
    );
}

function getTimestamp() {
    const now = new Date();

    const pad = value =>
        String(value).padStart(2, "0");

    return (
        `${now.getFullYear()}-` +
        `${pad(now.getMonth() + 1)}-` +
        `${pad(now.getDate())}_` +
        `${pad(now.getHours())}-` +
        `${pad(now.getMinutes())}-` +
        `${pad(now.getSeconds())}`
    );
}

function getHostname(url) {
    try {
        return new URL(url)
            .hostname
            .toLowerCase();
    } catch {
        return "";
    }
}

function isBloxdURL(url) {
    try {
        const parsed = new URL(url);

        return (
            parsed.protocol === "https:" &&
            (
                parsed.hostname === "bloxd.io" ||
                parsed.hostname.endsWith(".bloxd.io")
            )
        );
    } catch {
        return false;
    }
}

function isHTTPURL(url) {
    try {
        const parsed = new URL(url);

        return (
            parsed.protocol === "https:" ||
            parsed.protocol === "http:"
        );
    } catch {
        return false;
    }
}

function isLauncherURL(url) {
    return (
        typeof url === "string" &&
        url.startsWith("file://")
    );
}

function isAllowedPermission(permission) {
    return allowedPermissions.includes(
        permission
    );
}

function verifyFile(filePath, name) {
    const exists = fs.existsSync(filePath);

    console.log(
        `[Veyrox] ${name}:`,
        exists ? "FOUND" : "MISSING",
        filePath
    );

    return exists;
}

function loadSources() {
    optimizerSource = null;
    recorderSource = null;

    console.log(
        "[Veyrox] App path:",
        APP_PATH
    );

    verifyFile(
        optimizerPath,
        "Optimizer"
    );

    verifyFile(
        recorderPath,
        "Recorder"
    );

    verifyFile(
        bloxdPreload,
        "Bloxd preload"
    );

    verifyFile(
        launcherPreload,
        "Launcher preload"
    );

    try {
        optimizerSource =
            fs.readFileSync(
                optimizerPath,
                "utf8"
            );

        console.log(
            "[Veyrox] Optimizer loaded:",
            optimizerSource.length,
            "bytes"
        );
    } catch (error) {
        console.error(
            "[Veyrox] Optimizer load failed:",
            error
        );
    }

    try {
        recorderSource =
            fs.readFileSync(
                recorderPath,
                "utf8"
            );

        console.log(
            "[Veyrox] Recorder loaded:",
            recorderSource.length,
            "bytes"
        );
    } catch (error) {
        console.error(
            "[Veyrox] Recorder load failed:",
            error
        );
    }
}

function setupChromium() {
    app.commandLine.appendSwitch(
        "enable-gpu-rasterization"
    );

    app.commandLine.appendSwitch(
        "enable-zero-copy"
    );

    app.commandLine.appendSwitch(
        "enable-oop-rasterization"
    );

    app.commandLine.appendSwitch(
        "enable-gpu-memory-buffer-video-frames"
    );

    app.commandLine.appendSwitch(
        "enable-features",
        "CanvasOopRasterization"
    );

    app.commandLine.appendSwitch(
        "disable-background-timer-throttling"
    );

    app.commandLine.appendSwitch(
        "disable-backgrounding-occluded-windows"
    );

    app.commandLine.appendSwitch(
        "disable-renderer-backgrounding"
    );

    app.commandLine.appendSwitch(
        "enable-highres-timer"
    );
}

function setupPermissions() {
    const ses =
        session.fromPartition(
            BLOXD_PARTITION
        );

    ses.setPermissionCheckHandler?.(
        (
            webContents,
            permission,
            requestingOrigin
        ) => {
            const currentURL =
                webContents?.getURL?.() ||
                requestingOrigin ||
                "";

            if (
                currentURL.startsWith(
                    "file://"
                )
            ) {
                return false;
            }

            if (
                !isBloxdURL(
                    currentURL
                )
            ) {
                return false;
            }

            return isAllowedPermission(
                permission
            );
        }
    );

    ses.setPermissionRequestHandler?.(
        (
            webContents,
            permission,
            callback
        ) => {
            const currentURL =
                webContents?.getURL?.() ||
                "";

            if (
                !isBloxdURL(
                    currentURL
                )
            ) {
                callback(false);
                return;
            }

            callback(
                isAllowedPermission(
                    permission
                )
            );
        }
    );
}

function setupAdBlocking() {
    const ses =
        session.fromPartition(
            BLOXD_PARTITION
        );

    ses.webRequest.onBeforeRequest(
        {
            urls: [
                "<all_urls>"
            ]
        },
        (
            details,
            callback
        ) => {
            try {
                const hostname =
                    getHostname(
                        details.url
                    );

                const blocked =
                    blockedHosts.some(
                        blockedHost =>
                            hostname === blockedHost ||
                            hostname.endsWith(
                                `.${blockedHost}`
                            )
                    );

                callback({
                    cancel: blocked
                });
            } catch {
                callback({
                    cancel: false
                });
            }
        }
    );
}

function setupDisplayCapture() {
    const ses =
        session.fromPartition(
            BLOXD_PARTITION
        );

    if (
        typeof ses.setDisplayMediaRequestHandler !==
        "function"
    ) {
        return;
    }

    ses.setDisplayMediaRequestHandler(
        (
            request,
            callback
        ) => {
            try {
                const origin =
                    request.securityOrigin ||
                    "";

                if (
                    isBloxdURL(origin) &&
                    request.frame
                ) {
                    callback({
                        video:
                            request.frame,

                        audio:
                            request.audioRequested
                                ? request.frame
                                : undefined
                    });

                    return;
                }

                callback({});
            } catch {
                callback({});
            }
        }
    );
}

function registerBloxdPreload() {
    if (
        bloxdPreloadRegistered
    ) {
        return;
    }

    const ses =
        session.fromPartition(
            BLOXD_PARTITION
        );

    if (
        typeof ses.registerPreloadScript ===
        "function"
    ) {
        try {
            ses.registerPreloadScript({
                type: "frame",
                id: "veyrox-bloxd-preload",
                filePath: bloxdPreload
            });

            bloxdPreloadRegistered = true;

            console.log(
                "[Veyrox] Early Bloxd preload registered."
            );

            return;
        } catch (error) {
            console.error(
                "[Veyrox] registerPreloadScript failed:",
                error
            );
        }
    }

    if (
        typeof ses.setPreloads ===
        "function"
    ) {
        try {
            ses.setPreloads([
                bloxdPreload
            ]);

            bloxdPreloadRegistered = true;

            console.log(
                "[Veyrox] Bloxd preload registered."
            );
        } catch (error) {
            console.error(
                "[Veyrox] setPreloads failed:",
                error
            );
        }
    }
}

async function injectBloxdFeatures() {
    if (
        !mainWindow ||
        mainWindow.isDestroyed()
    ) {
        return false;
    }

    const url =
        mainWindow.webContents.getURL();

    if (
        !isBloxdURL(url)
    ) {
        return false;
    }

    if (
        !optimizerSource
    ) {
        console.error(
            "[Veyrox] Optimizer source is unavailable."
        );

        return false;
    }

    const mode =
        allowedModes.includes(
            performanceMode
        )
            ? performanceMode
            : "balanced";

    const recorder =
        recorderSource || "";

    const script = `
        (() => {
            try {
                window.__VEYROX_MODE__ =
                    ${JSON.stringify(mode)};

                window.localStorage.setItem(
                    "veyrox-performance-mode",
                    ${JSON.stringify(mode)}
                );

                ${optimizerSource}

                ${recorder}

                window.dispatchEvent(
                    new CustomEvent(
                        "veyrox-ready",
                        {
                            detail: {
                                mode:
                                    ${JSON.stringify(mode)}
                            }
                        }
                    )
                );
            } catch (error) {
                console.error(
                    "[Veyrox] Feature initialization failed:",
                    error
                );
            }
        })();
    `;

    try {
        await mainWindow.webContents.executeJavaScript(
            script,
            true
        );

        console.log(
            `[Veyrox] Optimizer injected in ${mode} mode.`
        );

        return true;
    } catch (error) {
        console.error(
            "[Veyrox] Feature injection failed:",
            error
        );

        return false;
    }
}

function scheduleBloxdInjection(delay = 250) {
    setTimeout(() => {
        if (
            mainWindow &&
            !mainWindow.isDestroyed() &&
            isBloxdURL(
                mainWindow.webContents.getURL()
            )
        ) {
            injectBloxdFeatures();
        }
    }, delay);
}

function createBloxdWindowOptions() {
    return {
        width: 1440,
        height: 900,
        minWidth: 1050,
        minHeight: 650,
        show: false,
        title: APP_NAME,
        icon: iconPath,
        backgroundColor: "#08090d",
        autoHideMenuBar: true,

        webPreferences: {
            session:
                session.fromPartition(
                    BLOXD_PARTITION
                ),

            preload:
                bloxdPreload,

            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
            webSecurity: true,
            spellcheck: false,
            backgroundThrottling: false,
            nativeWindowOpen: true
        }
    };
}

function setupWindowOpenHandler(
    webContents
) {
    webContents.setWindowOpenHandler(
        ({ url }) => {
            if (
                !isHTTPURL(url)
            ) {
                return {
                    action: "deny"
                };
            }

            return {
                action: "allow",

                outlivesOpener: false,

                overrideBrowserWindowOptions:
                    {
                        width: 900,
                        height: 720,
                        minWidth: 420,
                        minHeight: 420,
                        show: false,
                        autoHideMenuBar: true,
                        title: "Veyrox",
                        icon: iconPath,
                        backgroundColor: "#08090d",

                        webPreferences: {
                            session:
                                session.fromPartition(
                                    BLOXD_PARTITION
                                ),

                            preload:
                                bloxdPreload,

                            contextIsolation: true,
                            nodeIntegration: false,
                            sandbox: false,
                            webSecurity: true,
                            spellcheck: false,
                            backgroundThrottling: false,
                            nativeWindowOpen: true
                        }
                    }
            };
        }
    );

    webContents.on(
        "did-create-window",
        childWindow => {
            popupWindows.add(
                childWindow
            );

            childWindow.setMenuBarVisibility(
                false
            );

            childWindow.once(
                "ready-to-show",
                () => {
                    if (
                        !childWindow.isDestroyed()
                    ) {
                        childWindow.show();
                    }
                }
            );

            childWindow.on(
                "closed",
                () => {
                    popupWindows.delete(
                        childWindow
                    );
                }
            );

            setupWindowOpenHandler(
                childWindow.webContents
            );
        }
    );
}

function setupNavigationHandling(
    webContents,
    isMainWindow
) {
    webContents.on(
        "will-navigate",
        (
            event,
            url
        ) => {
            if (
                isMainWindow
            ) {
                if (
                    isBloxdURL(url) ||
                    isLauncherURL(url)
                ) {
                    return;
                }

                if (
                    isHTTPURL(url)
                ) {
                    event.preventDefault();
                    return;
                }

                event.preventDefault();
                return;
            }

            if (
                isHTTPURL(url)
            ) {
                return;
            }

            event.preventDefault();
        }
    );
}

function createMainWindow() {
    ensureDirectories();

    const bloxdSession =
        session.fromPartition(
            BLOXD_PARTITION
        );

    mainWindow =
        new BrowserWindow({
            ...createBloxdWindowOptions(),

            webPreferences: {
                ...createBloxdWindowOptions()
                    .webPreferences,

                preload:
                    launcherPreload
            }
        });

    setupWindowOpenHandler(
        mainWindow.webContents
    );

    setupNavigationHandling(
        mainWindow.webContents,
        true
    );

    mainWindow.webContents.on(
        "did-start-navigation",
        (
            event,
            url
        ) => {
            if (
                isBloxdURL(url)
            ) {
                currentPage =
                    "bloxd";
            } else if (
                isLauncherURL(url)
            ) {
                currentPage =
                    "launcher";
            }
        }
    );

    mainWindow.webContents.on(
        "did-finish-load",
        () => {
            if (
                !mainWindow ||
                mainWindow.isDestroyed()
            ) {
                return;
            }

            const url =
                mainWindow.webContents.getURL();

            if (
                isBloxdURL(url)
            ) {
                currentPage =
                    "bloxd";

                scheduleBloxdInjection(
                    150
                );

                return;
            }

            if (
                isLauncherURL(url)
            ) {
                currentPage =
                    "launcher";
            }
        }
    );

    mainWindow.webContents.on(
        "did-navigate",
        (
            event,
            url
        ) => {
            if (
                isBloxdURL(url)
            ) {
                currentPage =
                    "bloxd";

                scheduleBloxdInjection(
                    150
                );
            }
        }
    );

    mainWindow.webContents.on(
        "did-navigate-in-page",
        (
            event,
            url
        ) => {
            if (
                isBloxdURL(url)
            ) {
                currentPage =
                    "bloxd";

                scheduleBloxdInjection(
                    150
                );
            }
        }
    );

    mainWindow.webContents.on(
        "render-process-gone",
        (
            event,
            details
        ) => {
            console.error(
                "[Veyrox] Renderer exited:",
                details.reason
            );
        }
    );

    mainWindow.webContents.on(
        "unresponsive",
        () => {
            console.warn(
                "[Veyrox] Renderer became unresponsive."
            );
        }
    );

    mainWindow.webContents.on(
        "responsive",
        () => {
            console.log(
                "[Veyrox] Renderer responsive again."
            );
        }
    );

    mainWindow.once(
        "ready-to-show",
        () => {
            if (
                mainWindow &&
                !mainWindow.isDestroyed()
            ) {
                mainWindow.show();
            }
        }
    );

    mainWindow.on(
        "closed",
        () => {
            mainWindow = null;
        }
    );

    mainWindow.loadFile(
        rendererPath
    );
}

async function stopBloxdFeatures() {
    if (
        !mainWindow ||
        mainWindow.isDestroyed()
    ) {
        return;
    }

    try {
        await mainWindow.webContents
            .executeJavaScript(
                `
                    (() => {
                        try {
                            if (
                                window.__VEYROX_RECORDER_API__ &&
                                typeof window.__VEYROX_RECORDER_API__.shutdown === "function"
                            ) {
                                return Promise.resolve(
                                    window.__VEYROX_RECORDER_API__.shutdown()
                                );
                            }
                        } catch {}

                        return true;
                    })();
                `,
                true
            );
    } catch {}
}

function closePopupWindows() {
    for (
        const popup of popupWindows
    ) {
        try {
            if (
                popup &&
                !popup.isDestroyed()
            ) {
                popup.close();
            }
        } catch {}
    }

    popupWindows.clear();
}

function getLauncherURL() {
    return pathToFileURL(
        rendererPath
    ).href;
}

async function navigateToLauncher() {
    if (
        !mainWindow ||
        mainWindow.isDestroyed()
    ) {
        return false;
    }

    ++navigationGeneration;

    currentPage =
        "launcher";

    closePopupWindows();

    await stopBloxdFeatures();

    try {
        await mainWindow.loadURL(
            getLauncherURL()
        );

        currentPage =
            "launcher";

        return true;
    } catch (error) {
        if (
            error?.code === "ERR_ABORTED" ||
            error?.errno === -3
        ) {
            return false;
        }

        console.error(
            "[Veyrox] Launcher navigation failed:",
            error
        );

        return false;
    }
}

async function launchBloxd(mode) {
    if (
        !mainWindow ||
        mainWindow.isDestroyed()
    ) {
        return false;
    }

    performanceMode =
        allowedModes.includes(mode)
            ? mode
            : "balanced";

    ++navigationGeneration;

    currentPage =
        "bloxd";

    try {
        await mainWindow.loadURL(
            BLOXD_URL
        );

        scheduleBloxdInjection(
            300
        );

        return true;
    } catch (error) {
        if (
            error?.code === "ERR_ABORTED" ||
            error?.errno === -3
        ) {
            return false;
        }

        console.error(
            "[Veyrox] Bloxd launch failed:",
            error
        );

        return false;
    }
}

function registerIPC() {
    ipcMain.handle(
        "launch-bloxd",
        async (
            event,
            mode
        ) => {
            return launchBloxd(
                mode
            );
        }
    );

    ipcMain.handle(
        "return-to-launcher",
        async () => {
            return navigateToLauncher();
        }
    );

    ipcMain.handle(
        "exit-bloxd",
        async () => {
            return navigateToLauncher();
        }
    );

    ipcMain.handle(
        "reload-bloxd",
        async () => {
            if (
                !mainWindow ||
                mainWindow.isDestroyed()
            ) {
                return false;
            }

            if (
                !isBloxdURL(
                    mainWindow.webContents.getURL()
                )
            ) {
                return launchBloxd(
                    performanceMode
                );
            }

            try {
                ++navigationGeneration;

                await mainWindow.webContents.reload();

                scheduleBloxdInjection(
                    400
                );

                return true;
            } catch {
                return false;
            }
        }
    );

    ipcMain.handle(
        "toggle-fullscreen",
        () => {
            if (
                !mainWindow ||
                mainWindow.isDestroyed()
            ) {
                return false;
            }

            const next =
                !mainWindow.isFullScreen();

            mainWindow.setFullScreen(
                next
            );

            return next;
        }
    );

    ipcMain.handle(
        "set-window-maximized",
        () => {
            if (
                !mainWindow ||
                mainWindow.isDestroyed()
            ) {
                return false;
            }

            if (
                mainWindow.isMaximized()
            ) {
                mainWindow.unmaximize();
                return false;
            }

            mainWindow.maximize();

            return true;
        }
    );

    ipcMain.handle(
        "get-window-state",
        () => {
            if (
                !mainWindow ||
                mainWindow.isDestroyed()
            ) {
                return null;
            }

            return {
                fullscreen:
                    mainWindow.isFullScreen(),

                maximized:
                    mainWindow.isMaximized(),

                url:
                    mainWindow.webContents.getURL(),

                page:
                    currentPage,

                performanceMode:
                    performanceMode,

                partition:
                    BLOXD_PARTITION,

                userData:
                    userDataPath,

                data:
                    veyroxDataPath,

                recordings:
                    recordingsDir,

                clips:
                    clipsDir
            };
        }
    );

    ipcMain.handle(
        "get-system-info",
        () => {
            return {
                version:
                    app.getVersion(),
                platform:
                    process.platform,

                arch:
                    process.arch,

                electron:
                    process.versions.electron,

                chrome:
                    process.versions.chrome,

                node:
                    process.versions.node,

                userData:
                    userDataPath,

                data:
                    veyroxDataPath,

                recordings:
                    recordingsDir,

                clips:
                    clipsDir,

                partition:
                    BLOXD_PARTITION,

                appPath:
                    APP_PATH,

                optimizerPath:
                    optimizerPath,

                optimizerLoaded:
                    Boolean(
                        optimizerSource
                    )
            };
        }
    );

    ipcMain.handle(
        "save-recording",
        async (
            event,
            data,
            type,
            extension
        ) => {
            try {
                ensureDirectories();

                if (!data) {
                    throw new Error(
                        "No recording data received."
                    );
                }

                let bytes;

                if (
                    data instanceof ArrayBuffer
                ) {
                    bytes =
                        new Uint8Array(
                            data
                        );
                } else if (
                    data instanceof Uint8Array
                ) {
                    bytes = data;
                } else if (
                    Buffer.isBuffer(data)
                ) {
                    bytes =
                        new Uint8Array(
                            data
                        );
                } else {
                    bytes =
                        new Uint8Array(
                            data
                        );
                }

                if (
                    bytes.byteLength === 0
                ) {
                    throw new Error(
                        "Recording data is empty."
                    );
                }

                const isClip =
                    type === "clip";

                const folder =
                    isClip
                        ? clipsDir
                        : recordingsDir;

                const prefix =
                    isClip
                        ? "clip"
                        : "recording";

                const safeExtension =
                    extension === "webm"
                        ? "webm"
                        : "webm";

                const filePath =
                    path.join(
                        folder,
                        `${prefix}_${getTimestamp()}.${safeExtension}`
                    );

                await fs.promises.writeFile(
                    filePath,
                    Buffer.from(bytes)
                );

                return {
                    success: true,
                    path: filePath,
                    bytes:
                        bytes.byteLength
                };
            } catch (error) {
                console.error(
                    "[Veyrox] Recording save failed:",
                    error
                );

                return {
                    success: false,
                    error:
                        error?.message ||
                        "Failed to save recording."
                };
            }
        }
    );

    ipcMain.handle(
        "open-recordings-folder",
        async () => {
            ensureDirectories();

            await shell.openPath(
                recordingsDir
            );

            return recordingsDir;
        }
    );

    ipcMain.handle(
        "open-clips-folder",
        async () => {
            ensureDirectories();

            await shell.openPath(
                clipsDir
            );

            return clipsDir;
        }
    );

    ipcMain.handle(
        "open-data-folder",
        async () => {
            ensureDirectories();

            await shell.openPath(
                veyroxDataPath
            );

            return veyroxDataPath;
        }
    );

    ipcMain.handle(
        "open-external",
        async (
            event,
            url
        ) => {
            if (
                !isHTTPURL(url)
            ) {
                return false;
            }

            await shell.openExternal(
                url
            );

            return true;
        }
    );
}

app.whenReady().then(
    () => {
        ensureDirectories();

        setupChromium();

        registerBloxdPreload();

        setupPermissions();

        setupAdBlocking();

        setupDisplayCapture();

        loadSources();

        registerIPC();

        setupAutoUpdater();

        app.on(
            "web-contents-created",
            (
                event,
                contents
            ) => {
                setupWindowOpenHandler(
                    contents
                );

                if (
                    contents !==
                    mainWindow?.webContents
                ) {
                    setupNavigationHandling(
                        contents,
                        false
                    );
                }
            }
        );

        createMainWindow();

        app.on(
            "activate",
            () => {
                if (
                    BrowserWindow
                        .getAllWindows()
                        .length === 0
                ) {
                    createMainWindow();
                }
            }
        );
    }
);

app.on(
    "before-quit",
    () => {
        closePopupWindows();

        try {
            if (
                mainWindow &&
                !mainWindow.isDestroyed()
            ) {
                mainWindow.webContents
                    .executeJavaScript(
                        `
                            (() => {
                                try {
                                    if (
                                        window.__VEYROX_RECORDER_API__ &&
                                        typeof window.__VEYROX_RECORDER_API__.shutdown === "function"
                                    ) {
                                        window.__VEYROX_RECORDER_API__.shutdown();
                                    }
                                } catch {}
                            })();
                        `
                    )
                    .catch(() => {});
            }
        } catch {}
    }
);

app.on(
    "window-all-closed",
    () => {
        if (
            process.platform !== "darwin"
        ) {
            app.quit();
        }
    }
);