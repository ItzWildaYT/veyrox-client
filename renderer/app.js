(() => {
    const api = window.VeyroxLauncher;

    const settingsKey =
        "veyrox-launcher-settings";

    const defaults = {
        mode: "maxfps"
    };

    let settings = {
        ...defaults
    };

    try {
        const stored =
            JSON.parse(
                localStorage.getItem(
                    settingsKey
                )
            );

        if (
            stored &&
            typeof stored === "object"
        ) {
            settings = {
                ...defaults,
                ...stored
            };
        }
    } catch {}

    const profiles =
        [
            ...document.querySelectorAll(
                ".profile"
            )
        ];

    const validModes = [
        "maxfps",
        "competitive",
        "balanced",
        "quality"
    ];

    const setMode = mode => {
        if (
            !validModes.includes(mode)
        ) {
            mode = "maxfps";
        }

        settings.mode = mode;

        localStorage.setItem(
            settingsKey,
            JSON.stringify(settings)
        );

        profiles.forEach(
            button => {
                button.classList.toggle(
                    "active",
                    button.dataset.mode === mode
                );
            }
        );
    };

    profiles.forEach(
        button => {
            button.addEventListener(
                "click",
                () => {
                    setMode(
                        button.dataset.mode
                    );
                }
            );
        }
    );

    setMode(
        settings.mode
    );

    const play =
        document.getElementById(
            "play"
        );

    play?.addEventListener(
        "click",
        async () => {
            play.disabled = true;

            play.textContent =
                "LOADING BLOXD...";

            try {
                const mode =
                    settings.mode;

                console.log(
                    "[Veyrox] Launching mode:",
                    mode
                );

                await api.launchBloxd(
                    mode
                );
            } catch (
                error
            ) {
                console.error(
                    "[Veyrox] Launch failed:",
                    error
                );

                play.disabled = false;

                play.textContent =
                    "LAUNCH BLOXD";
            }
        }
    );

    document
        .getElementById(
            "fullscreen"
        )
        ?.addEventListener(
            "click",
            () => {
                api.toggleFullscreen();
            }
        );

    document
        .getElementById(
            "recordings"
        )
        ?.addEventListener(
            "click",
            () => {
                api.openRecordingsFolder();
            }
        );

    document
        .getElementById(
            "clips"
        )
        ?.addEventListener(
            "click",
            () => {
                api.openClipsFolder();
            }
        );

    document
        .getElementById(
            "data"
        )
        ?.addEventListener(
            "click",
            () => {
                api.openDataFolder();
            }
        );

api.getSystemInfo().then(info => {
    document.getElementById("version").textContent =
        `VEYROX • v${info.version}`;
}).catch(() => {});
})();