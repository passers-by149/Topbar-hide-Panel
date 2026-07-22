(function () {
    "use strict";

    console.log("[topbar-hide-panel] smooth version + badge toggle");

    const EXT_NAME = "topbar-hide-panel";

    let AUTOHIDE_HIDE_BADGE = true;
    let AUTOHIDE_ENABLED = true;

    let _onMouseMove = null;
    let _badgeInterval = null;
    let _badgeStyle = null;
    let _hotzoneEl = null;
    let _hotzoneRaf = null;
    let _hotzoneHideTimer = null;
    let _hotzoneCurrentBtn = null;

    function loadSettings() {
        try {
            const raw = localStorage.getItem(EXT_NAME);
            if (raw) {
                const s = JSON.parse(raw);
                if (typeof s.enabled === "boolean") AUTOHIDE_ENABLED = s.enabled;
                if (typeof s.hideBadge === "boolean") AUTOHIDE_HIDE_BADGE = s.hideBadge;
            }
        } catch (e) {}
    }

    function saveSettings() {
        try {
            localStorage.setItem(EXT_NAME, JSON.stringify({
                enabled: AUTOHIDE_ENABLED,
                hideBadge: AUTOHIDE_HIDE_BADGE,
            }));
        } catch (e) {}
    }

    function injectSettingsPanel() {
        const settingsArea = document.getElementById("extensions_settings");
        if (!settingsArea) {
            setTimeout(injectSettingsPanel, 600);
            return;
        }
        if (document.getElementById("topbar-hide-panel-settings")) return;

        const panelHTML = `
<div id="topbar-hide-panel-settings" class="topbar-hide-panel-settings">
    <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Topbar-hide-Panel</b>
            <span class="inline-drawer-icon fa-solid fa-circle-chevron-down"></span>
        </div>
        <div class="inline-drawer-content" style="padding: 8px 12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                <span style="font-weight:600;">自动隐藏顶栏</span>
                <label class="topbar-hide-panel-switch">
                    <input type="checkbox" id="topbar-hide-panel-enabled" ${AUTOHIDE_ENABLED ? "checked" : ""}>
                    <span class="topbar-hide-panel-slider"></span>
                </label>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;">
                <span>隐藏 WI Info 徽章</span>
                <label class="topbar-hide-panel-switch">
                    <input type="checkbox" id="topbar-hide-panel-badge" ${AUTOHIDE_HIDE_BADGE ? "checked" : ""}>
                    <span class="topbar-hide-panel-slider"></span>
                </label>
            </div>
        </div>
    </div>
</div>`;

        settingsArea.insertAdjacentHTML("beforeend", panelHTML);

        var switchCSS = document.createElement("style");
        switchCSS.id = "topbar-hide-panel-switch-css";
        switchCSS.textContent = `
.topbar-hide-panel-switch {
    position: relative;
    display: inline-block;
    width: 44px;
    height: 24px;
    flex-shrink: 0;
}
.topbar-hide-panel-switch input {
    opacity: 0;
    width: 0;
    height: 0;
}
.topbar-hide-panel-slider {
    position: absolute;
    cursor: pointer;
    top: 0; left: 0; right: 0; bottom: 0;
    background-color: #555;
    border-radius: 24px;
    transition: 0.25s;
}
.topbar-hide-panel-slider::before {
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
.topbar-hide-panel-switch input:checked + .topbar-hide-panel-slider {
    background-color: #4caf50;
}
.topbar-hide-panel-switch input:checked + .topbar-hide-panel-slider::before {
    transform: translateX(20px);
}`;
        document.head.appendChild(switchCSS);

        document.getElementById("topbar-hide-panel-enabled").addEventListener("change", function () {
            AUTOHIDE_ENABLED = this.checked;
            saveSettings();
            if (AUTOHIDE_ENABLED) {
                startAutoHide();
            } else {
                stopAutoHide();
            }
        });

        document.getElementById("topbar-hide-panel-badge").addEventListener("change", function () {
            AUTOHIDE_HIDE_BADGE = this.checked;
            saveSettings();
            if (AUTOHIDE_ENABLED) {
                if (AUTOHIDE_HIDE_BADGE) {
                    applyBadge();
                } else {
                    removeBadge();
                }
            }
        });
    }

    function applyBadge() {
        if (_badgeStyle) return;
        _badgeStyle = document.createElement("style");
        _badgeStyle.textContent = `
.stwii--trigger[data-autohide-hidebadge="true"]::after {
    display: none !important;
}
.stwii--trigger[data-autohide-hidebadge="true"]:hover::after {
    display: block !important;
}`;
        document.head.appendChild(_badgeStyle);
        _badgeInterval = setInterval(function () {
            var el = document.querySelector(".stwii--trigger");
            if (!el) return;
            el.setAttribute("data-autohide-hidebadge", "true");
        }, 500);
    }

    function removeBadge() {
        if (_badgeStyle) {
            _badgeStyle.remove();
            _badgeStyle = null;
        }
        if (_badgeInterval) {
            clearInterval(_badgeInterval);
            _badgeInterval = null;
        }
        var triggers = document.querySelectorAll(".stwii--trigger[data-autohide-hidebadge]");
        triggers.forEach(function (el) {
            el.removeAttribute("data-autohide-hidebadge");
        });
    }

    function initMemoryBoundaryHotzone() {
        var SELECTOR = ".stmb_memory_boundary_button";
        var PAD = 10;

        function ensureHotzone() {
            if (_hotzoneEl) return _hotzoneEl;
            _hotzoneEl = document.createElement("div");
            _hotzoneEl.style.position = "fixed";
            _hotzoneEl.style.zIndex = "99999";
            _hotzoneEl.style.background = "transparent";
            _hotzoneEl.style.pointerEvents = "auto";
            document.body.appendChild(_hotzoneEl);
            _hotzoneEl.addEventListener("mouseenter", function () {
                clearTimeout(_hotzoneHideTimer);
                if (_hotzoneCurrentBtn) _hotzoneCurrentBtn.style.setProperty("opacity", "1", "important");
            });
            _hotzoneEl.addEventListener("mouseleave", function () {
                _hotzoneHideTimer = setTimeout(function () {
                    if (_hotzoneCurrentBtn) _hotzoneCurrentBtn.style.setProperty("opacity", "0", "important");
                }, 150);
            });
            return _hotzoneEl;
        }

        function sync() {
            var btn = document.querySelector(SELECTOR);
            if (!btn) {
                _hotzoneRaf = requestAnimationFrame(sync);
                return;
            }
            _hotzoneCurrentBtn = btn;
            if (!btn.dataset.autohideHotzoneStyled) {
                btn.style.setProperty("opacity", "0", "important");
                btn.style.setProperty("transition", "opacity 0.2s ease", "important");
                btn.dataset.autohideHotzoneStyled = "true";
            }
            var hz = ensureHotzone();
            var rect = btn.getBoundingClientRect();
            hz.style.left = (rect.left - PAD) + "px";
            hz.style.top = (rect.top - PAD) + "px";
            hz.style.width = (rect.width + PAD * 2) + "px";
            hz.style.height = (rect.height + PAD * 2) + "px";
            _hotzoneRaf = requestAnimationFrame(sync);
        }
        sync();
    }

    function stopHotzone() {
        if (_hotzoneRaf) {
            cancelAnimationFrame(_hotzoneRaf);
            _hotzoneRaf = null;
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

    function waitForElements() {
        var TOP_BAR = document.getElementById("top-bar");
        var SETTINGS = document.getElementById("top-settings-holder");
        if (!TOP_BAR || !SETTINGS) {
            requestAnimationFrame(waitForElements);
            return;
        }
        var height = Math.max(TOP_BAR.offsetHeight, SETTINGS.offsetHeight);
        var HIDE_OFFSET = -height;
        var visible = false;
        var hideTimeout = null;

        function getBook() {
            return document.querySelector(".stwii--trigger.fa-book-atlas");
        }

        function applyTransform(val) {
            var BOOK = getBook();
            [TOP_BAR, SETTINGS, BOOK].forEach(function (el) {
                if (!el) return;
                if (!el.dataset.autohideStyled) {
                    el.style.setProperty("transition", "transform 0.2s ease", "important");
                    el.style.setProperty("will-change", "transform", "important");
                    el.dataset.autohideStyled = "true";
                }
                el.style.setProperty("transform", val, "important");
            });
        }

        function show() {
            if (visible) return;
            visible = true;
            clearTimeout(hideTimeout);
            applyTransform("translateY(0)");
        }

        function scheduleHide() {
            if (!visible) return;
            if (hideTimeout) return;
            hideTimeout = setTimeout(function () {
                visible = false;
                hideTimeout = null;
                applyTransform("translateY(" + HIDE_OFFSET + "px)");
            }, 120);
        }

        [TOP_BAR, SETTINGS].forEach(function (el) {
            el.style.setProperty("transition", "transform 0.2s ease", "important");
            el.style.setProperty("will-change", "transform", "important");
        });

        _onMouseMove = function (e) {
            var showZone = Math.max(20, window.innerHeight * 0.02);
            var hideZone = showZone + 40;
            if (e.clientY <= showZone) {
                show();
            } else if (e.clientY > hideZone) {
                scheduleHide();
            }
        };
        document.addEventListener("mousemove", _onMouseMove);

        if (AUTOHIDE_HIDE_BADGE) {
            applyBadge();
        }

        applyTransform("translateY(" + HIDE_OFFSET + "px)");
        console.log("[topbar-hide-panel] initialized");
    }

    function startAutoHide() {
        if (_onMouseMove) return;
        waitForElements();
        initMemoryBoundaryHotzone();
    }

    function stopAutoHide() {
        if (_onMouseMove) {
            document.removeEventListener("mousemove", _onMouseMove);
            _onMouseMove = null;
        }

        var TOP_BAR = document.getElementById("top-bar");
        var SETTINGS = document.getElementById("top-settings-holder");
        var BOOK = document.querySelector(".stwii--trigger.fa-book-atlas");
        [TOP_BAR, SETTINGS, BOOK].forEach(function (el) {
            if (!el) return;
            el.style.removeProperty("transform");
            el.style.removeProperty("transition");
            el.style.removeProperty("will-change");
            delete el.dataset.autohideStyled;
        });

        removeBadge();
        stopHotzone();
        console.log("[topbar-hide-panel] stopped");
    }

    loadSettings();
    injectSettingsPanel();
    if (AUTOHIDE_ENABLED) {
        startAutoHide();
    }
})();
