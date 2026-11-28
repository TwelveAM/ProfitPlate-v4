// recipes.js – logic for Recipes page
(function () {
  // Guard: only run on recipes.html
  if (!document.getElementById("recipes-list")) return;
  // ======== DOM references ========
  const formWrapper = document.getElementById("recipe-form-wrapper");
  const formTitle = document.getElementById("recipe-form-title");
  const formEl = document.getElementById("recipe-form");
  const nameInput = document.getElementById("recipe-name");
  const portionsInput = document.getElementById("recipe-portions");
  const priceInput = document.getElementById("recipe-price");
  const recipeIdInput = document.getElementById("recipe-id");
  const ingredientsContainer = document.getElementById("ingredients-container");
  const recipesList = document.getElementById("recipes-list");
  const showArchivedToggle = document.getElementById("show-archived-toggle");
  const recipeSearchInput = document.getElementById("recipe-search");
  // Purchases cached for dropdowns & snapshots
  let purchases = [];
  // Settings (currency, locale, behaviour)
  const settings = typeof window.loadSettings === "function" ? window.loadSettings() : {
    currency: "EUR",
    locale: "eu",
    autoRecalc: true,
    showAdvanced: true,
  };
  const autoRecalc = settings.autoRecalc !== false; // default true
  const showAdvanced = settings.showAdvanced !== false; // default true
  // ======== Formatting helpers (match app.js) ========
  function getFormatting() {
    const currency = settings.currency || "EUR";
    const locale = settings.locale === "us" ? "en-US" : "de-DE";
    const symbolMap = { EUR: "€", RON: "lei", USD: "$", GBP: "£" };
    const symbol = symbolMap[currency] || currency;
    return { currency, symbol, locale };
  }
  function formatMoney(value, decimals) {
    const { symbol, locale } = getFormatting();
    const n = Number(value) || 0;
    const formatted = n.toLocaleString(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${formatted} ${symbol}`;
  }
  // ======== Unit helpers (same logic as app.js) ========
  const normalizeUnit = Kitchen.unit;
  // ======== Helper: get store =========
  function getStore() {
    if (!window.ppStore) {
      console.error("ppStore (from app.js) not found.");
      return null;
    }
    return window.ppStore;
  }
  // ======== Ingredient row handling ========
  function buildPurchaseOptions(selectedId) {
    const frag = document.createDocumentFragment();
    const optPlaceholder = document.createElement("option");
    optPlaceholder.value = "";
    optPlaceholder.textContent = ppText("Select ingredient…");
    frag.appendChild(optPlaceholder);
    purchases
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach((p) => {
        const opt = document.createElement("option");
        opt.value = p.id;
        opt.textContent = p.name;
        if (selectedId && selectedId === p.id) opt.selected = true;
        frag.appendChild(opt);
      });
    getStore().getRecipes().filter(r => r.id !== recipeIdInput.value).forEach(recipe => {
      const opt = new Option(ppText("Recipe") + " · " + recipe.name, "recipe:" + recipe.id);
      frag.appendChild(opt);
      opt.selected = selectedId === opt.value;
    });
    return frag;
  }
  function addIngredientRow(existing) {
    const row = document.createElement("div");
    row.className = "recipe-ingredient-row";
    const select = document.createElement("select");
    select.className = "form-select";
    select.appendChild(buildPurchaseOptions(existing ? existing.recipeId ? 'recipe:' + existing.recipeId : existing.purchaseId : null));
    const qtyInput = document.createElement("input");
    qtyInput.type = "number";
    qtyInput.step = "any";
    qtyInput.min = "0.000001";
    qtyInput.required = true;
    select.required = true;
    qtyInput.placeholder = ppText("Quantity");
    qtyInput.value = existing ? existing.quantity : "";
    qtyInput.className = "small-input";
    const unitSelect = document.createElement("select");
    unitSelect.className = "form-select";
    function fillUnits(preferred) {
      const isRecipe = select.value.startsWith("recipe:");
      const item = isRecipe ? getStore().getRecipes().find(r => r.id === select.value.slice(7)) : purchases.find(p => p.id === select.value);
      const base = item ? normalizeUnit(isRecipe ? item.outputUnit || "pcs" : item.unit) : "";
      unitSelect.replaceChildren();
      Object.keys(Kitchen.units).filter(u => Number.isFinite(Kitchen.convert(1, u, base))).forEach(u => unitSelect.add(new Option(u, u)));
      unitSelect.value = [...unitSelect.options].some(o => o.value === normalizeUnit(preferred)) ? normalizeUnit(preferred) : base;
    }
    fillUnits(existing?.unit);
    select.addEventListener("change", () => {
      delete row.dataset.snapshot;
      delete row.dataset.snapshotUnit;
      fillUnits();
    });
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.textContent = ppText("Remove");
    removeBtn.className = "btn-danger remove-btn";
    removeBtn.addEventListener("click", () => {
      row.remove();
    });
    row.appendChild(select);
    row.appendChild(qtyInput);
    row.appendChild(unitSelect);
    row.appendChild(removeBtn);
    if (existing && existing.pricePerUnitSnapshot != null) {
      row.dataset.snapshot = String(existing.pricePerUnitSnapshot);
      row.dataset.snapshotUnit = existing.snapshotUnit || '';
    }
    ingredientsContainer.appendChild(row);
  }
  // Expose globally for button in HTML
  window.addIngredientRow = addIngredientRow;
  // ======== Show / hide form ========
  function clearRecipeForm() {
    if (!formEl) return;
    document.getElementById("output-qty").value = "";
    document.getElementById("output-unit").value = "pcs";
    nameInput.value = "";
    portionsInput.value = "";
    priceInput.value = "";
    recipeIdInput.value = "";
    ingredientsContainer.innerHTML = "";
  }
  function showRecipeForm(editId) {
    clearRecipeForm();
    const store = getStore();
    if (!store) return;
    if (editId) {
      const existing = store.getRecipes().find((r) => r.id === editId);
      if (existing) {
        formTitle.textContent = ppText("Edit recipe");
        recipeIdInput.value = existing.id;
        nameInput.value = existing.name || "";
        portionsInput.value = existing.portions || "";
        if (existing.sellingPrice != null) {
          priceInput.value = existing.sellingPrice;
        }
        document.getElementById("output-qty").value = existing.outputQuantity || "";
        document.getElementById("output-unit").value = existing.outputUnit || "pcs";
        (existing.ingredients || []).forEach((ing) => addIngredientRow(ing));
      } else {
        formTitle.textContent = ppText("recipes_form_title");
        addIngredientRow();
      }
    } else {
      formTitle.textContent = ppText("recipes_form_title");
      addIngredientRow();
    }
    formWrapper.classList.remove("hidden");
    window.scrollTo({ top: formWrapper.offsetTop - 40, behavior: "smooth" });
  }
  function hideRecipeForm() {
    formWrapper.classList.add("hidden");
  }
  window.showRecipeForm = showRecipeForm;
  window.hideRecipeForm = hideRecipeForm;
  // ======== Read form -> recipe object ========
  function readFormToRecipe() {
    const name = nameInput.value.trim();
    const portions = Number(portionsInput.value) || 0;
    const sellingRaw = priceInput.value.trim();
    const sellingPrice = sellingRaw === "" ? null : Number(sellingRaw.replace(",", "."));
    if (!name || !portions) {
      alert(ppText("Check the form"));
      return null;
    }
    const ingRows = Array.from(ingredientsContainer.querySelectorAll(".recipe-ingredient-row"));
    const ingredients = [];
    for (const row of ingRows) {
      const selects = row.getElementsByTagName("select");
      const inputs = row.getElementsByTagName("input");
      const purchaseId = selects[0].value;
      const qty = Number(inputs[0].value);
      const unit = selects[1].value;
      if (!purchaseId || !qty || qty <= 0) continue; // skip incomplete
      const line = purchaseId.startsWith("recipe:") ? {recipeId: purchaseId.slice(7), quantity: qty, unit} : {purchaseId, quantity: qty, unit};
      if (!autoRecalc) {
        const quoted = Kitchen.quote(line, purchases, getStore().getRecipes(), false, new Set());
        line.pricePerUnitSnapshot = row.dataset.snapshot == null ? quoted.price : Number(row.dataset.snapshot);
        line.snapshotUnit = row.dataset.snapshotUnit || quoted.base;
      }
      ingredients.push(line);
    }
    if (!ingredients.length) {
      alert(ppText("Check the form"));
      return null;
    }
    const id = recipeIdInput.value || `r_${Date.now()}`;
    const outputQuantity = Number(document.getElementById("output-qty").value) || null;
    const outputUnit = document.getElementById("output-unit").value;
    if (!outputQuantity && outputUnit !== "pcs") throw Error("Enter the finished quantity");
    return { id, name, portions, sellingPrice, ingredients, outputQuantity, outputUnit, archived: false };
  }
  // ======== Cost calculations & rendering ========
  const production = new Map();
  function printSheet(recipe, rows, portions, withPrices) {
    const w = window.open("", "_blank");
    if (!w) return;
    const doc = w.document;
    doc.documentElement.lang = settings.language || "en";
    doc.title = recipe.name;
    const style = doc.createElement("style");
    style.textContent = "@page{size:A4;margin:16mm} body{font-family:sans-serif}td,th{padding:5px;text-align:left}table{border-collapse:collapse;width:100%}tr{break-inside:avoid}";
    doc.head.appendChild(style);
    function add(tag, value, parent = doc.body) {
      const el = doc.createElement(tag);
      el.textContent = value;
      parent.appendChild(el);
      return el;
    }
    add("h1", recipe.name);
    add("p", ppText("Prepare portions") + ": " + portions);
    const table = add("table", "");
    const head = add("tr", "", table);
    const labels = ["Ingredient","Quantity","Unit"];
    if (withPrices) labels.push("Cost");
    labels.forEach(label => add("th", ppText(label), head));
    const factor = portions / recipe.portions;
    for (const row of rows) {
      const tr = add("tr", "", table);
      add("td", row.name, tr);
      add("td", Number((row.quantity * factor).toPrecision(8)), tr);
      add("td", row.unit, tr);
      if (withPrices) add("td", formatMoney(row.amount * factor, 2), tr);
    }
    if (withPrices) add("p", ppText("Batch cost") + ": " + formatMoney(rows.reduce((sum,row) => sum + row.amount, 0) * factor, 2));
    w.focus();
    w.print();
  }
  // ======== Archive / Unarchive ========
  function toggleArchive(id) {
    const store = getStore();
    if (!store) return;
    const all = store.getRecipes();
    const idx = all.findIndex((r) => r.id === id);
    if (idx === -1) return;
    const existing = all[idx];
    const updated = { ...existing, archived: !existing.archived };
    store.upsertRecipe(updated);
    renderRecipes();
  }
  // ======== Render recipes (with search) ========
  function renderRecipes() {
    const store = getStore();
    if (!store) return;
    let allRecipes = store.getRecipes();

    const showArchived = showArchivedToggle ? showArchivedToggle.checked : false;
    const search = recipeSearchInput ? recipeSearchInput.value.toLowerCase() : "";
    let visible = allRecipes.filter((r) => showArchived || !r.archived);
    if (search) {
      visible = visible.filter((r) => (r.name || "").toLowerCase().includes(search));
    }
    recipesList.innerHTML = "";
    if (!visible.length) {
      const p = document.createElement("p");
      p.className = "text-muted";
      p.textContent = ppText("No recipes found");
      recipesList.appendChild(p);
      return;
    }
    visible.forEach((recipe) => {
      const card = document.createElement("div");
      card.className = "recipe-box";
      const costs = Kitchen.cost(recipe, purchases, allRecipes, autoRecalc);
      const count = production.get(recipe.id) || recipe.portions;
      const factor = count / recipe.portions;
      const header = document.createElement("div");
      header.style.display = "flex";
      header.style.justifyContent = "space-between";
      header.style.alignItems = "center";
      header.style.marginBottom = "10px";
      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "recipe-title";
      title.textContent = recipe.name;
      const meta = document.createElement("div");
      meta.className = "recipe-summary";
      meta.textContent = `${recipe.portions} ${ppText("portions per batch")}`;
      if (recipe.archived) {
        const archivedTag = document.createElement("span");
        archivedTag.textContent = ppText("Archived");
        archivedTag.style.fontSize = "11px";
        archivedTag.style.color = "#aa2e25";
        archivedTag.style.marginLeft = "8px";
        archivedTag.style.textTransform = "uppercase";
        archivedTag.style.letterSpacing = "0.08em";
        meta.appendChild(archivedTag);
      }
      left.appendChild(title);
      left.appendChild(meta);
      const right = document.createElement("div");
      right.style.display = "flex";
      right.style.alignItems = "center";
      right.style.gap = "8px";
      const badge = document.createElement("span");
      badge.className = "recipe-cost-badge";
      badge.style.padding = "6px 12px";
      badge.style.borderRadius = "999px";
      badge.style.background = "#e3f5eb";
      badge.style.color = "#0b6e46";
      badge.style.fontSize = "14px";
      badge.textContent = formatMoney(costs.portion, 2) + " /" + ppText("portion");
      const archiveBtn = document.createElement("button");
      archiveBtn.type = "button";
      archiveBtn.className = "btn-secondary";
      archiveBtn.textContent = ppText(recipe.archived ? "Unarchive" : "Archive");
      archiveBtn.addEventListener("click", () => toggleArchive(recipe.id));
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-secondary";
      editBtn.textContent = ppText("Edit");
      editBtn.addEventListener("click", () => showRecipeForm(recipe.id));
      right.appendChild(badge);
      right.appendChild(archiveBtn);
      right.appendChild(editBtn);
      header.appendChild(left);
      header.appendChild(right);
      card.appendChild(header);
      const summary = document.createElement("div");
      summary.className = "recipe-summary";
      const info = [];
      if (recipe.sellingPrice > 0) {
        info.push(ppText("Selling price") + " " + formatMoney(recipe.sellingPrice, 2));
        info.push(ppText("Food cost") + " " + (100 * costs.portion / recipe.sellingPrice).toFixed(1) + "%");
        if (showAdvanced) info.push(ppText("Margin after ingredients") + " " + formatMoney(recipe.sellingPrice - costs.portion, 2));
      }
      if (showAdvanced) info.push(ppText("Target price") + " (" + (settings.target || 30) + "%) " + formatMoney(costs.portion * 100 / (settings.target || 30), 2));
      summary.textContent = info.join(" · ");
      card.appendChild(summary);

      // Production quantities apply only to this preview and its print sheets.
      const scaleContainer = document.createElement("div");
      scaleContainer.className = "recipe-scale";
      scaleContainer.style.marginTop = "6px";
      const scaleLabel = document.createElement("label");
      scaleLabel.textContent = ppText("Prepare portions");
      scaleLabel.style.marginRight = "4px";
      const scaleInput = document.createElement("input");
      scaleInput.type = "number";
      scaleInput.min = "1";
      scaleInput.step = "1";
      scaleInput.value = count;
      scaleInput.style.width = "60px";
      scaleInput.addEventListener("change", () => {
        const newVal = Number(scaleInput.value);
        if (!Number.isSafeInteger(newVal) || newVal < 1) { scaleInput.value = count; return; }
        production.set(recipe.id, newVal);
        renderRecipes();
      });
      scaleContainer.appendChild(scaleLabel);
      scaleContainer.appendChild(scaleInput);
      card.appendChild(scaleContainer);
      const details = document.createElement("details");
      const caption = document.createElement("summary");
      caption.textContent = ppText("View calculation");
      details.appendChild(caption);
      const batch = document.createElement("p");
      batch.textContent = ppText("Batch cost") + ": " + formatMoney(costs.total * factor, 2);
      details.appendChild(batch);
      const table = document.createElement("table");
      const heading = table.createTHead().insertRow();
      ["Ingredient", "Quantity", "Unit", "Price/unit", "Cost"].forEach(label => {
        const th = document.createElement("th");
        th.textContent = ppText(label);
        heading.appendChild(th);
      });
      const body = table.createTBody();
      costs.rows.forEach(row => {
        const tr = body.insertRow();
        [row.name, Number((row.quantity * factor).toPrecision(8)), row.unit, formatMoney(row.price, 4) + "/" + row.base, formatMoney(row.amount * factor, 2)].forEach(value => tr.insertCell().textContent = value);
      });
      details.appendChild(table);
      for (const [label, prices] of [["Production sheet", false], ["Cost sheet", true]]) {
        const btn = document.createElement("button");
        btn.className = "btn-secondary";
        btn.textContent = ppText(label);
        btn.onclick = () => printSheet(recipe, costs.rows, count, prices);
        details.appendChild(btn);
      }
      card.appendChild(details);
      recipesList.appendChild(card);
    });
  }
  // ======== Form submit ========
  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const store = getStore();
    if (!store) return;
    try {
    let recipe = readFormToRecipe();
    if (!recipe) return;
    // Preserve archived flag when editing
    const existingId = recipe.id;
    const existing = store.getRecipes().find((r) => r.id === existingId);
    if (existing && existing.archived) {
      recipe.archived = true;
    }
    store.upsertRecipe(recipe);
    hideRecipeForm();
    renderRecipes();
    } catch (error) { alert(ppText(error.message)); }
  });
  // ======== Init ========
  function initRecipesPage() {
    const store = getStore();
    if (!store) return;
    purchases = store.getPurchases();
    if (showArchivedToggle) {
      showArchivedToggle.addEventListener("change", renderRecipes);
    }
    if (recipeSearchInput) {
      recipeSearchInput.addEventListener("input", renderRecipes);
    }
    // ESC closes recipe form
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!formWrapper.classList.contains("hidden")) {
          hideRecipeForm();
        }
      }
    });
    renderRecipes();
  }
  document.addEventListener("DOMContentLoaded", initRecipesPage);
})();