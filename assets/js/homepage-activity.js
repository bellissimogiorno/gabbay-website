// Statcounter already counts the page load. Record deliberate moves within
// the homepage without observing scroll, focus, search text or layout changes.
(() => {
  "use strict";

  const topicSelector = "details[data-publication-topic], details[data-talk-topic]";
  const selected = (tab) => tab?.getAttribute("aria-selected") === "true";
  const full = (prefix) => selected(document.getElementById(prefix + "-scope-tab-full"));

  // Resolve destinations from the rendered catalogue, including aliases.
  // Only public identifiers and known labels go into the custom tags.
  const describe = (element) => {
    // A disclosure can close while the address bar still names its contents.
    // Check its current state without measuring the layout.
    const container = element?.closest("[data-section]");
    if (!container?.id || container.dataset.sectionOpen === "false" || element.closest("dialog")) return null;
    const section = container.id;
    const topic = element.closest(topicSelector);
    if (topic && !topic.open) return null;

    const entry = element.closest("[data-publication-item], [data-talk-item]");
    const paper = entry?.dataset.publicationId || element.dataset.publicationReference;
    const talk = entry?.dataset.talkId || element.dataset.talkReference;
    if (paper) {
      const record = entry || document.getElementById(paper)?.closest("[data-publication-item]");
      const kind = record?.dataset.publicationType === "Book" ? "book" : "paper";
      return { section, kind, target: paper };
    }
    if (talk) return { section, kind: "talk", target: talk };

    if (topic) {
      const target = topic.dataset.publicationTopic || topic.dataset.talkTopic;
      return { section, kind: "topic", target };
    }

    if (section === "publications" || section === "talks") {
      const prefix = section === "talks" ? "talk" : "publication";
      if (element.id === section || element.matches(`[data-${prefix}-scope-panel], [data-${prefix}-view-panel]`)) {
        const active = (view) => selected(document.getElementById(`${prefix}-view-tab-${view}`));
        const view = ["topic", "title", "type"].find(active) || "date";
        return { section, kind: "catalogue", target: full(prefix) ? "full-" + view : "selected" };
      }
    }
    return { section, kind: element.id === section ? "section" : "anchor", target: element.id };
  };

  const current = () => {
    let id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); }
    catch { return null; }
    // A full catalogue can also be bookmarked without a fragment.
    if (!id && full("publication")) id = "publications";
    if (!id && full("talk")) id = "talks";
    if (!id || id === "top") return { section: "home", kind: "section", target: "overview" };
    return describe(document.getElementById(id));
  };

  const key = (step) => step && [step.section, step.kind, step.target].join("/");
  let previous = key(current());
  let pending = null;
  let timer = 0;

  const send = () => {
    if (!pending || timer) return;
    const destination = pending;
    pending = null;
    try {
      const counter = window._statcounter;
      if (typeof counter?.record_pageview !== "function" || typeof counter.push !== "function") {
        // The async tracker may still be loading. Retry once at window load.
        if (document.readyState !== "complete") pending = destination;
        return;
      }
      const step = destination();
      if (!step?.target || key(step) === previous) return;
      const { section, kind, target } = step;
      // Statcounter allows 30 characters per tag value.
      const tags = { section, kind, target: target.slice(0, 30) };
      if (target.length > 30) tags.suffix = target.slice(30, 60);
      counter.push({ tags });
      counter.record_pageview();
      previous = key(step);
    } catch {
      // Navigation must still work when the third-party script fails.
    }
  };

  // Back/Forward can fire both events. Resolve only the final destination
  // after a burst of changes, once the site's own handlers have finished.
  const queue = (destination) => {
    window.clearTimeout(timer);
    pending = destination;
    timer = window.setTimeout(() => {
      timer = 0;
      send();
    }, 350);
  };
  window.addEventListener("hashchange", () => queue(current));
  window.addEventListener("popstate", () => queue(current));
  window.addEventListener("load", send, { once: true });
  window.addEventListener("pagehide", () => {
    window.clearTimeout(timer);
    timer = 0;
    pending = null;
  });

  // Capture the old selection before the controls handle the click.
  // pushState and manual disclosures do not fire a browser navigation event.
  document.addEventListener("click", (event) => {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const control = event.target.closest?.("a, button, summary");
    if (!control) return;
    if (control.matches("[data-section-link], [data-overview-link]")) {
      queue(current);
    } else if (control.matches("a[href]") && !control.target && !control.hasAttribute("download") &&
               window.location.hash && control.getAttribute("href") === window.location.hash) {
      // A link back to the same fragment after a manual disclosure has no hashchange.
      queue(current);
    } else if (control.matches('button[role="tab"]') && !selected(control)) {
      queue(() => selected(control) && describe(control.closest("[data-section]")));
    } else if (control.matches("[data-section-toggle]") && control.getAttribute("aria-expanded") === "false") {
      queue(() => control.getAttribute("aria-expanded") === "true" && describe(control.closest("[data-section]")));
    } else if (control.matches("summary") && control.parentElement.matches(topicSelector)) {
      const topic = control.parentElement;
      if (!topic.open) queue(() => topic.open && describe(topic));
    }
  }, { capture: true, passive: true });
})();
