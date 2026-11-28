/* Worksheet quantities use the same unit conversions as recipe costing. */
(function () {
  const T = window.ppText;
  const settings = loadSettings();
  const locale = settings.language || "en";
  const quantity = value => value.toLocaleString(locale, {maximumFractionDigits: 4});
  const money = value => value.toLocaleString(locale, {
    style: "currency", currency: settings.currency || "EUR", minimumFractionDigits: 2, maximumFractionDigits: 4
  });
  function el(parent, tag, text) {
    const node = parent.ownerDocument.createElement(tag);
    if (text != null) node.textContent = text;
    parent.appendChild(node);
    return node;
  }
  function field(parent, title, tag, value) {
    const label = el(parent, "label", T(title) + " ");
    const input = el(label, tag);
    input.setAttribute("aria-label", T(title));
    if (value != null) input.value = value;
    return input;
  }
  function number(parent, title, value, min = 0.000001) {
    const input = field(parent, title, "input");
    Object.assign(input, {type:"number", step:"any", min, value, required:true, className:"small-input"});
    return input;
  }
  function select(parent, title, options) {
    const control = field(parent, title, "select");
    options.forEach(([value, label]) => control.add(new Option(label, value)));
    return control;
  }
  function button(parent, title, action) {
    const b = el(parent, "button", T(title));
    b.type = "button";
    b.className = "btn-secondary";
    b.onclick = action;
    return b;
  }
  function table(parent, labels, rows) {
    const t = el(parent, "table");
    const tr = t.createTHead().insertRow();
    labels.forEach(label => el(tr, "th", T(label)));
    const body = t.createTBody();
    rows.forEach(row => {
      const tr = body.insertRow();
      row.forEach(value => el(tr, "td", value));
    });
  }
  function run(form, title, compute) {
    const submit = el(form, "button", T(title));
    submit.type = "submit";
    submit.className = "btn-primary";
    const out = el(form, "div");
    out.setAttribute("aria-live","polite");
    form.oninput = () => out.replaceChildren();
    form.onsubmit = e => {
      e.preventDefault();
      out.replaceChildren();
      try { compute(out); } catch (error) { out.textContent = T(error.message); }
    };
    return out;
  }
  const unitOptions = ["g","kg","ml","l","pcs"].map(u => [u,u]);
  function offers(form) {
    const list = el(form,"div");
    const rows = new Map();
    function add() {
      const row = el(list,"fieldset");
      el(row,"legend",T("Offer"));
      const supplier = field(row,"Supplier","input");
      supplier.required = true;
      const pack = number(row,"Pack quantity",1);
      const unit = select(row,"Unit",unitOptions);
      unit.value = "kg";
      const price = number(row,"Pack price","");
      const yieldPct = number(row,"Usable yield (%)",100);
      yieldPct.max = 100;
      button(row,"Remove",() => {
        if (rows.size <= 2) return;
        rows.delete(row); row.remove(); refresh(); out.replaceChildren();
      });
      rows.set(row,{supplier,pack,unit,price,yieldPct});
      refresh();
    }
    function refresh() {
      for (const row of rows.keys()) row.querySelector("button").disabled = rows.size <= 2;
    }
    add(); add();
    button(form,"Add offer",() => { add(); out.replaceChildren(); });
    const size = number(form,"Portion quantity",180);
    const unit = select(form,"Unit",unitOptions);
    const out = run(form,"Compare",result => {
      const base = ({g:"kg",ml:"l"})[unit.value] || unit.value;
      const ranked = Array.from(rows.values(), row => {
        const usable = Kitchen.convert(row.pack.valueAsNumber,row.unit.value,base) * row.yieldPct.valueAsNumber / 100;
        if (!Number.isFinite(usable)) throw Error("Incompatible units");
        const rate = row.price.valueAsNumber / usable;
        return {name:row.supplier.value,rate,cost:rate * Kitchen.convert(size.valueAsNumber,unit.value,base)};
      }).sort((a,b) => a.cost - b.cost);
      table(result,["Supplier","Usable unit cost","Per portion"],ranked.map(r => [r.name,money(r.rate)+"/"+base,money(r.cost)]));
    });
  }
  function portionCheck(form,recipes,purchases) {
    const active = recipes.filter(r => !r.archived);
    if (!active.length) { el(form,"p",T("Add a recipe first.")); return; }
    const dish = select(form,"Recipe",active.map(r => [r.id,r.name]));
    const ingredient = select(form,"Ingredient",[]);
    const portionUnit = select(form,"Unit",[]);
    const target = el(form,"p");
    const samples = field(form,"Measured servings","textarea");
    samples.required = true;
    samples.placeholder = T("One measurement per line");
    const sold = number(form,"Portions sold",100,1);
    sold.step = 1;
    const current = () => active.find(r => r.id === dish.value);
    function rowCost() {
      return Kitchen.cost(current(),purchases,recipes,settings.autoRecalc !== false).rows[Number(ingredient.value)];
    }
    function showTarget() {
      const row = rowCost();
      target.textContent = T("Target portion") + ": " + quantity(Kitchen.convert(row.quantity,row.unit,portionUnit.value) / current().portions) + " " + portionUnit.value;
    }
    function units() {
      const row = rowCost();
      portionUnit.replaceChildren();
      Object.keys(Kitchen.units).filter(u => Number.isFinite(Kitchen.convert(1,row.unit,u))).forEach(u => portionUnit.add(new Option(u,u)));
      portionUnit.value = ({kg:"g",l:"ml"})[row.unit] || row.unit;
      samples.value = "";
      showTarget();
    }
    function ingredients() {
      ingredient.replaceChildren();
      Kitchen.cost(current(),purchases,recipes).rows.forEach((r,i) => ingredient.add(new Option(r.name+" · "+quantity(r.quantity)+" "+r.unit,i)));
      units();
    }
    dish.onchange = ingredients;
    ingredient.onchange = units;
    portionUnit.onchange = () => { samples.value = ""; showTarget(); };
    ingredients();
    run(form,"Calculate",out => {
      const values = samples.value.trim().split(/\r?\n/).map(s => Number(s.trim().replace(",",".")));
      if (values.some(n => !(n > 0 && Number.isFinite(n)))) throw Error("Check the form");
      const avg = values.reduce((a,b)=>a+b,0)/values.length;
      const row = rowCost();
      const expected = Kitchen.convert(row.quantity,row.unit,portionUnit.value)/current().portions;
      const delta = (avg/expected-1) * row.amount/current().portions;
      const signed = n => (n>0?"+":"") + money(n);
      table(out,["Target portion","Average","Difference","Per portion","Portions sold"],[[quantity(expected)+" "+portionUnit.value,quantity(avg)+" "+portionUnit.value,quantity(avg-expected)+" "+portionUnit.value,signed(delta),sold.value+" × → "+signed(delta*sold.valueAsNumber)]]);
    });
  }

  // Process every parent before its components, so shared stock is deducted once.
  function plan(recipes,purchases,orders,stock) {
    const byId = new Map(recipes.map(r => [r.id,r])), seen = new Set(), sorted = [];
    function visit(id) {
      if (seen.has(id)) return;
      seen.add(id);
      const recipe = byId.get(id);
      for (const line of recipe.ingredients) if (line.recipeId) visit(line.recipeId);
      sorted.push(recipe);
    }
    const demand = new Map(), raw = new Map(), batches = [];
    const add = (map,id,qty) => map.set(id,(map.get(id)||0)+qty);
    for (const order of orders) {
      visit(order.id);
      const r = byId.get(order.id);
      add(demand,r.id,order.count * (r.outputQuantity || r.portions)/r.portions);
    }
    for (const recipe of sorted.reverse()) {
      const needed = demand.get(recipe.id) || 0;
      const ready = stock.get(recipe.id) || 0;
      const remaining = Math.max(0,needed-ready);
      const factor = remaining/(recipe.outputQuantity || recipe.portions);
      const unit = recipe.outputUnit || "pcs";
      batches.push({recipe,needed,ready,remaining,unit});
      for (const line of recipe.ingredients) {
        const base = line.recipeId ? byId.get(line.recipeId).outputUnit || "pcs" : purchases.find(p => p.id === line.purchaseId).unit;
        add(line.recipeId ? demand : raw,line.recipeId || line.purchaseId,Kitchen.convert(line.quantity,line.unit,base)*factor);
      }
    }
    return {batches,raw};
  }
  function service(form,recipes,purchases) {
    const active = recipes.filter(r => !r.archived);
    if (!active.length) { el(form,"p",T("Add a recipe first.")); return; }
    const list = el(form,"div"), rows = new Map(), stock = new Map();
    function addDish() {
      const row = el(list,"div");
      const dish = select(row,"Recipe",active.map(r => [r.id,r.name]));
      const count = number(row,"Prepare portions",1,1);
      count.step = 1;
      rows.set(row,{dish,count});
      button(row,"Remove",() => {
        rows.delete(row); row.remove(); out.replaceChildren();
        for (const r of rows.keys()) r.querySelector("button").disabled = rows.size === 1;
      });
      for (const r of rows.keys()) r.querySelector("button").disabled = rows.size === 1;
    }
    addDish();
    button(form,"Add dish",() => { addDish(); out.replaceChildren(); });
    const out = run(form,"Calculate",draw);
    function draw(result) {
      result.replaceChildren();
      const orders = Array.from(rows.values(),r => ({id:r.dish.value,count:r.count.valueAsNumber}));
      const {batches,raw} = plan(recipes,purchases,orders,stock);
      el(result,"h3",T("Available prepared stock"));
      for (const b of batches) {
        const input = number(result,b.recipe.name+" ("+b.unit+")",b.ready,0);
        input.oninput = e => e.stopPropagation();
        input.onchange = () => {
          if (!input.reportValidity()) return;
          stock.set(b.recipe.id,input.valueAsNumber); draw(result);
        };
      }
      const sheet = el(result,"div");
      el(sheet,"h3",T("Menu"));
      table(sheet,["Recipe","Prepare portions"],orders.map(o => [recipes.find(r=>r.id===o.id).name,o.count]));
      table(sheet,["Recipe","Required","Available prepared stock","To prepare"],batches.map(b => [b.recipe.name,...[b.needed,b.ready,b.remaining].map(n=>quantity(n)+" "+b.unit)]));
      el(sheet,"h3",T("Raw ingredients"));
      table(sheet,["Ingredient","Usable quantity","Gross quantity"],Array.from(raw).filter(([,n])=>n>0).map(([id,n])=>{
        const p=purchases.find(item=>item.id===id);
        return [p.name,quantity(n)+" "+p.unit,quantity(n*100/(p.yieldPercent??100))+" "+p.unit];
      }));
      for (const batch of batches.filter(b => b.remaining > 0)) {
        const recipe = batch.recipe;
        const factor = batch.remaining / (recipe.outputQuantity || recipe.portions);
        el(sheet,"h3",recipe.name + " · " + quantity(batch.remaining) + " " + batch.unit);
        table(sheet,["Ingredient","Quantity"],recipe.ingredients.map(line => {
          const item = line.recipeId ? recipes.find(r => r.id === line.recipeId) : purchases.find(p => p.id === line.purchaseId);
          return [item.name,quantity(line.quantity * factor) + " " + Kitchen.unit(line.unit)];
        }));
      }
      button(result,"Print service sheet",() => {
        const w=window.open("","_blank");
        if (!w) return;
        const d=w.document;
        d.title=T("Prepare a service");
        d.documentElement.lang=locale;
        el(d.head,"style","@page{size:A4;margin:15mm}body{font:14px sans-serif}table{width:100%;border-collapse:collapse;margin-bottom:14px}th,td{text-align:left;padding:5px;border-bottom:1px solid #bbb}tr{break-inside:avoid}");
        d.body.appendChild(d.importNode(sheet,true));
        w.focus(); w.print();
      });
    }
  }
  for (const [id,init] of [["offers",offers],["portion-check",portionCheck],["service-plan",service]]) {
    const box=document.getElementById(id);
    if (!box) continue;
    let version;
    box.addEventListener("toggle",() => {
      if (!box.open) return;
      const recipes = ppStore.getRecipes(), purchases = ppStore.getPurchases();
      const current = id === "offers" ? id : JSON.stringify([recipes,purchases]);
      if (version === current) return;
      version = current;
      const host=box.querySelector("div");
      host.replaceChildren();
      init(el(host,"form"),recipes,purchases);
    });
  }
})();