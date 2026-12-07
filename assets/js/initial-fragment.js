// The homepage's deferred scripts open sections and set catalogue density.
// Position an incoming bookmark only after those layout changes have run.
(() => {
  "use strict";

  const hash = window.location.hash;
  let id;
  try { id = decodeURIComponent(hash.slice(1)); }
  catch { return; }
  if (!id || !document.getElementById(id)?.closest("[data-section]") ||
      typeof AbortController !== "function") return;

  const arrival = new AbortController();
  const { signal } = arrival;
  if (document.readyState !== "complete") {
    window.gabbayInitialFragmentId = id;
    // Only the deferred scripts starting this document yield ownership.
    document.addEventListener("DOMContentLoaded", () => {
      delete window.gabbayInitialFragmentId;
    }, { once: true });
  }
  // On a history traversal the browser can restore the reader's previous position.
  if (window.performance?.getEntriesByType?.("navigation")[0]?.type === "back_forward") return;

  const stop = () => arrival.abort();
  let framePending = false;
  let pageShown = false;
  const align = () => {
    if (framePending || signal.aborted) return;
    framePending = true;
    window.requestAnimationFrame(() => {
      framePending = false;
      if (signal.aborted || window.location.hash !== hash) return;
      const element = document.getElementById(id);
      const target = element?.tagName === "DETAILS" ? element.querySelector("summary") : element;
      if (target?.getClientRects().length) {
        target.scrollIntoView({ behavior: "instant", block: "start" });
      }
      if (pageShown) stop();
    });
  };

  for (const type of ["keydown", "pointerdown", "touchstart", "wheel"]) {
    document.addEventListener(type, stop, { signal, capture: true, passive: true });
  }
  for (const type of ["hashchange", "popstate", "pagehide"]) {
    window.addEventListener(type, stop, { signal });
  }

  if (document.readyState === "complete") {
    pageShown = true;
    align();
  } else {
    // A deferred script can see "interactive" before later scripts have loaded.
    document.addEventListener("DOMContentLoaded", align, { signal, once: true });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) { stop(); return; }
      pageShown = true;
      align();
    }, { signal, once: true });
  }
})();
