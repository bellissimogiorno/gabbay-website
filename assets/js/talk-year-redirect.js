// Open a bookmarked talk in this year's list, or the year heading for a bare URL.
(() => {
  "use strict";
  let link = document.getElementById("talk-year-link");
  try {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const item = id && document.getElementById(id)?.closest("li");
    if (item) link = item.querySelector("a[href]") || link;
  } catch (error) {
    if (!(error instanceof URIError)) throw error;
  }
  if (link) window.location.replace(link.href);
})();
