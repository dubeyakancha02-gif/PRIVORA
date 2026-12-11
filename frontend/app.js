(function () {
  "use strict";

  var SEARXNG_BASE = "http://localhost:8080";
  var THEME_STORAGE_KEY = "privora-theme";

  var root = document.documentElement;
  var header = document.getElementById("site-header");
  var headerInner = header ? header.querySelector(".header-inner") : null;
  var siteMenu = document.getElementById("site-menu");
  var menuButton = document.getElementById("mobile-menu-trigger");
  var exploreTrigger = document.getElementById("explore-trigger");
  var explorePopover = document.getElementById("explore-popover");

  var searchForm = document.getElementById("search-form");
  var searchInput = document.getElementById("search-input");
  var categoryInput = document.getElementById("search-category");
  var searchFeedback = document.getElementById("search-feedback");
  var categoryButtons = Array.prototype.slice.call(document.querySelectorAll(".category-btn"));

  var themeToggleBtn = document.getElementById("theme-toggle");
  var instanceStatusBtn = document.getElementById("instance-status-btn");
  var instanceBadgeText = document.getElementById("instance-badge-text");
  var instanceStatusDetail = document.getElementById("instance-status-detail");
  var recheckInstanceBtn = document.getElementById("recheck-instance-btn");
  var exploreCardBtn = document.getElementById("explore-card-btn");

  /* ----------------------------------------
     1. Responsive Navigation Layout
     ---------------------------------------- */
  function syncNavLayout() {
    if (!header || !headerInner || !siteMenu) return;

    var wasWide = header.classList.contains("is-wide");
    var wasMenuOpen = !wasWide && siteMenu.matches(":popover-open");

    header.classList.add("is-wide");
    siteMenu.removeAttribute("popover");

    var fits = headerInner.scrollWidth <= headerInner.clientWidth + 1 && window.innerWidth > 720;

    if (fits) {
      header.classList.add("is-wide");
      siteMenu.removeAttribute("popover");
    } else {
      header.classList.remove("is-wide");
      siteMenu.setAttribute("popover", "auto");
      if (wasMenuOpen && typeof siteMenu.showPopover === "function") {
        try {
          siteMenu.showPopover({ source: menuButton });
        } catch (err) {
          // Ignore if popover API throws when hidden
        }
      }
    }
  }

  if (typeof ResizeObserver === "function" && header) {
    var navObserver = new ResizeObserver(syncNavLayout);
    navObserver.observe(header);
  }
  window.addEventListener("resize", syncNavLayout);
  syncNavLayout();

  /* Fallback positioning for Explore dropdown where CSS Anchor Positioning is unavailable */
  if (explorePopover && exploreTrigger) {
    explorePopover.addEventListener("toggle", function (event) {
      var isOpen = event.newState === "open";
      exploreTrigger.setAttribute("aria-expanded", String(isOpen));

      if (isOpen && !CSS.supports("position-area", "block-end")) {
        var triggerRect = exploreTrigger.getBoundingClientRect();
        var panelRect = explorePopover.getBoundingClientRect();
        var top = triggerRect.bottom + 8;
        if (top + panelRect.height > window.innerHeight - 12) {
          top = Math.max(12, triggerRect.top - panelRect.height - 8);
        }
        var left = Math.min(
          Math.max(12, triggerRect.left),
          Math.max(12, window.innerWidth - panelRect.width - 12)
        );
        explorePopover.style.top = top + "px";
        explorePopover.style.left = left + "px";
      }
    });
  }

  /* ----------------------------------------
     2. Theme Toggle (Dark Default + Light)
     ---------------------------------------- */
  function applyTheme(theme, persist) {
    var normalized = theme === "light" ? "light" : "dark";
    root.dataset.theme = normalized;

    var colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (colorSchemeMeta) {
      colorSchemeMeta.content = normalized === "light" ? "light dark" : "dark light";
    }

    if (themeToggleBtn) {
      var isLight = normalized === "light";
      themeToggleBtn.setAttribute("aria-pressed", String(isLight));
      themeToggleBtn.setAttribute(
        "aria-label",
        isLight ? "Switch to dark mode" : "Switch to light mode"
      );
    }

    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, normalized);
      } catch (err) {
        // Storage disabled; theme still applies in memory
      }
    }
  }

  applyTheme(root.dataset.theme || "dark", false);

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", function () {
      var current = root.dataset.theme === "light" ? "light" : "dark";
      applyTheme(current === "light" ? "dark" : "light", true);
    });
  }

  window.addEventListener("storage", function (event) {
    if (event.key === THEME_STORAGE_KEY && event.newValue) {
      applyTheme(event.newValue, false);
    }
  });

  /* ----------------------------------------
     3. Category Selection & Explore Picker
     ---------------------------------------- */
  function selectCategory(categoryName) {
    var valid = categoryButtons.some(function (btn) {
      return btn.dataset.category === categoryName;
    });
    var next = valid ? categoryName : "general";

    if (categoryInput) {
      categoryInput.value = next;
    }

    categoryButtons.forEach(function (btn) {
      var active = btn.dataset.category === next;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (searchFeedback) {
      searchFeedback.textContent = "Search category set to " + next + ".";
    }
  }

  categoryButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      selectCategory(btn.dataset.category || "general");
      if (searchInput) {
        searchInput.focus({ preventScroll: true });
      }
    });
  });

  document.querySelectorAll("[data-pick-category]").forEach(function (item) {
    item.addEventListener("click", function () {
      selectCategory(item.dataset.pickCategory || "general");
      if (explorePopover && typeof explorePopover.hidePopover === "function") {
        try {
          explorePopover.hidePopover();
        } catch (err) {
          // Ignore if already closed
        }
      }
      if (siteMenu && siteMenu.hasAttribute("popover") && typeof siteMenu.hidePopover === "function") {
        try {
          siteMenu.hidePopover();
        } catch (err) {
          // Ignore
        }
      }
      if (searchInput) {
        searchInput.focus();
      }
    });
  });

  /* ----------------------------------------
     4. IME-Safe Search Form Submission
     ---------------------------------------- */
  if (searchInput && searchForm) {
    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        if (event.isComposing || event.keyCode === 229) {
          return;
        }
        searchForm.requestSubmit();
      }
    });

    searchForm.addEventListener("submit", function (event) {
      var query = searchInput.value.trim();
      if (!query) {
        event.preventDefault();
        searchInput.value = "";
        searchInput.focus();
        if (searchFeedback) {
          searchFeedback.textContent = "Please enter a search query.";
        }
        return;
      }
      searchInput.value = query;
    });
  }

  /* ----------------------------------------
     5. Dialogs & Feature Card Actions
     ---------------------------------------- */
  document.querySelectorAll("[data-open-dialog]").forEach(function (trigger) {
    trigger.addEventListener("click", function () {
      var dialogId = trigger.getAttribute("data-open-dialog");
      var dialog = dialogId ? document.getElementById(dialogId) : null;
      if (siteMenu && siteMenu.hasAttribute("popover") && typeof siteMenu.hidePopover === "function") {
        try {
          siteMenu.hidePopover();
        } catch (err) {
          // Ignore
        }
      }
      if (dialog && typeof dialog.showModal === "function") {
        dialog.showModal();
      }
    });
  });

  document.querySelectorAll("dialog.info-dialog").forEach(function (dialog) {
    var closeBtn = dialog.querySelector("[data-close-dialog]");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        dialog.close();
      });
    }
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  });

  if (exploreCardBtn) {
    exploreCardBtn.addEventListener("click", function () {
      var order = ["general", "images", "news", "videos", "science"];
      var current = categoryInput ? categoryInput.value : "general";
      var nextIndex = (order.indexOf(current) + 1) % order.length;
      selectCategory(order[nextIndex]);
      if (searchInput) {
        searchInput.focus({ preventScroll: true });
      }
    });
  }

  /* ----------------------------------------
     6. Local SearXNG Instance Health Check
     ---------------------------------------- */
  function setInstanceState(state, badge, detailHtml) {
    if (instanceStatusBtn) {
      instanceStatusBtn.dataset.state = state;
      var labelEl = instanceStatusBtn.querySelector(".status-label");
      if (labelEl) {
        labelEl.textContent = state === "offline" ? "Instance Offline" : "Local Instance";
      }
    }
    if (instanceBadgeText) {
      instanceBadgeText.textContent = badge;
    }
    if (instanceStatusDetail) {
      instanceStatusDetail.innerHTML = detailHtml;
    }
  }

  function checkLocalInstance() {
    setInstanceState(
      "checking",
      "Checking",
      "Checking local SearXNG service at <code>" + SEARXNG_BASE + "</code>..."
    );

    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timeoutId = controller
      ? window.setTimeout(function () {
          controller.abort();
        }, 2800)
      : null;

    var startedAt = performance.now();

    fetch(SEARXNG_BASE + "/healthz", {
      mode: "no-cors",
      cache: "no-store",
      signal: controller ? controller.signal : undefined
    })
      .then(function () {
        if (timeoutId) window.clearTimeout(timeoutId);
        var ms = Math.max(1, Math.round(performance.now() - startedAt));
        setInstanceState(
          "online",
          "Connected · " + ms + "ms",
          "Local SearXNG backend at <code>" + SEARXNG_BASE + "</code> is reachable and ready for queries."
        );
      })
      .catch(function () {
        if (timeoutId) window.clearTimeout(timeoutId);
        setInstanceState(
          "offline",
          "Unreachable",
          "Could not reach <code>" + SEARXNG_BASE + "</code>. Verify Docker container <code>searxng-core</code> is running."
        );
      });
  }

  if (recheckInstanceBtn) {
    recheckInstanceBtn.addEventListener("click", checkLocalInstance);
  }

  checkLocalInstance();
  window.setInterval(checkLocalInstance, 30000);
})();

