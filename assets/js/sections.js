(() => {
  "use strict";

  // Keep the source page fully readable without JavaScript. Enhance headings
  // only after all of the elements needed for a section have been found.
  const sections = new Map();
  const topicSelector = "details[data-publication-topic], details[data-talk-topic]";
  const updateShortcut = (control, open) => {
    if (open) control.setAttribute("aria-keyshortcuts", "Escape");
    else control.removeAttribute("aria-keyshortcuts");
  };
  let collapseHint = null;
  let hintHeading = null;
  let hintTimer = 0;

  const dismissCollapseHint = () => {
    if (hintTimer) window.clearTimeout(hintTimer);
    hintTimer = 0;
    hintHeading = null;
    if (collapseHint) collapseHint.dataset.visible = "false";
  };

  const focusedOpenHeading = () => {
    const focused = document.activeElement;
    const section = focused?.closest?.("[data-section]");
    const disclosure = section && sections.get(section.id);
    if (!disclosure || disclosure.content.hidden) return null;
    if (focused === disclosure.button || focused === disclosure.button.parentElement) return focused;
    const topic = focused?.parentElement;
    if (focused?.tagName === "SUMMARY" && topic?.open &&
        topic.matches(topicSelector)) return focused;
    return null;
  };

  const refreshCollapseHint = () => {
    const heading = focusedOpenHeading();
    if (!heading) {
      dismissCollapseHint();
      return;
    }
    // Remember expiry until focus changes: incidental toggle events must not
    // keep bringing back a message the reader has already seen.
    if (heading === hintHeading) return;
    dismissCollapseHint();
    if (!collapseHint) {
      collapseHint = document.createElement("span");
      collapseHint.className = "viewport-collapse-hint";
      collapseHint.textContent = "Click - or press Esc to collapse";
      collapseHint.setAttribute("aria-hidden", "true");
      document.body.append(collapseHint);
    }
    hintHeading = heading;
    collapseHint.dataset.visible = "true";
    hintTimer = window.setTimeout(() => {
      hintTimer = 0;
      collapseHint.dataset.visible = "false";
    }, 1500);
  };
  // Give a fresh landing page substance, without opening unrelated content
  // ahead of a requested catalogue or deep link. This does not change the URL.
  const initialParameters = new URLSearchParams(window.location.search);
  const overviewArrival = (!window.location.hash || window.location.hash === "#top") &&
    initialParameters.get("pubs") !== "full" && initialParameters.get("talks") !== "full";
  const ordinaryActivation = (event) =>
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

  document.querySelectorAll("[data-section]").forEach((section) => {
    if (section.dataset.sectionCollapsible !== undefined) return;
    const inner = section.querySelector(".site-section__inner");
    const header = inner?.querySelector(".section-heading");
    const heading = header?.querySelector("h2");
    if (!inner || !header || !heading || !section.id || !heading.id) return;

    const innerChildren = Array.from(inner.childNodes);
    const following = innerChildren.slice(innerChildren.indexOf(header) + 1);
    const introductions = Array.from(header.querySelectorAll(".section-heading__introduction"));
    const dialogs = Array.from(inner.querySelectorAll("dialog"));
    const content = document.createElement("div");
    content.id = `${section.id}-content`;
    content.className = "section-content";
    content.dataset.sectionContent = "";
    if (introductions.length) content.dataset.hasIntroduction = "true";
    introductions.forEach((introduction, index) => {
      if (index === introductions.length - 1) introduction.dataset.sectionIntroductionLast = "";
      content.append(introduction);
    });
    following.forEach((node) => {
      if (!dialogs.includes(node)) content.append(node);
    });
    inner.append(content);
    // The E-mail popup can be opened from the masthead even when Misc is shut.
    // Modal dialogs must not inherit a hidden ancestor from any section.
    dialogs.forEach((dialog) => inner.append(dialog));

    const button = document.createElement("button");
    button.className = "section-toggle";
    button.type = "button";
    button.dataset.sectionToggle = "";
    button.setAttribute("aria-controls", content.id);
    button.append(...Array.from(heading.childNodes));
    const indicator = document.createElement("span");
    indicator.className = "section-toggle__indicator";
    indicator.setAttribute("aria-hidden", "true");
    button.append(indicator);
    heading.append(button);

    const setOpen = (open) => {
      content.hidden = !open;
      section.dataset.sectionOpen = String(open);
      button.setAttribute("aria-expanded", String(open));
      updateShortcut(button, open);
      refreshCollapseHint();
    };
    section.dataset.sectionCollapsible = "";
    button.addEventListener("click", () => {
      setOpen(content.hidden);
    });
    setOpen(overviewArrival && section.id === "research");
    sections.set(section.id, { section, content, button, setOpen });
  });

  if (!sections.size) return;

  document.addEventListener("focusin", refreshCollapseHint);
  document.addEventListener("focusout", dismissCollapseHint);
  window.addEventListener("blur", dismissCollapseHint);
  window.addEventListener("pagehide", dismissCollapseHint);
  document.querySelectorAll(topicSelector).forEach((group) => {
    if (!sections.has(group.closest("[data-section]")?.id)) return;
    const summary = group.querySelector("summary");
    if (!summary) return;
    updateShortcut(summary, group.open);
    group.addEventListener("toggle", () => {
      updateShortcut(summary, group.open);
      refreshCollapseHint();
    });
  });

  // Collapse only the disclosure that owns keyboard focus, from the inside
  // out. A held Escape must not close a topic and then its whole section.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || event.repeat ||
        event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const focused = document.activeElement;
    if (!focused || event.target !== focused ||
        event.target.closest?.("dialog") || focused.isContentEditable ||
        focused.closest?.("input, textarea, select")) return;

    const section = focused.closest?.("[data-section]");
    const disclosure = section && sections.get(section.id);
    if (!disclosure || disclosure.content.hidden) return;

    const details = focused.closest("details[open]");
    if (details && section.contains(details)) {
      const summary = Array.from(details.children).find((child) => child.tagName === "SUMMARY");
      if (!summary) return;
      dismissCollapseHint();
      details.open = false;
      summary.focus();
    } else {
      disclosure.setOpen(false);
      disclosure.button.focus();
    }
    event.preventDefault();
    event.stopPropagation();
  });

  let activeHighlight = null;

  const highlightDestination = (target) => {
    // A short paper code can point at an invisible alias inside the row.
    const entry = target?.closest(".publication, .publication__related-version, .publication-reference, .talk-entry, .talk-reference");
    activeHighlight?.remove();
    activeHighlight = null;
    if (!entry) return;

    // A new decoration starts the CSS fade from full strength, including on repeat clicks.
    const highlight = document.createElement("span");
    highlight.className = "catalogue-destination";
    highlight.setAttribute("aria-hidden", "true");
    highlight.addEventListener("animationend", () => {
      highlight.remove();
      if (activeHighlight === highlight) activeHighlight = null;
    }, { once: true });
    activeHighlight = highlight;
    entry.append(highlight);
  };

  const revealTarget = (target) => {
    highlightDestination(target);
    const section = target?.closest?.("[data-section]");
    const disclosure = section && sections.get(section.id);
    if (!disclosure) return null;
    disclosure.setOpen(true);
    return disclosure.section;
  };

  const fragmentId = (hash) => {
    const raw = hash.replace(/^#/, "");
    try { return decodeURIComponent(raw); }
    catch (_error) { return raw; }
  };

  const revealLocation = ({ initial = false } = {}) => {
    const identifier = fragmentId(window.location.hash);
    if (identifier) {
      const section = revealTarget(document.getElementById(identifier));
      if (section && initial) {
        window.dispatchEvent(new CustomEvent("site:section-request", {
          detail: { id: section.id, anchor: identifier },
        }));
      }
      return;
    }
    highlightDestination(null);
    const parameters = new URLSearchParams(window.location.search);
    const requested = parameters.get("pubs") === "full" ? "publications"
      : parameters.get("talks") === "full" ? "talks" : "";
    const disclosure = sections.get(requested);
    if (!disclosure) return;
    disclosure.setOpen(true);
    if (initial) {
      // main.js owns reading-index navigation and scrolling. Its deferred script
      // runs first; its scheduled scroll runs after the catalogue scripts.
      window.dispatchEvent(new CustomEvent("site:section-request", { detail: { id: requested } }));
    }
  };

  // Reveal before native fragment scrolling, including a repeat click on the
  // same hash (which would not produce another hashchange event).
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || !ordinaryActivation(event)) return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.hasAttribute("download")) return;
    const target = link.getAttribute("target");
    if (target && target.toLowerCase() !== "_self") return;
    let destination;
    let current;
    try {
      current = new URL(window.location.href);
      destination = new URL(link.getAttribute("href"), current);
    } catch (_error) { return; }
    if (destination.origin !== current.origin || destination.pathname !== current.pathname || !destination.hash) return;
    revealTarget(document.getElementById(fragmentId(destination.hash)));
  }, true);

  window.addEventListener("hashchange", () => revealLocation());
  window.addEventListener("popstate", () => revealLocation());
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) revealLocation();
  });
  revealLocation({ initial: true });
})();
