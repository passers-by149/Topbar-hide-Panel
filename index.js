(function () {
    "use strict";

    console.log("[topbar-hide-panel] init");

    // ============================================================
    //  SETTINGS
    // ============================================================
    var ENABLED = true;
    try {
        var raw = localStorage.getItem("topbar-hide-panel");
        if (raw) { var s = JSON.parse(raw); if (typeof s.enabled === "boolean") ENABLED = s.enabled; }
    } catch (e) {}

    function save() {
        try { localStorage.setItem("topbar-hide-panel", JSON.stringify({ enabled: ENABLED })); } catch (e) {}
    }

    // ============================================================
    //  SETTINGS PANEL
    // ============================================================
    (function inject() {
        var area = document.getElementById("extensions_settings");
        if (!area) { setTimeout(inject, 600); return; }
        if (document.getElementById("topbar-hide-panel-settings")) return;

        var html = '<div id="topbar-hide-panel-settings">' +
            '<div class="inline-drawer">' +
            '<div class="inline-drawer-toggle inline-drawer-header">' +
            '<b>Topbar-hide-Panel</b>' +
            '<span class="inline-drawer-icon fa-solid fa-circle-chevron-down"></span>' +
            '</div>' +
            '<div class="inline-drawer-content" style="padding:8px 12px;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;">' +
            '<span style="font-weight:600;">启用</span>' +
            '<label class="thp-switch">' +
            '<input type="checkbox" id="thp-enabled" ' + (ENABLED ? "checked" : "") + '>' +
            '<span class="thp-slider"></span>' +
            '</label>' +
            '</div></div></div></div>';
        area.insertAdjacentHTML("beforeend", html);

        var css = document.createElement("style");
        css.textContent = '.thp-switch{position:relative;display:inline-block;width:44px;height:24px;flex-shrink:0}.thp-switch input{opacity:0;width:0;height:0}.thp-slider{position:absolute;cursor:pointer;top:0;left:0;right:0;bottom:0;background-color:#555;border-radius:24px;transition:0.25s}.thp-slider::before{content:"";position:absolute;height:18px;width:18px;left:3px;bottom:3px;background-color:#fff;border-radius:50%;transition:0.25s}.thp-switch input:checked+.thp-slider{background-color:#4caf50}.thp-switch input:checked+.thp-slider::before{transform:translateX(20px)}';
        document.head.appendChild(css);

        document.getElementById("thp-enabled").addEventListener("change", function () {
            ENABLED = this.checked;
            save();
            if (!ENABLED) {
                // 关闭 → 顶栏恢复显示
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
            }
        });
    })();

    // ============================================================
    //  CORE — 完全照搬原版，只加了一行 ENABLED 判断
    // ============================================================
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

        document.addEventListener("mousemove", function (e) {
            if (!ENABLED) return;
            var showZone = Math.max(20, window.innerHeight * 0.02);
            var hideZone = showZone + 40;
            if (e.clientY <= showZone) {
                show();
            } else if (e.clientY > hideZone) {
                scheduleHide();
            }
        });

        applyTransform("translateY(" + HIDE_OFFSET + "px)");
        console.log("[topbar-hide-panel] initialized");
    }

    waitForElements();
})();
