(() => {
    if (window.__VEYROX_RECORDER__) return;
    window.__VEYROX_RECORDER__ = true;

    const DEFAULTS = {
        modalKey: "F1",
        modalAlt: true,
        recordKey: "F8",
        clipKey: "F7",
        clipLength: 30,
        bitrate: 16000000,
        showHint: true,
        showFPS: true,
        showCPS: true,
        autoClip: false,
        captureAudio: true,
        compact: false,
        toast: true
    };

    const SETTINGS_KEY = "veyrox-client-settings";
    let settings = {};
    try {
        settings = { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}) };
    } catch {
        settings = { ...DEFAULTS };
    }

    const saveSettings = () => {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    };

    let panel = null;
    let hint = null;
    let fpsEl = null;
    let cpsEl = null;
    let toastEl = null;
    let statusEl = null;
    let recording = false;
    let starting = false;
    let recorder = null;
    let recordStream = null;
    let recordChunks = [];
    let clipRecorder = null;
    let clipStream = null;
    let clipChunks = [];
    let clipStartedAt = 0;
    let clipBusy = false;
    let keyListening = null;
    let clicks = 0;
    let cps = 0;
    let fps = 0;
    let frames = 0;
    let lastFrame = performance.now();
    let lastCpsUpdate = performance.now();

    const style = document.createElement("style");
    style.textContent = `
        #veyrox-ui{position:fixed;inset:0;pointer-events:none;z-index:2147483640;font-family:Arial,Helvetica,sans-serif;color:#f5f7fb}
        #veyrox-panel{position:absolute;right:18px;top:18px;width:360px;max-height:calc(100vh - 36px);overflow:auto;background:rgba(8,10,15,.97);border:1px solid rgba(255,255,255,.11);border-radius:16px;box-shadow:0 25px 90px rgba(0,0,0,.5);transform:translateX(calc(100% + 30px));transition:transform .18s ease;pointer-events:auto;backdrop-filter:blur(18px)}
        #veyrox-panel.open{transform:translateX(0)}
        #veyrox-panel.compact{width:310px}
        .vx-head{display:flex;align-items:center;justify-content:space-between;padding:18px 18px 15px;border-bottom:1px solid rgba(255,255,255,.08);position:sticky;top:0;background:rgba(8,10,15,.96);z-index:2}
        .vx-brand{font-size:14px;font-weight:950;letter-spacing:3px}.vx-sub{font-size:8px;color:#687286;letter-spacing:2px;margin-top:5px;font-weight:900}.vx-x{border:0;background:transparent;color:#788296;font-size:22px;cursor:pointer}
        .vx-body{padding:15px}.vx-status{padding:13px;border:1px solid rgba(255,255,255,.08);background:#0e1219;border-radius:11px;margin-bottom:10px}.vx-status-label{font-size:8px;color:#687286;letter-spacing:2px;font-weight:900}.vx-status-value{font-size:12px;font-weight:900;margin-top:6px}.vx-row{display:flex;gap:8px}.vx-btn{flex:1;padding:12px;border:1px solid rgba(255,255,255,.09);border-radius:9px;background:#121720;color:#f7f9fd;font-size:9px;font-weight:900;letter-spacing:1px;cursor:pointer}.vx-btn:hover{background:#1a202c}.vx-btn.active{background:#36161c;border-color:#a94350}.vx-section{margin:18px 0 8px;color:#647087;font-size:8px;font-weight:900;letter-spacing:2px}.vx-setting{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.045)}.vx-setting:last-child{border-bottom:0}.vx-setting span{font-size:10px;font-weight:700}.vx-setting small{display:block;color:#626d80;font-size:8px;font-weight:500;margin-top:3px}.vx-check{width:38px;height:20px;appearance:none;border-radius:20px;background:#262c38;position:relative;cursor:pointer;flex:none}.vx-check:after{content:"";position:absolute;width:16px;height:16px;left:2px;top:2px;border-radius:50%;background:#aab2c0;transition:.15s}.vx-check:checked{background:#2d70ff}.vx-check:checked:after{left:20px;background:#fff}.vx-select,.vx-input{width:115px;background:#0d1118;color:#eef2f8;border:1px solid rgba(255,255,255,.1);border-radius:7px;padding:8px;font-size:9px;outline:none}.vx-bind{display:flex;align-items:center;justify-content:space-between;padding:9px 10px;border:1px solid rgba(255,255,255,.07);border-radius:8px;background:#0d1118;margin-bottom:7px}.vx-bind button{min-width:65px;border:1px solid rgba(255,255,255,.1);border-radius:6px;background:#151a24;color:#fff;padding:7px;font-size:8px;font-weight:900;cursor:pointer}.vx-bind button.listen{border-color:#4a82ff}.vx-folder{width:100%;margin-top:7px}.vx-danger{color:#ff7c89;border-color:rgba(255,90,105,.2)}
        #veyrox-hint{position:absolute;right:18px;bottom:18px;background:rgba(7,9,13,.82);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:8px 11px;color:#8b95a8;font-size:9px;font-weight:800;letter-spacing:.4px;opacity:0;transition:opacity .2s;pointer-events:none}.vx-visible{opacity:1!important}
        #veyrox-metrics{position:absolute;left:16px;top:16px;display:flex;gap:7px;pointer-events:none}.vx-metric{background:rgba(5,7,11,.7);border:1px solid rgba(255,255,255,.07);border-radius:6px;padding:5px 7px;font-size:9px;font-weight:900;color:#dbe2ef}.vx-metric b{color:#5d91ff}
        #veyrox-toast{position:absolute;right:18px;bottom:58px;background:#111620;border:1px solid rgba(255,255,255,.1);border-radius:8px;padding:9px 12px;font-size:9px;font-weight:900;opacity:0;transform:translateY(8px);transition:.16s}.vx-toast-show{opacity:1!important;transform:translateY(0)!important}
    `;
    document.documentElement.appendChild(style);

    function createUI() {
        if (document.getElementById("veyrox-ui")) return;
        const root = document.createElement("div");
        root.id = "veyrox-ui";
        root.innerHTML = `
            <div id="veyrox-metrics"><div class="vx-metric" id="vx-fps">FPS <b>0</b></div><div class="vx-metric" id="vx-cps">CPS <b>0</b></div></div>
            <div id="veyrox-hint">Press Alt + F1 to open modal</div>
            <div id="veyrox-toast"></div>
            <section id="veyrox-panel">
                <header class="vx-head"><div><div class="vx-brand">VEYROX</div><div class="vx-sub">CLIENT CONTROL CENTER</div></div><button class="vx-x" id="vx-close">×</button></header>
                <div class="vx-body">
                    <div class="vx-status"><div class="vx-status-label">STATUS</div><div class="vx-status-value" id="vx-status">Ready</div></div>
                    <div class="vx-row"><button class="vx-btn" id="vx-record">● RECORD</button><button class="vx-btn" id="vx-clip">◉ CLIP</button></div>
                    <div class="vx-section">CAPTURE</div>
                    <div class="vx-setting"><div><span>Clip length</span><small>Rolling capture duration</small></div><select class="vx-select" id="vx-clip-length"><option value="15">15 seconds</option><option value="30">30 seconds</option><option value="45">45 seconds</option><option value="60">60 seconds</option></select></div>
                    <div class="vx-setting"><div><span>Capture game audio</span><small>Include Bloxd audio when supported</small></div><input class="vx-check" id="vx-audio" type="checkbox"></div>
                    <div class="vx-setting"><div><span>Recording bitrate</span><small>Higher uses more disk space</small></div><select class="vx-select" id="vx-bitrate"><option value="8000000">8 Mbps</option><option value="12000000">12 Mbps</option><option value="16000000">16 Mbps</option><option value="24000000">24 Mbps</option></select></div>
                    <div class="vx-setting"><div><span>Auto-start clip buffer</span><small>Starts after a user activates capture</small></div><input class="vx-check" id="vx-auto-clip" type="checkbox"></div>
                    <div class="vx-section">OVERLAYS</div>
                    <div class="vx-setting"><div><span>FPS counter</span><small>Lightweight frame counter</small></div><input class="vx-check" id="vx-fps-toggle" type="checkbox"></div>
                    <div class="vx-setting"><div><span>CPS counter</span><small>Mouse clicks per second</small></div><input class="vx-check" id="vx-cps-toggle" type="checkbox"></div>
                    <div class="vx-setting"><div><span>Modal open/close text</span><small>Bottom-right keyboard hint</small></div><input class="vx-check" id="vx-hint-toggle" type="checkbox"></div>
                    <div class="vx-setting"><div><span>Toast notifications</span><small>Small capture status messages</small></div><input class="vx-check" id="vx-toast-toggle" type="checkbox"></div>
                    <div class="vx-setting"><div><span>Compact modal</span><small>Reduce control center width</small></div><input class="vx-check" id="vx-compact" type="checkbox"></div>
                    <div class="vx-section">KEYBINDS</div>
                    <div class="vx-bind"><span>Open modal</span><button id="vx-modal-key"></button></div>
                    <div class="vx-bind"><span>Start / stop recording</span><button id="vx-record-key"></button></div>
                    <div class="vx-bind"><span>Save clip</span><button id="vx-clip-key"></button></div>
                    <div class="vx-section">CLIENT</div>
                    <div class="vx-row"><button class="vx-btn" id="vx-fullscreen">FULLSCREEN</button><button class="vx-btn" id="vx-reload">RELOAD BLOXD</button></div>
                    <button class="vx-btn vx-folder" id="vx-recordings">OPEN RECORDINGS</button>
                    <button class="vx-btn vx-folder" id="vx-clips">OPEN CLIPS</button>
                    <button class="vx-btn vx-folder" id="vx-data">OPEN CLIENT DATA</button>
                    <button class="vx-btn vx-folder vx-danger" id="vx-exit">EXIT BLOXD</button>
                </div>
            </section>
        `;
        document.body.appendChild(root);
        panel = document.getElementById("veyrox-panel");
        hint = document.getElementById("veyrox-hint");
        fpsEl = document.getElementById("vx-fps");
        cpsEl = document.getElementById("vx-cps");
        toastEl = document.getElementById("veyrox-toast");
        statusEl = document.getElementById("vx-status");

        document.getElementById("vx-close").onclick = closePanel;
        document.getElementById("vx-record").onclick = () => toggleRecording();
        document.getElementById("vx-clip").onclick = () => saveClip(true);
        document.getElementById("vx-fullscreen").onclick = () => window.VeyroxRecorder.toggleFullscreen();
        document.getElementById("vx-reload").onclick = () => window.VeyroxRecorder.reloadBloxd();
        document.getElementById("vx-recordings").onclick = () => window.VeyroxRecorder.openRecordingsFolder();
        document.getElementById("vx-clips").onclick = () => window.VeyroxRecorder.openClipsFolder();
        document.getElementById("vx-data").onclick = () => window.VeyroxRecorder.openDataFolder();
        document.getElementById("vx-exit").onclick = () => exitBloxd();

        bindToggle("vx-audio", "captureAudio");
        bindToggle("vx-auto-clip", "autoClip");
        bindToggle("vx-fps-toggle", "showFPS");
        bindToggle("vx-cps-toggle", "showCPS");
        bindToggle("vx-hint-toggle", "showHint");
        bindToggle("vx-toast-toggle", "toast");
        bindToggle("vx-compact", "compact");

        const length = document.getElementById("vx-clip-length");
        length.value = String(settings.clipLength);
        length.onchange = () => { settings.clipLength = Number(length.value); saveSettings(); trimClipBuffer(); };

        const bitrate = document.getElementById("vx-bitrate");
        bitrate.value = String(settings.bitrate);
        bitrate.onchange = () => { settings.bitrate = Number(bitrate.value); saveSettings(); };

        bindKeyButton("vx-modal-key", "modal");
        bindKeyButton("vx-record-key", "record");
        bindKeyButton("vx-clip-key", "clip");
        syncUI();
    }

    function bindToggle(id, key) {
        const el = document.getElementById(id);
        el.checked = Boolean(settings[key]);
        el.onchange = () => { settings[key] = el.checked; saveSettings(); syncUI(); };
    }

    function bindKeyButton(id, type) {
        const el = document.getElementById(id);
        el.onclick = () => { keyListening = type; el.textContent = "PRESS KEY"; };
    }

    function syncUI() {
        if (!panel) return;
        panel.classList.toggle("compact", settings.compact);
        document.getElementById("vx-fps-toggle").checked = settings.showFPS;
        document.getElementById("vx-cps-toggle").checked = settings.showCPS;
        document.getElementById("vx-hint-toggle").checked = settings.showHint;
        document.getElementById("vx-toast-toggle").checked = settings.toast;
        document.getElementById("vx-auto-clip").checked = settings.autoClip;
        document.getElementById("vx-audio").checked = settings.captureAudio;
        document.getElementById("vx-compact").checked = settings.compact;
        document.getElementById("vx-modal-key").textContent = `${settings.modalAlt ? "Alt + " : ""}${settings.modalKey}`;
        document.getElementById("vx-record-key").textContent = settings.recordKey;
        document.getElementById("vx-clip-key").textContent = settings.clipKey;
        document.getElementById("veyrox-hint").classList.toggle("vx-visible", settings.showHint && !panel.classList.contains("open"));
        document.getElementById("veyrox-metrics").style.display = settings.showFPS || settings.showCPS ? "flex" : "none";
        fpsEl.style.display = settings.showFPS ? "block" : "none";
        cpsEl.style.display = settings.showCPS ? "block" : "none";
    }

    function openPanel() {
        panel.classList.add("open");
        hint.classList.remove("vx-visible");
    }

    function closePanel() {
        panel.classList.remove("open");
        syncUI();
    }

    function togglePanel() {
        panel.classList.toggle("open");
        syncUI();
    }

    function setStatus(text) {
        if (statusEl) statusEl.textContent = text;
        if (settings.toast) showToast(text);
    }

    let toastTimer = null;
    function showToast(text) {
        toastEl.textContent = text;
        toastEl.classList.add("vx-toast-show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove("vx-toast-show"), 1800);
    }

    function normalizeKey(event) {
        if (event.key === " ") return "Space";
        if (event.key === "Esc") return "Escape";
        return event.key;
    }

    function keyMatch(event, configured) {
        return normalizeKey(event).toLowerCase() === String(configured).toLowerCase();
    }

    function setKey(type, key) {
        if (type === "modal") settings.modalKey = key;
        if (type === "record") settings.recordKey = key;
        if (type === "clip") settings.clipKey = key;
        saveSettings();
        syncUI();
    }

    document.addEventListener("keydown", event => {
        if (keyListening) {
            event.preventDefault();
            event.stopPropagation();
            setKey(keyListening, normalizeKey(event));
            keyListening = null;
            return;
        }

        if (event.repeat) return;

        const modalMatch = keyMatch(event, settings.modalKey) && (!settings.modalAlt || event.altKey);
        const recordMatch = keyMatch(event, settings.recordKey) && !event.altKey && !event.ctrlKey && !event.metaKey;
        const clipMatch = keyMatch(event, settings.clipKey) && !event.altKey && !event.ctrlKey && !event.metaKey;

        if (modalMatch) {
            event.preventDefault();
            event.stopPropagation();
            togglePanel();
            return;
        }

        if (recordMatch) {
            event.preventDefault();
            event.stopPropagation();
            toggleRecording();
            return;
        }

        if (clipMatch) {
            event.preventDefault();
            event.stopPropagation();
            saveClip(false);
        }
    }, true);

    document.addEventListener("mousedown", () => clicks++, true);

    function animationFrame(now) {
        frames++;
        if (now - lastFrame >= 1000) {
            fps = Math.round(frames * 1000 / (now - lastFrame));
            frames = 0;
            lastFrame = now;
            if (fpsEl) fpsEl.innerHTML = `FPS <b>${fps}</b>`;
        }
        if (now - lastCpsUpdate >= 1000) {
            cps = clicks;
            clicks = 0;
            lastCpsUpdate = now;
            if (cpsEl) cpsEl.innerHTML = `CPS <b>${cps}</b>`;
        }
        requestAnimationFrame(animationFrame);
    }

    function recorderOptions() {
        const candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
        for (const mimeType of candidates) {
            if (MediaRecorder.isTypeSupported(mimeType)) {
                return { mimeType, videoBitsPerSecond: settings.bitrate, audioBitsPerSecond: 192000 };
            }
        }
        return { videoBitsPerSecond: settings.bitrate, audioBitsPerSecond: 192000 };
    }

    async function requestCapture() {
        if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("Screen capture is unavailable");
        return navigator.mediaDevices.getDisplayMedia({
            video: { frameRate: { ideal: 60, max: 60 } },
            audio: Boolean(settings.captureAudio),
            selfBrowserSurface: "include",
            systemAudio: settings.captureAudio ? "include" : "exclude",
            surfaceSwitching: "exclude"
        });
    }

    async function startRecording() {
        if (recording || starting) return;
        starting = true;
        try {
            recordStream = await requestCapture();
            recordChunks = [];
            recorder = new MediaRecorder(recordStream, recorderOptions());
            recorder.ondataavailable = e => { if (e.data?.size) recordChunks.push(e.data); };
            recorder.onerror = e => console.error("[Veyrox] Recording error", e);
            recorder.onstop = async () => {
                const mime = recorder?.mimeType || "video/webm";
                const blob = new Blob(recordChunks, { type: mime });
                recording = false;
                document.getElementById("vx-record").textContent = "● RECORD";
                await saveBlob(blob, "recording");
                stopStream(recordStream);
                recordStream = null;
                recorder = null;
                recordChunks = [];
                setStatus("Recording saved");
            };
            recorder.start(1000);
            recording = true;
            document.getElementById("vx-record").textContent = "■ STOP";
            setStatus("Recording...");
            recordStream.getVideoTracks().forEach(track => track.addEventListener("ended", stopRecording, { once: true }));
        } catch (error) {
            console.error("[Veyrox] Recording start failed", error);
            stopStream(recordStream);
            recordStream = null;
            recorder = null;
            recording = false;
            setStatus(error?.name === "NotAllowedError" ? "Capture cancelled" : "Capture failed");
        } finally {
            starting = false;
        }
    }

    function stopRecording() {
        if (recorder && recorder.state !== "inactive") {
            setStatus("Saving recording...");
            recorder.stop();
        }
    }

    async function toggleRecording() {
        if (recording) {
            stopRecording();
            return;
        }
        await startRecording();
    }

    async function ensureClipBuffer(userGesture) {
        if (clipRecorder || clipBusy) return true;
        if (!userGesture) {
            setStatus("Press CLIP once to start the clip buffer");
            return false;
        }
        clipBusy = true;
        try {
            clipStream = await requestCapture();
            clipChunks = [];
            clipStartedAt = Date.now();
            clipRecorder = new MediaRecorder(clipStream, recorderOptions());
            clipRecorder.ondataavailable = e => {
                if (e.data?.size) {
                    clipChunks.push({ blob: e.data, time: Date.now() });
                    trimClipBuffer();
                }
            };
            clipRecorder.onerror = e => console.error("[Veyrox] Clip error", e);
            clipRecorder.onstop = () => {
                stopStream(clipStream);
                clipStream = null;
                clipRecorder = null;
                clipChunks = [];
            };
            clipRecorder.start(1000);
            clipStream.getVideoTracks().forEach(track => track.addEventListener("ended", () => stopClipBuffer(), { once: true }));
            setStatus("Clip buffer active");
            return true;
        } catch (error) {
            console.error("[Veyrox] Clip buffer failed", error);
            stopStream(clipStream);
            clipStream = null;
            clipRecorder = null;
            setStatus(error?.name === "NotAllowedError" ? "Capture cancelled" : "Clip buffer failed");
            return false;
        } finally {
            clipBusy = false;
        }
    }

    function trimClipBuffer() {
        const cutoff = Date.now() - Number(settings.clipLength) * 1000;
        clipChunks = clipChunks.filter(item => item.time >= cutoff);
    }

    async function saveClip(userGesture) {
        if (!(await ensureClipBuffer(userGesture))) return;
        trimClipBuffer();
        if (!clipChunks.length) {
            setStatus("Build the clip buffer for a few seconds first");
            return;
        }
        const mime = clipRecorder?.mimeType || "video/webm";
        const blob = new Blob(clipChunks.map(item => item.blob), { type: mime });
        setStatus(`Saving ${settings.clipLength}s clip...`);
        const ok = await saveBlob(blob, "clip");
        setStatus(ok ? "Clip saved" : "Clip save failed");
    }

    function stopClipBuffer() {
        if (clipRecorder && clipRecorder.state !== "inactive") clipRecorder.stop();
        else stopStream(clipStream);
    }

    async function saveBlob(blob, type) {
        if (!blob || !blob.size) {
            setStatus("Empty capture");
            return false;
        }
        if (!window.VeyroxRecorder?.saveRecording) {
            setStatus("Recorder bridge unavailable");
            return false;
        }
        try {
            const result = await window.VeyroxRecorder.saveRecording(await blob.arrayBuffer(), type, "webm");
            if (!result?.success) throw new Error(result?.error || "Save failed");
            return true;
        } catch (error) {
            console.error("[Veyrox] Save failed", error);
            return false;
        }
    }

    function stopStream(stream) {
        if (!stream) return;
        stream.getTracks().forEach(track => track.stop());
    }

    async function exitBloxd() {
        setStatus("Returning to launcher...");
        if (recording) stopRecording();
        stopClipBuffer();
        try {
            await window.VeyroxRecorder.exitBloxd();
        } catch (error) {
            console.error("[Veyrox] Exit failed", error);
        }
    }

    function shutdown() {
        if (recorder && recorder.state !== "inactive") recorder.stop();
        if (clipRecorder && clipRecorder.state !== "inactive") clipRecorder.stop();
        stopStream(recordStream);
        stopStream(clipStream);
        recordStream = null;
        clipStream = null;
        recorder = null;
        clipRecorder = null;
        window.__VEYROX_RECORDER__ = false;
        return true;
    }

    window.__VEYROX_RECORDER_API__ = { shutdown, openPanel, closePanel, togglePanel, startRecording, stopRecording, saveClip };

    createUI();
    syncUI();
    requestAnimationFrame(animationFrame);

    if (settings.autoClip) {
        setTimeout(() => setStatus("Press F7 to activate the clip buffer"), 800);
    }
})();
