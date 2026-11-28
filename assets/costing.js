/* Shared costing rules. Quantities in recipes are usable quantities. */
const Kitchen = (() => {
  const units = {kg: ["mass", 1000], g: ["mass", 1], l: ["volume", 1000], ml: ["volume", 1], pcs: ["count", 1], box: ["box", 1], tray: ["tray", 1]};
  const unit = value => String(value || "").toLowerCase().replace(/^gr$/, "g");
  const positive = value => Number.isFinite(value) && value > 0;
  function convert(quantity, from, to) {
    const a = units[unit(from)], b = units[unit(to)];
    return Array.isArray(a) && Array.isArray(b) && a[0] === b[0] ? quantity * a[1] / b[1] : NaN;
  }
  function source(line, purchases, recipes) {
    return line.recipeId ? recipes.find(r => r.id === line.recipeId) : purchases.find(p => p.id === line.purchaseId);
  }
  function quote(line, purchases, recipes, live, path) {
    const item = source(line, purchases, recipes);
    if (!item) throw Error("Missing ingredient");
    const base = line.recipeId ? item.outputUnit || "pcs" : item.unit;
    const effective = line.recipeId
      ? cost(item, purchases, recipes, live, path).total / (item.outputQuantity || item.portions)
      : item.pricePerUnit / ((item.yieldPercent ?? 100) / 100);
    const fixed = !live && line.pricePerUnitSnapshot != null;
    const quantity = convert(line.quantity, line.unit, fixed ? line.snapshotUnit || base : base);
    const price = fixed ? line.pricePerUnitSnapshot : effective;
    if (!Number.isFinite(quantity * price)) throw Error("Incompatible units");
    return {name: item.name, quantity: line.quantity, unit: unit(line.unit), price, base: fixed ? line.snapshotUnit || base : base, amount: quantity * price, item};
  }
  function cost(recipe, purchases, recipes, live = true, path = new Set()) {
    if (path.has(recipe.id)) throw Error("Circular recipe");
    const next = new Set(path).add(recipe.id);
    const rows = recipe.ingredients.map(line => quote(line, purchases, recipes, live, next));
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    return {rows, total, portion: total / recipe.portions};
  }
  function validate(data) {
    if (!data || !Array.isArray(data.purchases) || !Array.isArray(data.recipes)) throw Error("Invalid backup");
    for (const list of [data.purchases, data.recipes]) {
      const ids = new Set();
      for (const item of list) {
        if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) || typeof item.name !== "string" || !item.name.trim()) throw Error("Invalid record");
        ids.add(item.id);
      }
    }
    for (const p of data.purchases) {
      if (!Object.hasOwn(units, unit(p.unit)) || !Number.isFinite(p.pricePerUnit) || p.pricePerUnit < 0 || !positive(p.yieldPercent ?? 100) || (p.yieldPercent ?? 100) > 100) throw Error("Invalid ingredient");
      if (p.priceHistory != null && (!Array.isArray(p.priceHistory) || p.priceHistory.some(h => !h || !Number.isFinite(h.pricePerUnit) || h.pricePerUnit < 0 || !Number.isFinite(Date.parse(h.date))))) throw Error("Invalid history");
    }
    for (const r of data.recipes) {
      if (!positive(r.portions) || !Array.isArray(r.ingredients) || !r.ingredients.length || r.ingredients.some(l => !l || !positive(l.quantity) || Boolean(l.recipeId) === Boolean(l.purchaseId) || (l.pricePerUnitSnapshot != null && (!Number.isFinite(l.pricePerUnitSnapshot) || l.pricePerUnitSnapshot < 0)))) throw Error("Invalid recipe");
      if (!positive(r.outputQuantity ?? r.portions) || !Object.hasOwn(units, unit(r.outputUnit || "pcs")) || (r.sellingPrice != null && (!Number.isFinite(r.sellingPrice) || r.sellingPrice < 0))) throw Error("Invalid recipe");
      cost(r, data.purchases, data.recipes);
      cost(r, data.purchases, data.recipes, false);
    }
  }
  return {unit, units, convert, quote, cost, validate};
})();