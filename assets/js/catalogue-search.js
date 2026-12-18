// Search the canonical records once, independently of the visible scope and grouping.
(() => {
  "use strict";

  const normalise = (text) => text.normalize("NFKD").toLowerCase()
    .replace(/\p{M}+/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

  const element = (tag, properties) => Object.assign(document.createElement(tag), properties);

  const indexEntries = (panel, kind) => {
    const records = [];
    for (const item of panel.querySelectorAll(`[data-${kind}-item]`)) {
      if (item.hasAttribute(`data-${kind}-replica`)) continue;
      const id = item.dataset[`${kind}Id`];
      const title = item.dataset[`${kind}Title`];
      const year = item.dataset[`${kind}Year`];
      if (!id || !title) continue;

      // Index only this record's metadata. A paper may itself contain links to talks.
      const code = item.querySelector("[data-publication-code]")?.dataset.publicationCode;
      const aliases = Array.from(item.querySelectorAll(`[data-${kind}-alias]`), (alias) => alias.id);
      const metadata = kind === "publication" ? ".publication__authors" :
        ".talk-entry__details, .talk-entry__session-title, .talk-entry__session-details";
      const details = Array.from(item.querySelectorAll(metadata), (node) => node.textContent);
      // IDs are lookup keys. For example, the "2008" in 20200806-galois is not a year.
      const identifiers = [id, ...aliases].map(normalise);
      const typeWords = normalise(item.dataset.publicationType || "").split(" ").filter(Boolean);
      const titleKey = normalise(title);
      const codeKey = normalise(code || "");
      const text = normalise([title, year, ...details].join(" "));
      const yearWords = text.split(" ").filter(word => /^\d{4}$/.test(word));
      const sortDate = item.dataset[`${kind}Date`] || year || "";
      const recorded = kind === "talk" && Boolean(item.querySelector("[data-talk-recording]"));
      // Several talks share both title and year. Use their actual display dates.
      const date = kind === "talk" ? item.querySelector(".talk-entry__details time")?.textContent.trim() || year : year;
      records.push({ id, title, date, code, recorded, year, sortDate,
        identifiers, titleKey, codeKey, typeWords, text, yearWords });
    }
    // The catalogue may already have been regrouped before the first search.
    return records.sort((a, b) => b.sortDate.localeCompare(a.sortDate) || a.id.localeCompare(b.id, "en"));
  };

  const searchRecords = (records, query, recordingsOnly) => {
    const years = [];
    const terms = [];
    for (const word of query.split(" ")) {
      if (/^\d{4}$/.test(word)) years.push(word);
      else terms.push(word);
    }
    const codes = [], identifiers = [], titles = [], types = [], dated = [], other = [];
    for (const record of records) {
      if (recordingsOnly && !record.recorded) continue;
      if (query && query === record.codeKey) codes.push(record);
      else if (query && record.identifiers.includes(query)) identifiers.push(record);
      else if (query && query === record.titleKey) titles.push(record);
      else {
        if (!years.every(year => record.yearWords.includes(year))) continue;
        // Match the whole type label so that “book” does not also select every “Book chapter”.
        const typeMatch = record.typeWords.length > 0 && record.typeWords.every(word => terms.includes(word));
        if (!terms.every(word => record.text.includes(word) || record.codeKey.includes(word) ||
            (typeMatch && record.typeWords.includes(word)))) continue;
        if (typeMatch) {
          types.push(record);
          continue;
        }
        // A year in the title is relevant, after records actually dated that year.
        if (years.includes(record.year)) dated.push(record);
        else other.push(record);
      }
    }
    return [...codes, ...identifiers, ...titles, ...types, ...dated, ...other];
  };

  const resultRow = ({ id, title, date, code }) => {
    const row = document.createElement("li");
    const link = element("a", { textContent: title });
    link.setAttribute("href", `#${encodeURIComponent(id)}`);
    const metadata = [date, code].filter(Boolean).join(" · ");
    link.append(element("span", { textContent: metadata }));
    row.append(link);
    return row;
  };

  const install = (kind, collection, prompt) => {
    const catalogue = document.querySelector(`[data-${collection}]`);
    const panel = catalogue?.querySelector(`[data-${kind}-scope-panel="full"]`);
    const tabs = catalogue?.querySelector(`[data-${kind}-scope-tablist]`);
    if (!panel || !tabs || catalogue.querySelector(".catalogue-search")) return;

    const search = element("div", { className: "catalogue-search" });
    search.setAttribute("role", "search");
    search.setAttribute("aria-label", collection);
    const controls = element("div", { className: "catalogue-search__controls" });
    const label = element("label", { textContent: `Search all ${collection}` });
    const input = element("input", { type: "search", placeholder: prompt, value: "" });
    label.append(input);
    controls.append(label);

    const results = element("ul", { id: `${kind}-search-results`, hidden: true });
    input.setAttribute("aria-controls", results.id);
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    let recording;
    if (kind === "talk") {
      const filter = document.createElement("label");
      recording = element("input", { type: "checkbox" });
      recording.setAttribute("aria-controls", results.id);
      filter.append(recording, element("span", { textContent: "With recording" }));
      controls.append(filter);
    }
    const clear = element("button", { type: "button", textContent: "Clear", hidden: true });
    controls.append(clear);
    search.append(controls, status, results);

    let records;
    const update = () => {
      const query = normalise(input.value);
      clear.hidden = !input.value && !recording?.checked;
      if (!query && !recording?.checked) {
        results.hidden = true;
        status.textContent = "";
        return;
      }
      if (!records) records = indexEntries(panel, kind);
      const matches = searchRecords(records, query, recording?.checked);
      status.textContent = matches.length === 1 ? "1 match" : `${matches.length} matches`;
      results.replaceChildren(...matches.map(resultRow));
      results.scrollTop = 0;
      results.hidden = matches.length === 0;
    };
    const reset = () => {
      input.value = "";
      if (recording) recording.checked = false;
      update();
    };
    const clearAndFocus = () => {
      reset();
      input.focus();
    };
    input.addEventListener("input", update);
    recording?.addEventListener("change", update);
    clear.addEventListener("click", clearAndFocus);
    search.addEventListener("keydown", (event) => {
      if (event.isComposing || event.defaultPrevented) return;
      if (event.key === "Escape" && !clear.hidden) {
        event.preventDefault();
        clearAndFocus();
      } else if (event.key === "Enter" && event.target === input && !results.hidden) {
        event.preventDefault();
        results.querySelector("a")?.focus();
      }
    });
    results.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey || !event.target.closest("a[href]")) return;
      // Leave the link attached for native fragment navigation, including repeat clicks.
      reset();
    });
    catalogue.insertBefore(search, tabs);
  };

  install("publication", "publications", "Title, author, year, type or code");
  install("talk", "talks", "Title, speaker, venue or year");
})();
