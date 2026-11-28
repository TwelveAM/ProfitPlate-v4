// app.js – Tiny brain for ProfitPlate v2
// - Shared storage (purchases, recipes, settings)
// - Purchases page behaviour (form, pack helper, table render, filters)
// - Settings helpers
// - Exposes window.ppStore for recipes.js
(function () {
  // ===========================
  // Storage helpers
  // ===========================
  const workspaceKey = "profitplate.v4";
  const demoKey = workspaceKey + ".example";
  const exampleMode = sessionStorage.getItem(demoKey + ".active") === "1";
  const storage = exampleMode ? sessionStorage : localStorage;
  const stateKey = exampleMode ? demoKey : workspaceKey;
  const initial = JSON.parse(storage.getItem(stateKey) || "{}");
  let purchases = initial.purchases || [];
  let recipes = initial.recipes || [];
  let settings = initial.settings || {};
  function persist(nextPurchases = purchases, nextRecipes = recipes, nextSettings = settings) {
    storage.setItem(stateKey, JSON.stringify({purchases: nextPurchases, recipes: nextRecipes, settings: nextSettings}));
    purchases = nextPurchases;
    recipes = nextRecipes;
    settings = nextSettings;
  }
  window.addEventListener("storage", event => {
    if (event.key === stateKey) window.location.reload();
  });
  function seedDemoData() {
    const now = new Date().toISOString();
    const demoPurchases = [
      {
        id: "p_demo_1",
        name: "Butter 82% (Demo)",
        category: "Dairy & Eggs",
        subtype: "Butter",
        supplier: "Metro",
        unit: "kg",
        pricePerUnit: 12.5,
        updatedAt: now,
        isDemo: true,
        priceHistory: [],
      },
      {
        id: "p_demo_2",
        name: "Spaghetti No.5 (Demo)",
        category: "Dry Goods",
        subtype: "Pasta",
        supplier: "Local Dist.",
        unit: "kg",
        pricePerUnit: 2.2,
        updatedAt: now,
        isDemo: true,
        priceHistory: [],
      },
      {
        id: "p_demo_3",
        name: "Pancetta Cured (Demo)",
        category: "Meat & Fish",
        subtype: "Cured",
        supplier: "Butcher",
        unit: "kg",
        pricePerUnit: 18.0,
        updatedAt: now,
        isDemo: true,
        priceHistory: [],
      },
      {
        id: "p_demo_4",
        name: "Eggs (Large) (Demo)",
        category: "Dairy & Eggs",
        subtype: "Eggs",
        supplier: "Farm",
        unit: "pcs",
        pricePerUnit: 0.35,
        updatedAt: now,
        isDemo: true,
        priceHistory: [],
      },
    ];
    const demoRecipes = [
      {
        id: "r_demo_1",
        name: "Carbonara (Demo)",
        portions: 4,
        sellingPrice: 14.0,
        archived: false,
        isDemo: true,
        ingredients: [
          { purchaseId: "p_demo_2", quantity: 0.5, unit: "kg" }, // 500g pasta
          { purchaseId: "p_demo_3", quantity: 0.2, unit: "kg" }, // 200g pancetta
          { purchaseId: "p_demo_4", quantity: 5, unit: "pcs" }, // 5 eggs
          { purchaseId: "p_demo_1", quantity: 0.05, unit: "kg" }, // 50g butter
        ],
      },
    ];
    persist(demoPurchases, demoRecipes);
  }
  function loadSettings() {
    return { ...settings };
  }
  function saveSettings(next) {
    const updated = {...settings, ...next};
    let nextRecipes = recipes;
    if (updated.autoRecalc === false && settings.autoRecalc !== false) {
      nextRecipes = recipes.map(recipe => ({...recipe, ingredients: recipe.ingredients.map(line => {
        const row = Kitchen.quote(line, purchases, recipes, true, new Set([recipe.id]));
        return {...line, pricePerUnitSnapshot: row.price, snapshotUnit: row.base};
      })}));
    }
    persist(purchases, nextRecipes, updated);
    return { ...settings };
  }
  window.loadSettings = loadSettings;
  window.saveSettings = saveSettings;

  // ===========================
  // Import / Export helpers
  // ===========================
  /**
   * Export all purchases and recipes to a JSON file. The resulting file
   * contains two top‑level arrays: `purchases` and `recipes`. A download
   * link is created on the fly and triggered automatically.
   */
  window.exportData = function exportData() {
    try {
      const store = window.ppStore;
      if (!store) return;
      const data = {
        version: 4,
        settings: loadSettings(),
        purchases: store.getPurchases(),
        recipes: store.getRecipes(),
      };
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "profitplate-data.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ProfitPlate export failed", err);
      alert(ppText("Export failed"));
    }
  };

  /**
   * Import purchases and recipes from a JSON file. The file should
   * have the same structure as produced by exportData(). Existing data
   * will be deleted before importing. A confirmation prompt is
   * displayed before overwriting user data. After import, the page
   * reloads to show the new data.
   * @param {File} file
   */
  window.importData = function importData(file) {
    if (!file) return;
    if (!window.ppStore || !window.ppStore.nukeUserData) {
      alert(ppText("Invalid backup"));
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || typeof parsed !== "object") throw new Error();
        const { purchases: importedPurchases, recipes: importedRecipes } = parsed;
        if (!Array.isArray(importedPurchases) || !Array.isArray(importedRecipes)) {
          throw new Error();
        }
        Kitchen.validate(parsed);
        if (parsed.version != null && parsed.version !== 4) throw Error("Unsupported version");
        if (parsed.settings != null && (typeof parsed.settings !== "object" || Array.isArray(parsed.settings))) throw Error("Invalid settings");
        const options = parsed.settings || settings;
        if (options.target != null && !(Number.isFinite(options.target) && options.target > 0 && options.target <= 100)) throw Error("Invalid settings");
        if (options.currency != null && !/^[A-Z]{3}$/.test(options.currency)) throw Error("Invalid settings");
        if (options.language != null && !["en","ro","fr","it","es"].includes(options.language)) throw Error("Invalid settings");
        if (!confirm(ppText("Replace current data?"))) {
          return;
        }
        persist(importedPurchases, importedRecipes, parsed.settings || settings);
        alert(ppText("Backup restored"));
        window.location.reload();
      } catch (e) {
        console.error("ProfitPlate import failed", e);
        alert(ppText("Invalid backup"));
      }
    };
    reader.readAsText(file);
  };
  // ===========================
  // Shared unit helpers
  // ===========================
  const convertQty = Kitchen.convert;
  const ppStore = {
    // Purchases
    getPurchases() {
      return purchases.slice();
    },
    upsertPurchase(purchase) {
      // central place to maintain history + timestamps
      const nowIso = new Date().toISOString();
      const idx = purchases.findIndex((p) => p.id === purchase.id);
      const existing = idx !== -1 ? purchases[idx] : null;
      const id = purchase.id || (existing && existing.id) || "p_" + Date.now();
      const createdAt = (existing && existing.createdAt) || purchase.createdAt || nowIso;
      const numericPrice = Number(String(purchase.pricePerUnit || "").replace(",", ".")) || 0;
      // Start from existing history if present
      let history = existing && Array.isArray(existing.priceHistory) ? existing.priceHistory.slice() : [];
      let lastRecorded = history.length > 0 ? Number(history[history.length - 1].pricePerUnit) : null;
      if (!history.length && existing && existing.pricePerUnit > 0) {
        // Seed with existing stored price
        history.push({
          date: existing.updatedAt || existing.createdAt || nowIso,
          pricePerUnit: Number(existing.pricePerUnit) || 0,
        });
        lastRecorded = history[history.length - 1].pricePerUnit;
      }
      // If price changed, append new history record
      if (numericPrice > 0 && (lastRecorded === null || !Number.isFinite(lastRecorded) || numericPrice !== lastRecorded)) {
        history.push({ date: nowIso, pricePerUnit: numericPrice });
      }
      // If still no history but we have a price (new item), seed entry
      if (!history.length && numericPrice > 0) {
        history.push({ date: nowIso, pricePerUnit: numericPrice });
      }
      // Keep only last 10
      if (history.length > 10) {
        history = history.slice(history.length - 10);
      }
      const merged = {
        ...(existing || {}),
        ...purchase,
        id,
        createdAt,
        updatedAt: nowIso,
        pricePerUnit: numericPrice,
        priceHistory: history,
      };
      // If user edits a demo item, it's no longer a demo item
      if (merged.isDemo) delete merged.isDemo;
      const next = purchases.filter(p => p.id !== id).concat(merged);
      Kitchen.validate({purchases: next, recipes});
      persist(next);
    },
    // Recipes
    getRecipes() {
      return recipes.slice();
    },
    upsertRecipe(recipe) {
      // If user edits a demo recipe, it's no longer demo
      if (recipe.isDemo) delete recipe.isDemo;
      const next = recipes.filter(r => r.id !== recipe.id).concat(recipe);
      Kitchen.validate({purchases, recipes: next});
      persist(purchases, next);
    },
    // --- DATA MANAGEMENT ---
    removeDemoData() {
      // Filter out anything marked isDemo
      const keptRecipes = recipes.filter(r => !r.isDemo);
      const required = new Set(keptRecipes.flatMap(r => r.ingredients.map(l => l.purchaseId)));
      const neededRecipes = new Set();
      function retain(r) {
        if (!r || neededRecipes.has(r.id)) return;
        neededRecipes.add(r.id);
        for (const l of r.ingredients) {
          if (l.recipeId) retain(recipes.find(s => s.id === l.recipeId));
          else required.add(l.purchaseId);
        }
      }
      keptRecipes.forEach(retain);
      persist(purchases.filter(p => !p.isDemo || required.has(p.id)), recipes.filter(r => neededRecipes.has(r.id)));
      return { pCount: purchases.length, rCount: recipes.length };
    },
    nukeUserData() {
      // Keep settings, kill data
      persist([], []);
    },
  };
  window.ppStore = ppStore;

  // ===========================
  // Guided tour demo loader
  // ===========================
  /**
   * Load sample data for the guided tour. If there are no existing purchases or
   * recipes, seed the same demo data used on first run. This enables users to
   * see how Purchases and Recipes pages look without adding everything by hand.
   */
  if (exampleMode && !storage.getItem(demoKey)) {
    settings = JSON.parse(localStorage.getItem(workspaceKey) || "{}").settings || {};
    seedDemoData();
  }
  window.ppExample = {
    active: exampleMode,
    open() {
      sessionStorage.removeItem(demoKey);
      sessionStorage.removeItem("pp4_tour_steps");
      sessionStorage.setItem(demoKey + ".active", "1");
      location.assign("recipes.html");
    },
    close() {
      sessionStorage.removeItem(demoKey + ".active");
      sessionStorage.removeItem(demoKey);
      sessionStorage.removeItem("pp4_tour_steps");
      location.assign("index.html?home");
    }
  };
  // ===========================
  // Purchases page behaviour
  // ===========================
  function initPurchasesPage() {
    const tableBody = document.getElementById("purchase-table");
    if (!tableBody) return; // not on purchases.html
    const addFormWrapper = document.getElementById("add-item-form");
    const purchaseForm = document.getElementById("purchase-form");
    const recentList = document.getElementById("recent-list");
    const searchInput = document.getElementById("search-input");
    const categoryFilter = document.getElementById("category-filter");
    const nameInput = document.getElementById("item-name");
    const categoryInput = document.getElementById("item-category");
    const subtypeInput = document.getElementById("item-subtype");
    const supplierInput = document.getElementById("item-supplier");
    const invoiceNumberInput = document.getElementById("item-invoice-number");
    const invoiceDateInput = document.getElementById("item-invoice-date");
    const unitInput = document.getElementById("item-unit");
    const priceInput = document.getElementById("item-price");
    const notesInput = document.getElementById("item-notes");
    const packQtyInput = document.getElementById("pack-qty");
    const packUnitSelect = document.getElementById("pack-unit");
    const packPriceInput = document.getElementById("pack-price");
    const historyBlock = document.getElementById("price-history-block");
    const historyBody = document.getElementById("price-history-body");
    let editingId = null;
    // Category -> subtype options
    const categorySubtypes = {
      "Meat & Fish": ["Fresh", "Frozen", "Smoked", "Raw", "Cured", "Seafood"],
      "Dairy & Eggs": ["Milk / Cream", "Butter", "Cheese", "Eggs"],
      "Vegetables & Fruit": ["Fresh", "Frozen", "Dried", "Canned"],
      "Dry Goods": ["Pasta", "Flour", "Sugar", "Rice", "Legumes"],
      "Spices & Condiments": ["Spices", "Oils", "Vinegars", "Sauces"],
      Other: [],
    };
    function populateSubtypeSelect(category) {
      const list = categorySubtypes[category] || [];
      subtypeInput.innerHTML = "";
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = ppText(list.length ? "Select…" : "No sub-type");
      subtypeInput.appendChild(placeholder);
      list.forEach((st) => {
        const opt = document.createElement("option");
        opt.value = st;
        opt.textContent = ppText(st);
        subtypeInput.appendChild(opt);
      });
    }
    if (categoryInput) {
      categoryInput.addEventListener("change", function (e) {
        populateSubtypeSelect(e.target.value);
      });
    }
    // Toggle form visibility
    function toggleAddForm() {
      if (!addFormWrapper || !purchaseForm) return;
      const isHidden = addFormWrapper.classList.contains("hidden");
      if (isHidden) {
        addFormWrapper.classList.remove("hidden");
        if (historyBlock) historyBlock.classList.add("hidden");
        editingId = null;
        purchaseForm.reset();
        window.scrollTo({ top: addFormWrapper.offsetTop - 40, behavior: "smooth" });
      } else {
        addFormWrapper.classList.add("hidden");
        editingId = null;
        purchaseForm.reset();
        if (historyBlock) historyBlock.classList.add("hidden");
      }
    }
    window.toggleAddForm = toggleAddForm;
    // Pack helper function
    function fillPriceFromPack() {
      const baseUnit = unitInput.value;
      const packQty = Number(String(packQtyInput.value || "").replace(",", ".")) || 0;
      const packUnit = packUnitSelect.value;
      const packPrice = Number(String(packPriceInput.value || "").replace(",", ".")) || 0;
      if (!baseUnit || !packUnit || packQty <= 0 || packPrice <= 0) {
        alert(ppText("Check the form"));
        return;
      }
      const qtyInBase = convertQty(packQty, packUnit, baseUnit);
      if (!qtyInBase || qtyInBase <= 0) {
        alert(ppText("Incompatible units"));
        return;
      }
      const perUnit = packPrice / qtyInBase;
      priceInput.value = perUnit.toFixed(4);
    }
    window.fillPriceFromPack = fillPriceFromPack;
    // Helpers
    function formatDate(dateStr) {
      if (!dateStr) return "";
      const d = new Date(dateStr);
      if (isNaN(d)) return dateStr;
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = d.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    }
    function getSafePrice(item) {
      const p = Number(item.pricePerUnit);
      if (!Number.isFinite(p) || p <= 0) return 0;
      return p;
    }
    // Render "Recently updated"
    function renderRecent(savedId, message) {
      if (!recentList) return;
      recentList.innerHTML = "";
      if (!purchases.length) {
        const p = document.createElement("p");
        p.className = "text-muted";
        p.textContent = ppText("No items yet. Add your first ingredient above.");
        recentList.appendChild(p);
        return;
      }
      const latest = purchases
        .slice()
        .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
        .slice(0, 3);
      latest.forEach((item) => {
        const card = document.createElement("div");
        card.className = "card-updated";
        const price = getSafePrice(item);
        const priceLabel = price > 0 ? `${price.toFixed(4)} ${settings.currency || "EUR"}/ ${item.unit || ""}` : "-";
        const title = document.createElement("div");
        title.className = "card-updated-title";
        title.textContent = `${item.name} – ${priceLabel}`;
        const meta = document.createElement("small");
        const catPart = ppText(item.category || "");
        const subPart = item.subtype ? ` (${ppText(item.subtype)})` : "";
        const supPart = item.supplier ? ` • ${ppText("Supplier")}: ${item.supplier}` : "";
        meta.textContent = `${ppText("Updated")} ${formatDate(item.updatedAt)} • ${catPart}${subPart}${supPart}`;
        if (item.isDemo) {
          const demoTag = document.createElement("span");
          demoTag.textContent = " (Demo)";
          demoTag.style.color = "#888";
          title.appendChild(demoTag);
        }
        card.appendChild(title);
        card.appendChild(meta);
        if (item.id === savedId) {
          const status = document.createElement("div");
          status.setAttribute("role", "status");
          status.textContent = message;
          card.appendChild(status);
        }
        recentList.appendChild(card);
      });
    }
    // Render price history table
    function renderPriceHistory(item) {
      if (!historyBlock || !historyBody) return;
      historyBody.innerHTML = "";
      if (!item || !Array.isArray(item.priceHistory) || !item.priceHistory.length) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 2;
        td.textContent = ppText("No price history yet.");
        tr.appendChild(td);
        historyBody.appendChild(tr);
        historyBlock.classList.remove("hidden");
        return;
      }
      const sorted = item.priceHistory
        .slice()
        .sort((a, b) => new Date(b.date) - new Date(a.date)) // newest first
        .slice(0, 10);
      sorted.forEach((entry) => {
        const tr = document.createElement("tr");
        const tdDate = document.createElement("td");
        tdDate.textContent = formatDate(entry.date);
        const tdPrice = document.createElement("td");
        const val = Number(entry.pricePerUnit) || 0;
        tdPrice.textContent = val.toFixed(4) + " "+ (settings.currency || "EUR") +"/ " + (item.unit || "");
        tr.appendChild(tdDate);
        tr.appendChild(tdPrice);
        historyBody.appendChild(tr);
      });
      historyBlock.classList.remove("hidden");
    }
    // Render main table with search + category filter
    function renderTable() {
      const q = (searchInput ? searchInput.value : "").toLowerCase();
      const cat = categoryFilter ? categoryFilter.value : "";
      tableBody.innerHTML = "";
      purchases
        .slice()
        .filter((p) => {
          if (cat && p.category !== cat) return false;
          if (!q) return true;
          const haystack = [p.name || "", p.category || "", p.subtype || "", p.supplier || "", p.invoiceNumber || ""].join(" ").toLowerCase();
          return haystack.includes(q);
        })
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((item) => {
          const tr = document.createElement("tr");
          function addCell(text) {
            const td = document.createElement("td");
            td.textContent = text;
            tr.appendChild(td);
          }
          const price = getSafePrice(item);
          const priceLabel = price > 0 ? `${price.toFixed(4)} ${settings.currency || "EUR"}/ ${item.unit || ""}` : "-";
          let displayName = item.name || "";
          if (item.isDemo) displayName += " (Demo)";
          addCell(displayName);
          addCell(ppText(item.category || ""));
          addCell(ppText(item.subtype || ""));
          addCell(item.supplier || "");
          addCell(item.invoiceNumber || "");
          addCell(item.unit || "");
          addCell(priceLabel);
          addCell(formatDate(item.updatedAt));
          const actionsTd = document.createElement("td");
          const btn = document.createElement("button");
          btn.type = "button";
          btn.textContent = ppText("Edit");
          btn.dataset.edit = item.id;
          btn.className = "btn-secondary small";
          actionsTd.appendChild(btn);
          tr.appendChild(actionsTd);
          tableBody.appendChild(tr);
        });
    }
    // Initial render
    renderRecent();
    renderTable();
    // Search + category filter listeners
    if (searchInput) {
      searchInput.addEventListener("input", renderTable);
    }
    if (categoryFilter) {
      categoryFilter.addEventListener("change", renderTable);
    }
    // Edit click
    tableBody.addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-edit]");
      if (!btn) return;
      const id = btn.dataset.edit;
      const item = purchases.find((p) => p.id === id);
      if (!item) return;
      editingId = id;
      nameInput.value = item.name || "";
      categoryInput.value = item.category || "";
      populateSubtypeSelect(item.category || "");
      subtypeInput.value = item.subtype || "";
      supplierInput.value = item.supplier || "";
      invoiceNumberInput.value = item.invoiceNumber || "";
      invoiceDateInput.value = item.invoiceDate || "";
      document.getElementById("item-yield").value = item.yieldPercent ?? 100;
      unitInput.value = item.unit || "";
      const price = getSafePrice(item);
      priceInput.value = price > 0 ? price.toFixed(4) : "";
      notesInput.value = item.notes || "";
      addFormWrapper.classList.remove("hidden");
      renderPriceHistory(item);
      window.scrollTo({ top: addFormWrapper.offsetTop - 40, behavior: "smooth" });
    });
    // Submit form
    purchaseForm.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = nameInput.value.trim();
      const category = categoryInput.value;
      const subtype = subtypeInput.value;
      const supplier = supplierInput.value.trim();
      const invoiceNumber = invoiceNumberInput.value.trim();
      const invoiceDate = invoiceDateInput.value || null;
      const unit = unitInput.value;
      const price = Number(String(priceInput.value || "").replace(",", ".")) || 0;
      const notes = notesInput.value.trim();
      if (!name) {
        alert(ppText("Check the form"));
        return;
      }
      if (!category) {
        alert(ppText("Check the form"));
        return;
      }
      if (!unit) {
        alert(ppText("Check the form"));
        return;
      }
      if (!price || price <= 0) {
        alert(ppText("Check the form"));
        return;
      }
      const now = new Date().toISOString();
      let id = editingId;
      if (!id) {
        id = "p_" + Date.now();
      }
      const existing = purchases.find((p) => p.id === id);
      const createdAt = existing ? existing.createdAt : now;
      const obj = {
        id,
        name,
        category,
        subtype,
        supplier,
        invoiceNumber,
        invoiceDate,
        unit,
        yieldPercent: Number(document.getElementById('item-yield').value),
        pricePerUnit: price,
        notes,
        createdAt,
        updatedAt: now,
        // priceHistory will be handled/merged inside ppStore.upsertPurchase
      };
      // Persist through store
      const before = purchases.slice();
      try { ppStore.upsertPurchase(obj); } catch (error) { alert(ppText(error.message)); return; }
      const parts = [ppText("Saved")];
      if (existing) {
        const money = new Intl.NumberFormat(settings.locale === "us" ? "en-US" : (settings.language === "en" || !settings.language ? "de-DE" : settings.language), {
          style: "currency", currency: settings.currency || "EUR",
          signDisplay: "always", minimumFractionDigits: 2, maximumFractionDigits: 4
        });
        const changes = [];
        for (const recipe of recipes.filter(recipe => !recipe.archived)) {
          const previous = Kitchen.cost(recipe, before, recipes).portion;
          const current = Kitchen.cost(recipe, purchases, recipes).portion;
          const delta = current - previous;
          if (Math.abs(delta) >= 0.00005) changes.push(recipe.name + " " + money.format(delta));
        }
        if (changes.length) {
          parts.push(ppText("Current cost change per portion") + ": " + changes.join(" · "));
        } else if (existing.pricePerUnit !== price || existing.unit !== unit || (existing.yieldPercent ?? 100) !== obj.yieldPercent) {
          parts.push(ppText("No visible change per portion in active recipes."));
        }
      }
      editingId = null;
      purchaseForm.reset();
      addFormWrapper.classList.add("hidden");
      if (historyBlock) historyBlock.classList.add("hidden");
      renderRecent(id, parts.join(" · "));
      renderTable();
    });
  }
  // ===========================
  // Init on DOMContentLoaded
  // ===========================
  document.addEventListener("DOMContentLoaded", function () {
    initPurchasesPage();
  });
})();