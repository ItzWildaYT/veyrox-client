(() => {
    if (window.__VEYROX_OPTIMIZER__) {
        return;
    }

    window.__VEYROX_OPTIMIZER__ = true;

    const MODES = {
        maxfps: {
            name: "MAX FPS",
            targetFPS: 90,
            cleanup: 750,
            globalCSS: true,
            ads: true
        },

        competitive: {
            name: "COMPETITIVE",
            targetFPS: 75,
            cleanup: 1500,
            globalCSS: true,
            ads: true
        },

        balanced: {
            name: "BALANCED",
            targetFPS: 60,
            cleanup: 3000,
            globalCSS: false,
            ads: true
        },

        quality: {
            name: "QUALITY",
            targetFPS: 60,
            cleanup: 6000,
            globalCSS: false,
            ads: true
        }
    };

    const mode =
        window.__VEYROX_MODE__ ||
        localStorage.getItem(
            "veyrox-performance-mode"
        ) ||
        "balanced";

    const config =
        MODES[mode] ||
        MODES.balanced;

    let fps = 0;
    let cps = 0;
    let ping = null;

    let frames = 0;

    let lastFPS =
        performance.now();

    let lastCleanup =
        performance.now();

    let lastOverlay =
        performance.now();

    let aggressive =
        config.globalCSS;

    let overlay = null;
    let style = null;

    let optimizationObserver = null;
    let adObserver = null;

    const clicks = [];

    const sockets =
        new Set();

    const pending =
        new Map();

    const hiddenSelectors = [
        ".BloxdAdContainer",
        ".AdBannerContainer",
        ".HomePageAdContainer",
        "[class*='advertisement']",
        "[class*='adsbygoogle']",
        "[id*='advertisement']",
        "[id*='ad-container']"
    ];

    const VeyroxSelectors = [
        "#veyrox-ui",
        "#veyrox-performance-overlay",
        "#veyrox-recorder-toggle",
        "#veyrox-recorder-panel",
        "#veyrox-recorder-style",
        "#veyrox-performance-style"
    ];

    function isVeyroxElement(
        element
    ) {
        if (
            !element ||
            element.nodeType !== 1
        ) {
            return false;
        }

        if (
            element.id &&
            element.id.startsWith(
                "veyrox-"
            )
        ) {
            return true;
        }

        return Boolean(
            element.closest?.(
                "#veyrox-ui"
            )
        );
    }

    function installStyle() {
        if (style) {
            style.remove();
        }

        style =
            document.createElement(
                "style"
            );

        style.id =
            "veyrox-performance-style";

        style.textContent = `
            .BloxdAdContainer,
            .AdBannerContainer,
            .HomePageAdContainer,
            [class*="advertisement"],
            [class*="adsbygoogle"],
            [id*="advertisement"],
            [id*="ad-container"] {
                display: none !important;
                visibility: hidden !important;
                opacity: 0 !important;
                pointer-events: none !important;
                width: 0 !important;
                height: 0 !important;
                min-width: 0 !important;
                min-height: 0 !important;
                max-width: 0 !important;
                max-height: 0 !important;
            }

            html.veyrox-global-optimization
            body > *:not(#veyrox-ui)
            *,
            html.veyrox-global-optimization
            body > *:not(#veyrox-ui)
            *::before,
            html.veyrox-global-optimization
            body > *:not(#veyrox-ui)
            *::after {
                animation: none !important;
                animation-name: none !important;
                animation-duration: 0s !important;
                animation-delay: 0s !important;
                animation-iteration-count: 1 !important;
                animation-play-state: paused !important;

                transition: none !important;
                transition-property: none !important;
                transition-duration: 0s !important;
                transition-delay: 0s !important;
                transition-timing-function: linear !important;

                scroll-behavior: auto !important;

                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;

                box-shadow: none !important;
                text-shadow: none !important;
            }

            html.veyrox-global-optimization
            body > *:not(#veyrox-ui) {
                scroll-behavior: auto !important;
            }

            #veyrox-performance-overlay {
                position: fixed !important;
                top: 10px !important;
                right: 12px !important;
                z-index: 2147483647 !important;

                pointer-events: none !important;
                user-select: none !important;

                font-family:
                    Arial,
                    Helvetica,
                    sans-serif !important;

                font-size: 13px !important;
                font-weight: 700 !important;
                line-height: 19px !important;

                padding: 8px 11px !important;

                border-radius: 8px !important;

                background:
                    rgba(
                        8,
                        8,
                        12,
                        .86
                    ) !important;

                color:
                    #eeeeee !important;

                border:
                    1px solid
                    rgba(
                        255,
                        255,
                        255,
                        .12
                    ) !important;
            }
        `;

        (
            document.head ||
            document.documentElement
        ).appendChild(
            style
        );
    }

    function setGlobalCSS(
        enabled
    ) {
        aggressive =
            Boolean(
                enabled
            );

        document.documentElement
            .classList.toggle(
                "veyrox-global-optimization",
                aggressive
            );
    }

    function forceOptimizeElement(
        element
    ) {
        if (
            !aggressive ||
            !element ||
            element.nodeType !== 1 ||
            isVeyroxElement(element)
        ) {
            return;
        }

        element.style.setProperty(
            "animation",
            "none",
            "important"
        );

        element.style.setProperty(
            "animation-name",
            "none",
            "important"
        );

        element.style.setProperty(
            "animation-duration",
            "0s",
            "important"
        );

        element.style.setProperty(
            "animation-delay",
            "0s",
            "important"
        );

        element.style.setProperty(
            "animation-iteration-count",
            "1",
            "important"
        );

        element.style.setProperty(
            "animation-play-state",
            "paused",
            "important"
        );

        element.style.setProperty(
            "transition",
            "none",
            "important"
        );

        element.style.setProperty(
            "transition-property",
            "none",
            "important"
        );

        element.style.setProperty(
            "transition-duration",
            "0s",
            "important"
        );

        element.style.setProperty(
            "transition-delay",
            "0s",
            "important"
        );

        element.style.setProperty(
            "box-shadow",
            "none",
            "important"
        );

        element.style.setProperty(
            "text-shadow",
            "none",
            "important"
        );

        element.style.setProperty(
            "backdrop-filter",
            "none",
            "important"
        );

        element.style.setProperty(
            "-webkit-backdrop-filter",
            "none",
            "important"
        );
    }

    function forceOptimizeTree(
        root
    ) {
        if (
            !root ||
            root.nodeType !== 1
        ) {
            return;
        }

        if (
            !isVeyroxElement(root)
        ) {
            forceOptimizeElement(
                root
            );
        }

        const elements =
            root.querySelectorAll?.(
                "*"
            );

        if (!elements) {
            return;
        }

        for (
            const element
            of elements
        ) {
            forceOptimizeElement(
                element
            );
        }
    }

    function optimizeExistingPage() {
        if (!aggressive) {
            return;
        }

        if (document.body) {
            forceOptimizeTree(
                document.body
            );
        }
    }

    function setupOptimizationObserver() {
        if (optimizationObserver) {
            optimizationObserver.disconnect();
        }

        if (
            !aggressive ||
            !document.documentElement
        ) {
            return;
        }

        optimizationObserver =
            new MutationObserver(
                mutations => {
                    if (!aggressive) {
                        return;
                    }

                    for (
                        const mutation
                        of mutations
                    ) {
                        if (
                            mutation.type !==
                            "childList"
                        ) {
                            continue;
                        }

                        for (
                            const node
                            of mutation.addedNodes
                        ) {
                            if (
                                node.nodeType !==
                                1
                            ) {
                                continue;
                            }

                            forceOptimizeTree(
                                node
                            );
                        }
                    }
                }
            );

        optimizationObserver.observe(
            document.documentElement,
            {
                childList: true,
                subtree: true
            }
        );

        optimizeExistingPage();
    }

    function cleanupAds() {
        if (!config.ads) {
            return;
        }

        for (
            const selector
            of hiddenSelectors
        ) {
            document
                .querySelectorAll(
                    selector
                )
                .forEach(
                    element => {
                        element.style.setProperty(
                            "display",
                            "none",
                            "important"
                        );

                        element.style.setProperty(
                            "visibility",
                            "hidden",
                            "important"
                        );

                        element.style.setProperty(
                            "opacity",
                            "0",
                            "important"
                        );

                        element.style.setProperty(
                            "pointer-events",
                            "none",
                            "important"
                        );

                        element.style.setProperty(
                            "width",
                            "0",
                            "important"
                        );

                        element.style.setProperty(
                            "height",
                            "0",
                            "important"
                        );
                    }
                );
        }
    }

    function setupAdObserver() {
        if (adObserver) {
            adObserver.disconnect();
        }

        if (
            !document.documentElement
        ) {
            return;
        }

        adObserver =
            new MutationObserver(
                mutations => {
                    for (
                        const mutation
                        of mutations
                    ) {
                        if (
                            mutation.type !==
                            "childList"
                        ) {
                            continue;
                        }

                        for (
                            const node
                            of mutation.addedNodes
                        ) {
                            if (
                                node.nodeType !==
                                1
                            ) {
                                continue;
                            }

                            for (
                                const selector
                                of hiddenSelectors
                            ) {
                                if (
                                    node.matches?.(
                                        selector
                                    )
                                ) {
                                    node.style.setProperty(
                                        "display",
                                        "none",
                                        "important"
                                    );

                                    node.style.setProperty(
                                        "visibility",
                                        "hidden",
                                        "important"
                                    );
                                }

                                node
                                    .querySelectorAll?.(
                                        selector
                                    )
                                    .forEach(
                                        element => {
                                            element.style.setProperty(
                                                "display",
                                                "none",
                                                "important"
                                            );

                                            element.style.setProperty(
                                                "visibility",
                                                "hidden",
                                                "important"
                                            );

                                            element.style.setProperty(
                                                "pointer-events",
                                                "none",
                                                "important"
                                            );
                                        }
                                    );
                            }
                        }
                    }
                }
            );

        adObserver.observe(
            document.documentElement,
            {
                childList: true,
                subtree: true
            }
        );
    }

    function fpsColor(
        value
    ) {
        if (
            value >=
            config.targetFPS
        ) {
            return "#55ff88";
        }

        if (
            value >= 45
        ) {
            return "#ffd84d";
        }

        return "#ff5555";
    }

    function createOverlay() {
        if (
            overlay ||
            !document.body
        ) {
            return;
        }

        overlay =
            document.createElement(
                "div"
            );

        overlay.id =
            "veyrox-performance-overlay";

        document.body.appendChild(
            overlay
        );

        updateOverlay();
    }

    function updateOverlay() {
        if (!overlay) {
            return;
        }

        const now =
            performance.now();

        while (
            clicks.length &&
            now -
                clicks[0] >
                1000
        ) {
            clicks.shift();
        }

        cps =
            clicks.length;

        const pingText =
            ping === null
                ? "--"
                : `${Math.round(
                    ping
                )}ms`;

        overlay.innerHTML = `
            <div>
                FPS:
                <span style="color:${fpsColor(
                    fps
                )}">
                    ${fps}
                </span>
            </div>

            <div>
                CPS:
                <span>
                    ${cps}
                </span>
            </div>

            <div>
                Ping:
                <span>
                    ${pingText}
                </span>
            </div>

            <div style="
                color:#777f90;
                font-size:9px;
                margin-top:3px;
                letter-spacing:1px;
            ">
                VEYROX · ${config.name}
            </div>
        `;
    }

    function parseJSON(
        data
    ) {
        if (
            typeof data !==
            "string"
        ) {
            return null;
        }

        try {
            return JSON.parse(
                data
            );
        } catch {
            return null;
        }
    }

    function getText(
        data
    ) {
        if (
            typeof data ===
            "string"
        ) {
            return data;
        }

        return null;
    }

    function getIdentifiers(
        data
    ) {
        if (
            !data ||
            typeof data !==
                "object"
        ) {
            return [];
        }

        const keys = [
            "id",
            "requestId",
            "requestID",
            "responseId",
            "responseID",
            "sequence",
            "seq",
            "nonce",
            "messageId",
            "messageID"
        ];

        const result = [];

        for (
            const key
            of keys
        ) {
            if (
                Object.prototype
                    .hasOwnProperty
                    .call(
                        data,
                        key
                    )
            ) {
                result.push(
                    String(
                        data[key]
                    )
                );
            }
        }

        return result;
    }

    function looksLikePing(
        value
    ) {
        if (!value) {
            return false;
        }

        const text =
            value
                .toLowerCase()
                .trim();

        return (
            text === "ping" ||
            text === "heartbeat" ||
            text === "keepalive" ||
            text.includes(
                '"ping"'
            ) ||
            text.includes(
                '"heartbeat"'
            ) ||
            text.includes(
                '"keepalive"'
            )
        );
    }

    function looksLikePong(
        value
    ) {
        if (!value) {
            return false;
        }

        const text =
            value
                .toLowerCase()
                .trim();

        return (
            text === "pong" ||
            text.includes(
                '"pong"'
            ) ||
            text.includes(
                '"heartbeatack"'
            ) ||
            text.includes(
                '"heartbeat_ack"'
            )
        );
    }

    function processOutgoing(
        socket,
        data
    ) {
        const now =
            performance.now();

        const text =
            getText(
                data
            );

        if (
            looksLikePing(
                text
            )
        ) {
            pending.set(
                "__veyrox_ping__",
                {
                    socket,
                    time: now
                }
            );
        }

        const parsed =
            parseJSON(
                text
            );

        if (!parsed) {
            return;
        }

        for (
            const id
            of getIdentifiers(
                parsed
            )
        ) {
            pending.set(
                id,
                {
                    socket,
                    time: now
                }
            );
        }

        while (
            pending.size >
            200
        ) {
            const first =
                pending
                    .keys()
                    .next()
                    .value;

            pending.delete(
                first
            );
        }
    }

    function processIncoming(
        socket,
        data
    ) {
        const now =
            performance.now();

        const text =
            getText(
                data
            );

        if (
            looksLikePong(
                text
            )
        ) {
            const record =
                pending.get(
                    "__veyrox_ping__"
                );

            if (
                record &&
                record.socket ===
                    socket
            ) {
                const value =
                    now -
                    record.time;

                if (
                    value > 0 &&
                    value < 5000
                ) {
                    ping =
                        value;

                    pending.delete(
                        "__veyrox_ping__"
                    );
                }
            }
        }

        const parsed =
            parseJSON(
                text
            );

        if (!parsed) {
            return;
        }

        for (
            const id
            of getIdentifiers(
                parsed
            )
        ) {
            const record =
                pending.get(
                    id
                );

            if (
                record &&
                record.socket ===
                    socket
            ) {
                const value =
                    now -
                    record.time;

                if (
                    value > 0 &&
                    value < 5000
                ) {
                    ping =
                        value;

                    pending.delete(
                        id
                    );
                }
            }
        }
    }

    function inspectSocket(
        socket
    ) {
        if (
            sockets.has(
                socket
            )
        ) {
            return;
        }

        sockets.add(
            socket
        );

        const originalSend =
            socket.send;

        socket.send =
            function (
                data
            ) {
                try {
                    processOutgoing(
                        this,
                        data
                    );
                } catch {}

                return originalSend.call(
                    this,
                    data
                );
            };

        socket.addEventListener(
            "message",
            event => {
                try {
                    processIncoming(
                        socket,
                        event.data
                    );
                } catch {}
            }
        );

        socket.addEventListener(
            "close",
            () => {
                sockets.delete(
                    socket
                );

                for (
                    const [
                        id,
                        record
                    ]
                    of pending
                ) {
                    if (
                        record.socket ===
                        socket
                    ) {
                        pending.delete(
                            id
                        );
                    }
                }
            }
        );
    }

    const NativeWebSocket =
        window.WebSocket;

    if (
        NativeWebSocket
    ) {
        window.WebSocket =
            new Proxy(
                NativeWebSocket,
                {
                    construct(
                        Target,
                        args
                    ) {
                        const socket =
                            Reflect.construct(
                                Target,
                                args
                            );

                        inspectSocket(
                            socket
                        );

                        return socket;
                    }
                }
            );
    }

    document.addEventListener(
        "mousedown",
        event => {
            if (
                event.button ===
                0
            ) {
                clicks.push(
                    performance.now()
                );
            }
        },
        true
    );

    function frameLoop(
        now
    ) {
        frames++;

        if (
            now -
                lastFPS >=
            1000
        ) {
            fps =
                Math.round(
                    frames *
                    1000 /
                    (
                        now -
                        lastFPS
                    )
                );

            frames =
                0;

            lastFPS =
                now;
        }

        if (
            now -
                lastCleanup >=
            config.cleanup
        ) {
            cleanupAds();

            if (aggressive) {
                optimizeExistingPage();
            }

            lastCleanup =
                now;
        }

        if (
            now -
                lastOverlay >=
            250
        ) {
            updateOverlay();

            lastOverlay =
                now;
        }

        requestAnimationFrame(
            frameLoop
        );
    }

    window.VeyroxPerformance = {
        mode,

        getFPS() {
            return fps;
        },

        getCPS() {
            return cps;
        },

        getPing() {
            return ping;
        },

        getSockets() {
            return [
                ...sockets
            ].map(
                socket => ({
                    url:
                        socket.url,

                    state:
                        socket.readyState,

                    buffered:
                        socket.bufferedAmount
                })
            );
        },

        status() {
            return {
                mode,
                fps,
                cps,
                ping,
                globalCSS:
                    aggressive,
                sockets:
                    sockets.size
            };
        },

        setGlobalCSS(
            enabled
        ) {
            setGlobalCSS(
                enabled
            );

            setupOptimizationObserver();
        }
    };

    installStyle();

    setGlobalCSS(
        config.globalCSS
    );

    cleanupAds();

    setupAdObserver();

    setupOptimizationObserver();

    if (
        document.body
    ) {
        createOverlay();
    } else {
        const observer =
            new MutationObserver(
                () => {
                    if (
                        document.body
                    ) {
                        observer.disconnect();

                        createOverlay();

                        cleanupAds();

                        optimizeExistingPage();
                    }
                }
            );

        observer.observe(
            document.documentElement,
            {
                childList:
                    true,

                subtree:
                    true
            }
        );
    }

    requestAnimationFrame(
        frameLoop
    );

    console.log(
        `[VeyroxClient] ${config.name} profile initialized.`
    );
})();