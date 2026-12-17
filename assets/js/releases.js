// Filtering and column visibility for the release table on the home page.
//
// The filter lives in the URL, so a filtered page can be bookmarked or shared:
//   ?q=      search terms; every term must match, and "quoted phrases" are kept together
//   ?scope=  "release" or "beta"
//   ?major=  a major version, e.g. "26"
//   ?macos=  the major version of the minimum required macOS, e.g. "15" or "10.15"
// Column and build number choices are per-browser preferences, so they live in localStorage instead.
(function () {
  "use strict";

  const COLUMN_STORAGE_KEY = "xr:hidden-columns";
  const BUILDS_STORAGE_KEY = "xr:show-builds";

  const searchField = document.getElementById("filter-text");
  const resultCount = document.getElementById("result-count");
  const pills = Array.from(document.querySelectorAll("[data-filter]"));
  const state = { q: "", scope: "", major: "", macos: "" };

  // ---- Filtering ----

  // The "Same as 27.3 RC 1" badge names another row, so searching for that row shouldn't find this one.
  function searchableText(cell) {
    const copy = cell.cloneNode(true);
    copy.querySelectorAll(".badge--identical").forEach(function (badge) { badge.remove(); });
    return copy.textContent;
  }

  // Search everything else shown in a row except the link columns, whose text is the same in every row.
  const rows = Array.from(document.querySelectorAll("tr.xcode")).map(function (element) {
    const cells = Array.from(element.querySelectorAll(
      "td:not([data-column='download']):not([data-column='notes'])"
    ));
    const text = [element.dataset.search].concat(cells.map(searchableText));
    return {
      element: element,
      scope: element.dataset.scope,
      major: element.dataset.major,
      macos: element.dataset.macos,
      text: text.join("|").replace(/\s+/g, " ").toLowerCase()
    };
  });

  function extractTerms(text) {
    const terms = [];
    for (const match of text.matchAll(/"([^"]*)"|[^\s"]+/g)) {
      const term = match[1] === undefined ? match[0] : match[1];
      if (term.trim().length > 0) { terms.push(term.toLowerCase()); }
    }
    return terms;
  }

  function applyFilter() {
    const terms = extractTerms(state.q);
    let visible = 0;

    rows.forEach(function (row) {
      const show = (state.scope === "" || row.scope === state.scope)
        && (state.major === "" || row.major === state.major)
        && (state.macos === "" || row.macos === state.macos)
        && terms.every(function (term) { return row.text.includes(term); });
      row.element.hidden = !show;
      if (show) { visible += 1; }
    });

    resultCount.textContent = visible + (visible === 1 ? " release" : " releases");

    pills.forEach(function (pill) {
      const active = state[pill.dataset.filter] === pill.dataset.value;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-pressed", String(active));
    });
  }

  function readURL() {
    const params = new URLSearchParams(window.location.search);
    state.q = (params.get("q") || "").trim();
    ["scope", "major", "macos"].forEach(function (name) {
      // Ignore values there is no button for, rather than showing an empty table.
      const value = params.get(name) || "";
      const known = pills.some(function (pill) {
        return pill.dataset.filter === name && pill.dataset.value === value;
      });
      state[name] = known ? value : "";
    });
  }

  // Replace the current history entry, so typing doesn't add an entry per keystroke.
  function writeURL() {
    const url = new URL(window.location);
    Object.keys(state).forEach(function (name) {
      if (state[name] === "") {
        url.searchParams.delete(name);
      } else {
        url.searchParams.set(name, state[name]);
      }
    });
    window.history.replaceState({}, document.title, url);
  }

  searchField.addEventListener("input", function () {
    state.q = searchField.value.trim();
    writeURL();
    applyFilter();
  });

  pills.forEach(function (pill) {
    pill.addEventListener("click", function () {
      state[pill.dataset.filter] = pill.dataset.value;
      writeURL();
      applyFilter();
    });
  });

  readURL();
  searchField.value = state.q;
  applyFilter();

  // If a version is selected, don't hide that fact inside a collapsed section.
  pills.forEach(function (pill) {
    const section = pill.closest("details");
    if (section && pill.dataset.value !== "" && state[pill.dataset.filter] === pill.dataset.value) {
      section.open = true;
    }
  });

  const filterToggle = document.getElementById("filter-toggle");
  const narrowFilters = document.getElementById("narrow-filters");
  filterToggle.addEventListener("click", function () {
    narrowFilters.hidden = !narrowFilters.hidden;
    filterToggle.setAttribute("aria-expanded", String(!narrowFilters.hidden));
  });

  // ---- Columns ----

  const table = document.getElementById("xcodes");
  const columnMenu = document.getElementById("column-menu");
  const columnToggles = Array.from(document.querySelectorAll("[data-column-toggle]"));
  const buildsToggle = document.getElementById("builds-toggle");

  function applyColumns() {
    columnToggles.forEach(function (toggle) {
      table.classList.toggle("hide-" + toggle.dataset.columnToggle, !toggle.checked);
    });
    table.classList.toggle("show-builds", buildsToggle.checked);
  }

  function saveColumns() {
    const hidden = columnToggles
      .filter(function (toggle) { return !toggle.checked; })
      .map(function (toggle) { return toggle.dataset.columnToggle; });
    try {
      localStorage.setItem(COLUMN_STORAGE_KEY, JSON.stringify(hidden));
      localStorage.setItem(BUILDS_STORAGE_KEY, String(buildsToggle.checked));
    } catch (e) {}
  }

  try {
    buildsToggle.checked = localStorage.getItem(BUILDS_STORAGE_KEY) === "true";
    const hidden = JSON.parse(localStorage.getItem(COLUMN_STORAGE_KEY)) || [];
    columnToggles.forEach(function (toggle) {
      toggle.checked = !hidden.includes(toggle.dataset.columnToggle);
    });
  } catch (e) {}
  applyColumns();

  columnToggles.concat(buildsToggle).forEach(function (toggle) {
    toggle.addEventListener("change", function () {
      applyColumns();
      saveColumns();
    });
  });

  document.getElementById("column-reset").addEventListener("click", function () {
    columnToggles.forEach(function (toggle) { toggle.checked = true; });
    buildsToggle.checked = false;
    applyColumns();
    saveColumns();
  });

  document.addEventListener("click", function (event) {
    if (!columnMenu.contains(event.target)) { columnMenu.open = false; }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && columnMenu.open) {
      columnMenu.open = false;
      columnMenu.querySelector("summary").focus();
    }
  });
})();
