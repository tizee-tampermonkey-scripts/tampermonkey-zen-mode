// ==UserScript==
// @name         Zen Mode
// @namespace    https://github.com/tizee-tampermonkey-scripts/tampermonkey-zen-mode
// @version      2.2.8
// @description  Hide YouTube home screen for a more zen experience
// @icon         https://github.com/user-attachments/assets/c69e30bb-84cb-4876-8562-bc8949ede88a
// @author       tizee
// @downloadURL  https://raw.githubusercontent.com/tizee-tampermonkey-scripts/tampermonkey-zen-mode/refs/heads/main/user.js
// @updateURL    https://raw.githubusercontent.com/tizee-tampermonkey-scripts/tampermonkey-zen-mode/refs/heads/main/user.js
// @match        *://*.youtube.com/*
// @match        *://*.bilibili.com/*
// @match        *://*.x.com/*
// @grant        GM_addStyle
// @run-at       document-end
// @noframes
// @license      MIT
// ==/UserScript==

(function () {
  "use strict";

  // Skip execution inside iframes to keep a single instance
  if (window.top !== window.self) {
    return;
  }

  // Singleton function wrapper
  function once(fn) {
    let hasBeenCalled = false;
    let result;

    return function (...args) {
      if (!hasBeenCalled) {
        result = fn.apply(this, args);
        hasBeenCalled = true;
      }
      return result;
    };
  }

  // Add zen mode styles
  GM_addStyle(`
    #zen-container {
      position: fixed;
      height: 48px;
      background: rgba(30, 30, 30, 0.5);
      border-radius: 24px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
      cursor: move;
      display: flex;
      align-items: center;
      padding: 0 12px;
      gap: 8px;
      z-index: 9999;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      user-select: none;
    }
    #zen-container:hover {
      background: rgba(40, 40, 40, 0.5);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      transition: background 0.3s ease, box-shadow 0.3s ease;
    }
    #zen-title {
      color: rgba(255, 255, 255, 0.9);
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
      user-select: none;
      cursor: move;
      font-family: "JetBrains Mono", "SF Mono", Monaco, Menlo, Consolas, "Ubuntu Mono", monospace;
      text-transform: uppercase;
      letter-spacing: 1px;
      opacity: 0.95;
      text-shadow: 0 0 10px rgba(255, 255, 255, 0.2);
    }
    #zen-toggle {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
      overflow: hidden;
    }
    #zen-toggle svg {
      width: 18px;
      height: 18px;
      position: absolute;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      transform: translate(-50%, -50%);
      fill: rgba(255, 255, 255, 0.6);
    }
    #zen-toggle .zen-icon-active {
      opacity: 0;
      transform: scale(0.5) rotate(-180deg);
    }
    #zen-toggle .zen-icon-inactive {
      opacity: 1;
      transform: scale(1) rotate(0);
    }
    #zen-toggle:hover svg {
      fill: rgba(255, 255, 255, 1);
    }
    #zen-container.active #zen-toggle .zen-icon-active {
      opacity: 1;
      transform: scale(1) rotate(0);
      fill: rgba(255, 255, 255, 1);
    }
    #zen-container.active #zen-toggle .zen-icon-inactive {
      opacity: 0;
      transform: scale(0.5) rotate(180deg);
    }
  `);

  // Global MutationObserver with registry pattern
  const observerRegistry = {
    attributeCallbacks: [], // { selector, attribute, callback }
    observer: null,

    init() {
      if (this.attributeCallbacks.length === 0 || !document.body) return;

      const attributeFilter = [
        ...new Set(this.attributeCallbacks.map((entry) => entry.attribute)),
      ];

      this.observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.type !== "attributes" || !mutation.target) continue;

          for (const entry of this.attributeCallbacks) {
            if (
              mutation.attributeName === entry.attribute &&
              mutation.target.matches?.(entry.selector)
            ) {
              entry.callback(mutation.target);
            }
          }
        }
      });

      this.observer.observe(document.body, {
        attributes: true,
        attributeFilter,
        subtree: true,
      });
    },

    registerAttributeChange(selector, attribute, callback) {
      this.attributeCallbacks.push({ selector, attribute, callback });
      // Handle existing element
      const el = document.querySelector(selector);
      if (el) callback(el);
    },
  };

  // Hide elements with CSS
  function hideItemStyle(tagName, selector) {
    GM_addStyle(`.zen-mode ${selector} { display: none !important; }`);
    console.debug(`${tagName} hidden in zen mode`);
  }

  // Hide elements using global MutationObserver (attribute changes)
  function hideViaObserver(selector, attribute, callback) {
    observerRegistry.registerAttributeChange(selector, attribute, callback);
  }

  // YouTube specific zen mode
  function YtbZenMode() {
    hideItemStyle("home screen", 'ytd-browse[page-subtype="home"]');
    hideItemStyle("video comments", "ytd-comments");
    hideItemStyle(
      "recommendations",
      "ytd-item-section-renderer.ytd-watch-next-secondary-results-renderer"
    );
    hideItemStyle("feed chip", "ytd-feed-filter-chip-bar-renderer");
  }

  // Bilibili specific zen mode
  function B23ZenMode() {
    hideItemStyle("home screen", ".recommended-container_floor-aside");
    hideItemStyle("video comments", "bili-comments");
    hideItemStyle("recommendations", ".recommend-list-v1");
    hideItemStyle("topic panel", ".topic-panel");
    hideItemStyle("trending", ".trending");
    hideItemStyle("ad image", ".ad-img");
    hideItemStyle("header bar", ".bili-header__bar .left-entry");
    hideItemStyle("ad card", ".adcard");
    hideItemStyle("slide ad", "#slide_ad");
    hideViaObserver(".nav-search-input", "placeholder", (el) => {
      el.placeholder = "";
      console.debug("Placeholder hidden");
    });
  }

  // X timeline is virtualized with absolutely positioned cells. Hiding a cell
  // does not collapse its reserved height, so shift the following cells up.
  // X serves both div[data-testid="cellInnerDiv"] and li[data-index] cells.
  // Support both.
  const X_CELL_SELECTOR =
    'li[data-index], div[data-testid="cellInnerDiv"]';
  const X_AD_SELECTOR = [
    'div[class*="group-has-[[data-ad-disclosure]]"]',
    "[data-ad-disclosure]",
    'div[data-testid="placementTracking"] > article',
    '[data-testid="top-impression-pixel"]',
  ].join(", ");
  const X_ARTICLE_PROMOTED_SELECTOR = [
    'svg[data-icon="icon-rocket"]',
    'svg[data-icon="icon-promoted-square-fill"]',
    'a[href*="paid-partnerships-policy"]',
    'a[href*="?twclid="]',
    'a[href*="&twclid="]',
  ].join(", ");
  const X_PROMOTED_LABELS = new Set([
    "ad",
    "boosted",
    "paid partnership",
    "广告",
    "promoted",
    "推广",
    "已推广",
    "sponsored",
    "赞助",
    "付费合作",
    "anzeige",
    "gesponsert",
    "publicité",
    "sponsorisé",
    "anuncio",
    "promocionado",
    "annuncio",
    "promosso",
  ]);
  const X_PROMOTED_PREFIXES = ["boosted ", "promoted ", "已推广"];
  const X_AD_CARD_LABEL_RE =
    /^(?:ad from |anzeige von |publicit[ée] de |anuncio de |annuncio di |.+的广告$|.+からの広告$)/i;
  let xTimelineRepairRafId = null;
  let xTimelineObserver = null;
  const xCellPromotedCache = new WeakMap();
  const xCellOffsetCache = new WeakMap();

  function parseXCellOffset(cell) {
    const match = cell.style.transform.match(/translateY\((-?[\d.]+)px\)/);
    return match ? Number.parseFloat(match[1]) : null;
  }

  function isPromotedLabelText(text, allowPrefix) {
    const normalized = text.trim().toLowerCase();
    if (!normalized) return false;
    if (X_PROMOTED_LABELS.has(normalized)) return true;
    if (!allowPrefix) return false;
    return X_PROMOTED_PREFIXES.some((prefix) => normalized.startsWith(prefix));
  }

  function hasOuterArticleMatch(article, selector) {
    for (const el of article.querySelectorAll(selector)) {
      if (el.closest("article") === article) return true;
    }
    return false;
  }

  // Some X layouts have no ad disclosure wrapper. Restrict text matching to
  // tweet header/social-context regions so tweet body and quotes never match.
  function hasXPromotedLabel(cell, article) {
    const isLegacyCell = cell.matches('div[data-testid="cellInnerDiv"]');

    if (isLegacyCell) {
      const tweetText = article.querySelector('[data-testid="tweetText"]');
      for (const el of article.querySelectorAll("span")) {
        if (el.children.length > 0) continue;
        if (!isPromotedLabelText(el.textContent, false)) continue;
        if (
          el.closest(
            '[data-testid="tweetText"], [data-testid="User-Name"], [data-testid^="card."]'
          )
        ) {
          continue;
        }
        if (
          tweetText &&
          !(
            el.compareDocumentPosition(tweetText) &
            Node.DOCUMENT_POSITION_FOLLOWING
          )
        ) {
          continue;
        }
        return true;
      }
      return false;
    }

    // New layout: check leading social-context row above the avatar/body row.
    const leading = article.firstElementChild;
    if (
      leading &&
      !leading.querySelector("[data-post-avatar]") &&
      leading.closest("article") === article
    ) {
      if (
        leading.children.length === 0 &&
        isPromotedLabelText(leading.textContent, true)
      ) {
        return true;
      }
      for (const el of leading.querySelectorAll("a, span, div")) {
        if (el.children.length > 0) continue;
        if (isPromotedLabelText(el.textContent, true)) return true;
      }
    }

    // New layout: check right-hand post-actions header cluster (e.g. "Ad" next to More).
    for (const actions of article.querySelectorAll(
      '[class*="@container/post-actions"]'
    )) {
      if (actions.closest("article") !== article) continue;
      const trailing = actions.lastElementChild;
      if (!trailing) continue;
      for (const el of trailing.querySelectorAll("a, span, div, button")) {
        if (el.children.length > 0) continue;
        if (isPromotedLabelText(el.textContent, false)) return true;
      }
    }

    // New layout: check external ad card/CTA disclosure links (e.g. "Ad from icann.org").
    for (const link of article.querySelectorAll('a[target="_blank"]')) {
      if (link.closest("article") !== article) continue;
      for (const el of link.querySelectorAll("div, span")) {
        if (el.children.length > 0) continue;
        if (X_AD_CARD_LABEL_RE.test(el.textContent.trim())) return true;
      }
    }

    return false;
  }

  function computeXPromotedCell(cell) {
    if (cell.matches(X_AD_SELECTOR) || cell.querySelector(X_AD_SELECTOR)) {
      return true;
    }

    const article = cell.querySelector("article");
    if (!article) return false;

    if (hasOuterArticleMatch(article, X_ARTICLE_PROMOTED_SELECTOR)) {
      return true;
    }

    return hasXPromotedLabel(cell, article);
  }

  function isXPromotedCell(cell) {
    let promoted = xCellPromotedCache.get(cell);
    if (promoted === undefined) {
      promoted = computeXPromotedCell(cell);
      xCellPromotedCache.set(cell, promoted);
    }
    return promoted;
  }

  function hasElementNodes(nodes) {
    for (const node of nodes) {
      if (node.nodeType === Node.ELEMENT_NODE) return true;
    }
    return false;
  }

  function containsXCell(nodes) {
    for (const node of nodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (
        node.matches(X_CELL_SELECTOR) ||
        node.querySelector(X_CELL_SELECTOR)
      ) {
        return true;
      }
    }
    return false;
  }

  function repairXTimeline() {
    if (!location.href.includes("x.com")) return;
    if (!document.body?.classList.contains("zen-mode")) return;

    const lists = new Set();
    for (const cell of document.querySelectorAll(X_CELL_SELECTOR)) {
      if (cell.parentElement) lists.add(cell.parentElement);
    }

    for (const list of lists) {
      const cells = [];
      for (const child of list.children) {
        if (!child.matches?.(X_CELL_SELECTOR)) continue;
        const offset = parseXCellOffset(child);
        xCellOffsetCache.set(child, offset);
        cells.push({
          cell: child,
          offset,
          promoted: isXPromotedCell(child),
          height: 0,
        });
      }

      if (cells.length === 0) continue;
      if (!("zenTimeline" in list.dataset)) {
        list.dataset.zenTimeline = "";
      }

      // Hiding must not depend on the virtualizer. X can add cells before it
      // sets their transform, and offsets are only needed for the shift.
      for (const entry of cells) {
        if (entry.cell.hasAttribute("data-zen-promoted") !== entry.promoted) {
          entry.cell.toggleAttribute("data-zen-promoted", entry.promoted);
        }
      }

      const positioned = cells
        .filter((entry) => entry.offset !== null)
        .sort((a, b) => a.offset - b.offset);

      for (let i = 0; i < positioned.length - 1; i++) {
        if (positioned[i].promoted) {
          positioned[i].height = Math.max(
            0,
            positioned[i + 1].offset - positioned[i].offset
          );
        }
      }

      let shift = 0;
      for (const entry of positioned) {
        const desiredShift = !entry.promoted && shift > 0 ? `-${shift}px` : "";
        const currentShift = entry.cell.style.getPropertyValue(
          "--zen-timeline-shift"
        );
        if (currentShift !== desiredShift) {
          if (desiredShift) {
            entry.cell.style.setProperty("--zen-timeline-shift", desiredShift);
          } else {
            entry.cell.style.removeProperty("--zen-timeline-shift");
          }
        }

        const shouldShift = Boolean(desiredShift);
        if (entry.cell.hasAttribute("data-zen-shift") !== shouldShift) {
          entry.cell.toggleAttribute("data-zen-shift", shouldShift);
        }

        if (entry.promoted) shift += entry.height;
      }
    }

    // Drain mutations produced by our own style/attribute writes so the
    // observer never schedules a redundant follow-up repair frame.
    xTimelineObserver?.takeRecords();
  }

  function resetXTimeline() {
    for (const list of document.querySelectorAll("[data-zen-timeline]")) {
      delete list.dataset.zenTimeline;
    }
    for (const cell of document.querySelectorAll(
      "[data-zen-promoted], [data-zen-shift]"
    )) {
      cell.removeAttribute("data-zen-promoted");
      cell.removeAttribute("data-zen-shift");
      cell.style.removeProperty("--zen-timeline-shift");
    }
  }

  function scheduleXTimelineRepair() {
    if (
      xTimelineRepairRafId !== null ||
      !location.href.includes("x.com") ||
      !document.body?.classList.contains("zen-mode")
    ) {
      return;
    }
    xTimelineRepairRafId = requestAnimationFrame(() => {
      xTimelineRepairRafId = null;
      repairXTimeline();
    });
  }

  function startXTimelineRepair() {
    if (!location.href.includes("x.com") || !document.body) return;

    if (!xTimelineObserver) {
      xTimelineObserver = new MutationObserver((mutations) => {
        let needsRepair = false;

        for (const mutation of mutations) {
          if (mutation.type === "attributes") {
            const target = mutation.target;
            if (
              !(target instanceof Element) ||
              !target.matches(X_CELL_SELECTOR)
            ) {
              continue;
            }
            const offset = parseXCellOffset(target);
            if (xCellOffsetCache.get(target) !== offset) {
              xCellOffsetCache.set(target, offset);
              needsRepair = true;
            }
            continue;
          }

          const target = mutation.target;
          if (!(target instanceof Element) || target.closest("#zen-container")) {
            continue;
          }

          const cell = target.closest(X_CELL_SELECTOR);
          if (cell) {
            if (
              hasElementNodes(mutation.addedNodes) ||
              hasElementNodes(mutation.removedNodes)
            ) {
              xCellPromotedCache.delete(cell);
              needsRepair = true;
            }
            continue;
          }

          if (
            containsXCell(mutation.addedNodes) ||
            containsXCell(mutation.removedNodes)
          ) {
            needsRepair = true;
          }
        }

        if (needsRepair) scheduleXTimelineRepair();
      });

      xTimelineObserver.observe(document.body, {
        childList: true,
        attributes: true,
        attributeFilter: ["style"],
        subtree: true,
      });
      window.addEventListener("resize", scheduleXTimelineRepair);
    }

    repairXTimeline();
  }

  function stopXTimelineRepair() {
    if (xTimelineRepairRafId !== null) {
      cancelAnimationFrame(xTimelineRepairRafId);
      xTimelineRepairRafId = null;
    }
    if (xTimelineObserver) {
      xTimelineObserver.disconnect();
      xTimelineObserver = null;
    }
    window.removeEventListener("resize", scheduleXTimelineRepair);
    resetXTimeline();
  }

  // X (Twitter) specific zen mode
  function XZenMode() {
    GM_addStyle(`
      .zen-mode [data-zen-timeline] > :is(${X_CELL_SELECTOR})[data-zen-shift] {
        margin-top: var(--zen-timeline-shift) !important;
      }
      .zen-mode [data-zen-promoted] {
        display: none !important;
      }
      .zen-mode aside div:has(> div form[role="search"]):has(> section) {
        top: var(--safe-area-top, 0px) !important;
        bottom: auto !important;
      }
    `);

    // New layout: hide all sidebar <section> cards below the search bar
    // while keeping the search bar and footer <nav> visible.
    hideItemStyle(
      "new sidebar sections",
      'aside div:has(form[role="search"]) ~ section'
    );

    // Legacy layout sidebar cards directly under sidebarColumn.
    hideItemStyle("sidebar cards", '[data-testid="sidebarColumn"] aside');
    hideItemStyle(
      "trending card",
      '[data-testid="sidebarColumn"] section[aria-labelledby^="accessible-list-"]'
    );

    // Legacy layout keeps trending and news in plain divs, not inside aside.
    hideItemStyle(
      "trending timeline",
      'div[aria-label="Timeline: Trending now"]'
    );
    hideItemStyle("trending topics", 'div[data-testid="trend"]');
    hideItemStyle("news", 'div[data-testid^="news_sidebar_article_"]');

    // Premium entry points in the header and primary navigation
    hideItemStyle("premium promo", 'a[href^="/i/premium_sign_up"]');

    hideItemStyle("explore", 'a[href="/explore"]');
    hideItemStyle("inline prompt", 'div[data-testid="inlinePrompt"]');
    hideItemStyle(
      "premium ad",
      'div[data-testid="super-upsell-UpsellCardRenderProperties"]'
    );
  }

  // Get appropriate zen mode for current site
  function GetZenMode() {
    if (location.href.includes("youtube.com")) return YtbZenMode;
    if (location.href.includes("bilibili.com")) return B23ZenMode;
    if (location.href.includes("x.com")) return XZenMode;
  }

  const ZenMode = once(GetZenMode());
  ZenMode();

  // Initialize global observer after zen mode functions register their callbacks
  observerRegistry.init();

  // Create toggle button UI
  function createToggleButton() {
    if (!document.body) {
      setTimeout(createToggleButton, 100);
      return;
    }

    if (document.getElementById("zen-container")) return;

    const container = document.createElement("div");
    container.id = "zen-container";
    container.dataset.enabled = localStorage.getItem("zen-mode") || "false";
    container.dataset.position = JSON.stringify({
      x: window.innerWidth - 140,
      y: window.innerHeight - 68,
    });

    const title = document.createElement("div");
    title.id = "zen-title";
    title.textContent = "Zen Mode";

    const button = document.createElement("div");
    button.id = "zen-toggle";
    button.innerHTML = `
      <svg class="zen-icon-active" viewBox="1 0 24 24">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm3-11H9v6h6V9z"/>
      </svg>
      <svg class="zen-icon-inactive" viewBox="0 0 24 24">
        <path d="M13 3h-2v10h2V3zm4.83 2.17l-1.42 1.42C17.99 7.86 19 9.81 19 12c0 3.87-3.13 7-7 7s-7-3.13-7-7c0-2.19 1.01-4.14 2.58-5.42L6.17 5.17C4.23 6.82 3 9.26 3 12c0 4.97 4.03 9 9 9s9-4.03 9-9c0-2.74-1.23-5.18-3.17-6.83z"/>
      </svg>`;

    const pos = JSON.parse(container.dataset.position);
    container.style.left = pos.x + "px";
    container.style.top = pos.y + "px";

    // Initialize based on saved state
    if (container.dataset.enabled === "true") {
      document.body.classList.add("zen-mode");
      container.classList.add("active");
      startXTimelineRepair();
    }

    // Toggle functionality
    button.addEventListener("click", () => {
      const newState = document.body.classList.toggle("zen-mode");
      container.classList.toggle("active");
      container.dataset.enabled = newState;
      // Save new state to localStorage
      localStorage.setItem("zen-mode", newState);
      if (newState) {
        startXTimelineRepair();
      } else {
        stopXTimelineRepair();
      }
    });

    // Dragging functionality (attach document listeners only during active drag)
    let isDragging = false;
    let startX, startY;
    let containerRect;

    const handleDragMove = (e) => {
      if (!isDragging) return;
      e.preventDefault();
      const newX = e.clientX - startX;
      const newY = e.clientY - startY;
      const maxX = window.innerWidth - containerRect.width;
      const maxY = window.innerHeight - containerRect.height;
      const boundedX = Math.max(0, Math.min(maxX, newX));
      const boundedY = Math.max(0, Math.min(maxY, newY));
      container.style.left = `${boundedX}px`;
      container.style.top = `${boundedY}px`;
    };

    const stopDragging = () => {
      if (!isDragging) return;
      isDragging = false;
      document.removeEventListener("mousemove", handleDragMove);
      document.removeEventListener("mouseup", stopDragging);
      window.removeEventListener("blur", stopDragging);
      container.style.cursor = "move";
      document.body.style.cursor = "";
      container.style.transition = "";
      container.dataset.position = JSON.stringify({
        x: parseInt(container.style.left),
        y: parseInt(container.style.top),
      });
    };

    const startDragging = (e) => {
      if (e.target.closest?.("#zen-toggle")) return;
      isDragging = true;
      containerRect = container.getBoundingClientRect();
      startX = e.clientX - containerRect.left;
      startY = e.clientY - containerRect.top;
      container.style.transition = "none";
      container.style.cursor = "grabbing";
      document.body.style.cursor = "grabbing";
      document.addEventListener("mousemove", handleDragMove);
      document.addEventListener("mouseup", stopDragging);
      window.addEventListener("blur", stopDragging);
    };

    container.addEventListener("mousedown", startDragging);

    container.appendChild(title);
    container.appendChild(button);
    document.body.appendChild(container);
  }

  createToggleButton();
})();

