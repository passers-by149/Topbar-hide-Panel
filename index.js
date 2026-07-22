(function () {
    "use strict";

    console.log("[Topbar-hide-Panel] v2.0.0 initializing...");

    // ============================================================
    //  CONFIGURATION
    // ============================================================
    const EXT_NAME = "Topbar-hide-Panel";
    const DEFAULT_SETTINGS = {
        enabled: true,
        hideBadge: true,
    };

    // ============================================================
    //  STATE
    // ============================================================
    let settings = { ...DEFAULT_SETTINGS };
    let isActive = false;

    // Tracked resources for cleanup
    let _mousemoveFn = null;
    let _touchmoveFn = null;
    let _touchendFn = null;
    let _badgeStyleEl = null;
    let _badgeInterval = null;
    let _hotzoneEl = null;
    let _hotzoneInterval = null;
    let _hotzoneHideTimer = null;
    let _hotzoneCurrentBtn = null;
    let _elementsStyled = []; // elements we added .dataset.autohideStyled to

    let _hideTimeout = null;
    let _visible = false;
    let _topBar = null;
    let _settingsHolder = null;
    let _hideOffset = 0;

    // ============================================================
    //  SETTINGS PERSISTENCE
    // ============================================================
    function loadSettings() {
        try {
            const raw = localStorage.getItem(EXT_NAME);
            if (raw) {
                settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
            }
        } catch (e) {
            console.error("[auto-hide-topbar] Failed to load settings:", e);
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(EXT_NAME, JSON.stringify(settings));
        } catch (e) {
            console.error("[auto-hide-topbar] Failed to save settings:", e);
        }
    }

    // ============================================================
    //  SETTINGS PANEL (injected into #extensions_settings)
    // ============================================================
    function injectSettingsPanel() {
        const settingsArea = document.getElementById("extensions_settings");
        if (!settingsArea) {
            // Retry: SillyTavern may not have rendered the settings area yet
            setTimeout(injectSettingsPanel, 600);
            return;
        }
        if (document.getElementById("auto-hide-topbar-settings")) return; // already injected

        const panelHTML = `
<div id="auto-hide-topbar-settings" class="auto-hide-topbar-settings">
    <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Topbar-hide-Panel</b>
            <span class="inline-drawer-icon fa-solid fa-circle-chevron-down"></span>
        </div>
        <div class="inline-drawer-content" style="padding: 8px 12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                <span style="font-weight:600;">自动隐藏顶栏</span>
                <label class="auto-hide-topbar-switch">
                    <input type="checkbox" id="auto-hide-topbar-enabled" ${settings.enabled ? "checked" : ""}>
                    <span class="auto-hide-topbar-slider"></span>
                </label>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;">
                <span>隐藏 WI Info 徽章</span>
                <label class="auto-hide-topbar-switch">
                    <input type="checkbox" id="auto-hide-topbar-badge" ${settings.hideBadge ? "checked" : ""}>
                    <span class="auto-hide-topbar-slider"></span>
                </label>
            </div>
            <div style="margin-top:6px;font-size:0.75em;color:#888;">
                鼠标移至屏幕顶部 / 手指触摸顶部区域即可显示顶栏
            </div>
        </div>
    </div>
</div>`;

        settingsArea.insertAdjacentHTML("beforeend", panelHTML);

        // Inject toggle switch styles
        const switchCSS = document.createElement("style");
        switchCSS.id = "auto-hide-topbar-switch-css";
        switchCSS.textContent = `
.auto-hide-topbar-switch {
    position: relative;
    display: inline-block;
    width: 44px;
    height: 24px;
    flex-shrink: 0;
}
.auto-hide-topbar-switch input {
    opacity: 0;
    width: 0;
    height: 0;
}
.auto-hide-topbar-slider {
    position: absolute;
    cursor: pointer;
    top: 0; left: 0; right: 0; bottom: 0;
    background-color: #555;
    border-radius: 24px;
    transition: 0.25s;
}
.auto-hide-topbar-slider::before {
    content: "";
    position: absolute;
    height: 18px;
    width: 18px;
    left: 3px;
    bottom: 3px;
    background-color: #fff;
    border-radius: 50%;
    transition: 0.25s;
}
.auto-hide-topbar-switch input:checked + .auto-hide-topbar-slider {
    background-color: #4caf50;
}
.auto-hide-topbar-switch input:checked + .auto-hide-topbar-slider::before {
    transform: translateX(20px);
}`;
        document.head.appendChild(switchCSS);

        // Bind toggle events
        const enabledCheckbox = document.getElementById("auto-hide-topbar-enabled");
        const badgeCheckbox = document.getElementById("auto-hide-topbar-badge");

        enabledCheckbox.addEventListener("change", function () {
            settings.enabled = this.checked;
            saveSettings();
            if (settings.enabled) {
                activate();
            } else {
                deactivate();
            }
        });

        badgeCheckbox.addEventListener("change", function () {
            settings.hideBadge = this.checked;
            saveSettings();
            if (isActive) {
                if (settings.hideBadge) {
                    applyBadgeHide();
                } else {
                    removeBadgeHide();
                }
            }
        });

        console.log("[auto-hide-topbar] Settings panel injected");
    }

    // ============================================================
    //  BADGE HIDE
    // ============================================================
    function applyBadgeHide() {
        if (_badgeStyleEl) return;
        _badgeStyleEl = document.createElement("style");
        _badgeStyleEl.id = "auto-hide-topbar-badge-style";
        _badgeStyleEl.textContent = `
.stwii--trigger[data-autohide-hidebadge="true"]::after {
    display: none !important;
}
.stwii--trigger[data-autohide-hidebadge="true"]:hover::after {
    display: block !important;
}`;
        document.head.appendChild(_badgeStyleEl);

        _badgeInterval = setInterval(() => {
            const el = document.querySelector(".stwii--trigger");
            if (el) el.setAttribute("data-autohide-hidebadge", "true");
        }, 500);
    }

    function removeBadgeHide() {
        if (_badgeStyleEl) {
            _badgeStyleEl.remove();
            _badgeStyleEl = null;
        }
        if (_badgeInterval) {
            clearInterval(_badgeInterval);
            _badgeInterval = null;
        }
        const badgeTriggers = document.querySelectorAll(".stwii--trigger[data-autohide-hidebadge]");
        badgeTriggers.forEach(el => el.removeAttribute("data-autohide-hidebadge"));
    }

    // ============================================================
    //  MEMORY BOUNDARY HOTZONE
    // ============================================================
    function startHotzone() {
        const SELECTOR = ".stmb_memory_boundary_button";
        const PAD = 10;

        function ensureHotzone() {
            if (_hotzoneEl) return _hotzoneEl;
            _hotzoneEl = document.createElement("div");
            _hotzoneEl.style.position = "fixed";
            _hotzoneEl.style.zIndex = "99999";
            _hotzoneEl.style.background = "transparent";
            _hotzoneEl.style.pointerEvents = "auto";
            document.body.appendChild(_hotzoneEl);

            _hotzoneEl.addEventListener("mouseenter", () => {
                clearTimeout(_hotzoneHideTimer);
                if (_hotzoneCurrentBtn) {
                    _hotzoneCurrentBtn.style.setProperty("opacity", "1", "important");
                }
            });
            _hotzoneEl.addEventListener("mouseleave", () => {
                _hotzoneHideTimer = setTimeout(() => {
                    if (_hotzoneCurrentBtn) {
                        _hotzoneCurrentBtn.style.setProperty("opacity", "0", "important");
                    }
                }, 150);
            });
            return _hotzoneEl;
        }

        function sync() {
            if (!isActive) return;
            const btn = document.querySelector(SELECTOR);
            if (!btn) {
                _hotzoneInterval = requestAnimationFrame(sync);
                return;
            }
            _hotzoneCurrentBtn = btn;
            if (!btn.dataset.autohideHotzoneStyled) {
                btn.style.setProperty("opacity", "0", "important");
                btn.style.setProperty("transition", "opacity 0.2s ease", "important");
                btn.dataset.autohideHotzoneStyled = "true";
            }
            const hz = ensureHotzone();
            const rect = btn.getBoundingClientRect();
            hz.style.left = (rect.left - PAD) + "px";
            hz.style.top = (rect.top - PAD) + "px";
            hz.style.width = (rect.width + PAD * 2) + "px";
            hz.style.height = (rect.height + PAD * 2) + "px";
            _hotzoneInterval = requestAnimationFrame(sync);
        }
        sync();
    }

    function stopHotzone() {
        if (_hotzoneInterval) {
            cancelAnimationFrame(_hotzoneInterval);
            _hotzoneInterval = null;
        }
        if (_hotzoneEl) {
            _hotzoneEl.remove();
            _hotzoneEl = null;
        }
        clearTimeout(_hotzoneHideTimer);
        _hotzoneHideTimer = null;
        if (_hotzoneCurrentBtn) {
            _hotzoneCurrentBtn.style.removeProperty("opacity");
            _hotzoneCurrentBtn.style.removeProperty("transition");
            delete _hotzoneCurrentBtn.dataset.autohideHotzoneStyled;
            _hotzoneCurrentBtn = null;
        }
    }

    // ============================================================
    //  CORE AUTO-HIDE LOGIC
    // ============================================================
    function getBookIcon() {
        return document.querySelector(".stwii--trigger.fa-book-atlas");
    }

    function applyTransform(val) {
        const book = getBookIcon();
        const all = [_topBar, _settingsHolder, book];
        all.forEach(el => {
            if (!el) return;
            if (!el.dataset.autohideStyled) {
                el.style.setProperty("transition", "transform 0.2s ease", "important");
                el.style.setProperty("will-change", "transform", "important");
                el.dataset.autohideStyled = "true";
                _elementsStyled.push(el);
            }
            el.style.setProperty("transform", val, "important");
        });

        // Fix: compensate body padding so content doesn't shift up when topbar hides
        if (val === "translateY(0)") {
            document.body.style.setProperty("padding-top", "0px", "important");
        } else {
            document.body.style.setProperty("transition", "padding-top 0.2s ease", "important");
            document.body.style.setProperty("padding-top", (-_hideOffset) + "px", "important");
        }
    }

    function show() {
        if (_visible) return;
        _visible = true;
        clearTimeout(_hideTimeout);
        applyTransform("translateY(0)");
    }

    function scheduleHide() {
        if (!_visible) return;
        if (_hideTimeout) return;
        _hideTimeout = setTimeout(() => {
            _visible = false;
            _hideTimeout = null;
            applyTransform("translateY(" + _hideOffset + "px)");
        }, 120);
    }

    function onPointerMove(clientY) {
        const showZone = Math.max(20, window.innerHeight * 0.02);
        const hideZone = showZone + 40;
        if (clientY <= showZone) {
            show();
        } else if (clientY > hideZone) {
            scheduleHide();
        }
    }

    function createEventHandlers() {
        _mousemoveFn = function (e) {
            onPointerMove(e.clientY);
        };

        _touchmoveFn = function (e) {
            if (!e.touches || e.touches.length === 0) return;
            onPointerMove(e.touches[0].clientY);
        };

        _touchendFn = function () {
            // After touch ends, schedule hide (unless finger was at top)
            scheduleHide();
        };
    }

    function startAutoHide() {
        if (!isActive) return; // guard: user may have disabled during RAF wait

        _topBar = document.getElementById("top-bar");
        _settingsHolder = document.getElementById("top-settings-holder");

        if (!_topBar || !_settingsHolder) {
            requestAnimationFrame(startAutoHide);
            return;
        }

        const height = Math.max(_topBar.offsetHeight, _settingsHolder.offsetHeight);
        _hideOffset = -height;

        // Set initial styles
        [_topBar, _settingsHolder].forEach(el => {
            if (!el.dataset.autohideStyled) {
                el.style.setProperty("transition", "transform 0.2s ease", "important");
                el.style.setProperty("will-change", "transform", "important");
                el.dataset.autohideStyled = "true";
                _elementsStyled.push(el);
            }
        });

        createEventHandlers();
        document.addEventListener("mousemove", _mousemoveFn);
        document.addEventListener("touchmove", _touchmoveFn, { passive: true });
        document.addEventListener("touchend", _touchendFn);

        // Initial state: hide the bar
        applyTransform("translateY(" + _hideOffset + "px)");

        if (settings.hideBadge) {
            applyBadgeHide();
        }

        startHotzone();

        console.log("[auto-hide-topbar] Activated (mouse + touch)");
    }

    function stopAutoHide() {
        // Remove event listeners
        if (_mousemoveFn) {
            document.removeEventListener("mousemove", _mousemoveFn);
            _mousemoveFn = null;
        }
        if (_touchmoveFn) {
            document.removeEventListener("touchmove", _touchmoveFn);
            _touchmoveFn = null;
        }
        if (_touchendFn) {
            document.removeEventListener("touchend", _touchendFn);
            _touchendFn = null;
        }

        // Reset all styled elements
        _elementsStyled.forEach(el => {
            if (el && el.isConnected) {
                el.style.removeProperty("transform");
                el.style.removeProperty("transition");
                el.style.removeProperty("will-change");
                delete el.dataset.autohideStyled;
            }
        });
        _elementsStyled = [];

        // Also reset the book icon if present
        const book = getBookIcon();
        if (book) {
            book.style.removeProperty("transform");
            book.style.removeProperty("transition");
            book.style.removeProperty("will-change");
            delete book.dataset.autohideStyled;
        }

        // Reset body padding
        document.body.style.removeProperty("padding-top");
        document.body.style.removeProperty("transition");

        // Clear hide timeout
        clearTimeout(_hideTimeout);
        _hideTimeout = null;
        _visible = false;

        // Cleanup badge
        removeBadgeHide();

        // Cleanup hotzone
        stopHotzone();

        console.log("[auto-hide-topbar] Deactivated");
    }

    // ============================================================
    //  ACTIVATE / DEACTIVATE
    // ============================================================
    function activate() {
        if (isActive) return;
        isActive = true;
        startAutoHide();
    }

    function deactivate() {
        if (!isActive) return;
        isActive = false;
        stopAutoHide();
    }

    // ============================================================
    //  INIT
    // ============================================================
    function init() {
        loadSettings();
        injectSettingsPanel();
        if (settings.enabled) {
            activate();
        }
    }

    // Start when DOM is ready
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
