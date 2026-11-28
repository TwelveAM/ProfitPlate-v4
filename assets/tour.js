(function () {
  const key = "pp4_tour_steps";
  const page = location.pathname.split("/").pop().replace(".html", "") || "index";
  const steps = [
  {
    "page": "index",
    "selector": "nav [data-page=\"purchases\"]",
    "title": "nav_purchases",
    "hint": "Open Purchases to enter supplier prices."
  },
  {
    "page": "purchases",
    "selector": "[data-i18n=\"purchases_add_btn\"]",
    "title": "purchases_add_btn",
    "hint": "Open the ingredient form here."
  },
  {
    "page": "purchases",
    "selector": "#item-name",
    "title": "field_name",
    "hint": "Name the ingredient. Use Next to continue."
  },
  {
    "page": "purchases",
    "selector": "#offers summary",
    "title": "Compare supplier offers",
    "hint": "Compare prices after trimming."
  },
  {
    "page": "purchases",
    "selector": "nav [data-page=\"recipes\"]",
    "title": "nav_recipes",
    "hint": "Open Recipes to build a dish."
  },
  {
    "page": "recipes",
    "selector": "[data-i18n=\"recipes_add_btn\"]",
    "title": "recipes_add_btn",
    "hint": "Open the recipe form here."
  },
  {
    "page": "recipes",
    "selector": "#recipe-name",
    "title": "recipe_name",
    "hint": "Name the dish. Use Next to continue."
  },
  {
    "page": "recipes",
    "selector": "#portion-check summary",
    "title": "Check served portions",
    "hint": "Check measured servings against the recipe."
  },
  {
    "page": "recipes",
    "selector": "#service-plan summary",
    "title": "Prepare a service",
    "hint": "Combine dishes and deduct prepared stock."
  },
  {
    "page": "recipes",
    "selector": "nav [data-page=\"settings\"]",
    "title": "nav_settings",
    "hint": "Open Settings to adjust costing and backups."
  },
  {
    "page": "settings",
    "selector": "#auto-recalc-toggle",
    "title": "auto_recalc_label",
    "hint": "This switch chooses live or fixed prices."
  },
  {
    "page": "settings",
    "selector": "#target-cost",
    "title": "Target food cost (%)",
    "hint": "Set the food cost percentage used for target prices."
  },
  {
    "page": "settings",
    "selector": "#export-data-btn",
    "title": "export_data_btn",
    "hint": "Download a backup with this button."
  }
];
  let index = -1, target, frame, panel, highlight;
  function mount() {
    const style = document.createElement("style");
    style.textContent = `
      .pp-tour-backdrop {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 9998;
      }
      .pp-tour-highlight {
        position: fixed;
        border-radius: 16px;
        box-shadow:
          0 0 0 2px #ffffff,
          0 0 0 9999px rgba(0,0,0,0.55);
        pointer-events: none;
        z-index: 9999;
      }
      .pp-tour-panel {
        position: fixed;
        box-sizing: border-box;
        width: min(568px, calc(100vw - 24px));
        max-height: calc(100vh - 28px);

        padding: 20px 24px 16px;
        background: #ffffff;
        border-radius: 16px;
        box-shadow: 0 18px 40px rgba(0,0,0,0.35);
        z-index: 10000;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      /* Arrow pointing to highlight */
      .pp-tour-panel::before {
        content: "";
        position: absolute;
        top: -8px;
        left: var(--arrow-left, 50%);
        transform: translateX(-50%);
        border-left: 8px solid transparent;
        border-right: 8px solid transparent;
        border-bottom: 8px solid #ffffff;
      }
      .pp-tour-panel.above::before {
        top: auto;
        bottom: -8px;
        transform: translateX(-50%) rotate(180deg);
      }
      .pp-tour-title {
        font-size: 18px;
        font-weight: 600;
        margin-bottom: 8px;
      }
      .pp-tour-text {
        font-size: 14px;
        line-height: 1.5;
        margin-bottom: 16px;
        white-space: pre-line;
      }
      .pp-tour-footer {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .pp-tour-btn {
        border-radius: 999px;
        border: none;
        padding: 6px 14px;
        font-size: 13px;
        cursor: pointer;
      }
      .pp-tour-btn-secondary {
        background: #f0f0f0;
        color: #222;
      }
      .pp-tour-btn-primary {
        background: #0b5d3f;
        color: #ffffff;
      }
      .pp-tour-btn-ghost {
        background: transparent;
        color: #555;
      }
    `;
    document.head.appendChild(style);
    highlight = document.createElement("div");
    highlight.className = "pp-tour-highlight";
    panel = document.createElement("section");
    panel.className = "pp-tour-panel";
    panel.setAttribute("role","dialog");
    panel.setAttribute("aria-labelledby","pp-tour-title");
    document.body.append(highlight, panel);
  }
  function position() {
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    const pad = 4, gap = 14;
    Object.assign(highlight.style, {
      left: rect.left - pad + "px", top: rect.top - pad + "px",
      width: rect.width + 2 * pad + "px", height: rect.height + 2 * pad + "px",
      boxSizing: "border-box"
    });
    const center = rect.left + rect.width / 2;
    const left = Math.max(12, Math.min(center - box.width / 2, innerWidth - box.width - 12));
    const above = innerHeight - rect.bottom < box.height + gap + 8 && rect.top > innerHeight - rect.bottom;
    panel.classList.toggle("above", above);
    panel.style.left = left + "px";
    panel.style.top = Math.max(8, Math.min(innerHeight - box.height - 8, above ? rect.top - gap - box.height : rect.bottom + gap)) + "px";
    panel.style.setProperty("--arrow-left", Math.max(12, Math.min(box.width - 12, center - left)) + "px");
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (target) frame = requestAnimationFrame(position);
  }
  function end() {
    sessionStorage.removeItem(key);
    index = -1;
    if (panel) { panel.hidden = true; highlight.hidden = true; }
    target?.focus({preventScroll:true});
    target = null;
  }
  function go(i) {
    const step = steps[i];
    if (!step) return end();
    sessionStorage.setItem(key, String(i));
    if (step.page !== page) {
      location.assign(step.page === "index" ? "index.html?home" : step.page + ".html");
      return;
    }
    if (step.selector === "#item-name" && document.getElementById("add-item-form").classList.contains("hidden")) window.toggleAddForm();
    if (step.selector === "#recipe-name" && document.getElementById("recipe-form-wrapper").classList.contains("hidden")) window.showRecipeForm();
    target = document.querySelector(step.selector);
    if (!target) return end();
    index = i;
    if (!panel) mount();
    panel.hidden = highlight.hidden = false;
    panel.innerHTML = '<div class="pp-tour-title" id="pp-tour-title"></div><div class="pp-tour-text"></div><div class="pp-tour-footer"></div>';
    panel.firstElementChild.textContent = ppText(step.title);
    panel.children[1].textContent = ppText(step.hint);
    function button(label, kind, action) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pp-tour-btn pp-tour-btn-" + kind;
      btn.textContent = ppText(label);
      btn.onclick = action;
      panel.lastElementChild.appendChild(btn);
    }
    button("Exit", "ghost", end);
    if (i) button("Back", "secondary", () => go(i - 1));
    button(i === steps.length - 1 ? "Finish" : "Next", "primary", () => go(i + 1));
    target.scrollIntoView({behavior:"instant", block:"center", inline:"nearest"});
    panel.lastElementChild.lastElementChild.focus({preventScroll:true});
    position();
    schedule();
  }
  document.addEventListener("click", event => {
    if (!target || panel.contains(event.target)) return;
    if (target.contains(event.target)) {
      if (target.matches("a")) sessionStorage.setItem(key, String(index + 1));
      else if (target.matches('[data-i18n="recipes_add_btn"], [data-i18n="purchases_add_btn"]')) {
        const next = index + 1;
        requestAnimationFrame(() => { if (index === next - 1) go(next); });
      }
    } else {
      end();
    }
  }, true);
  document.addEventListener("keydown", e => { if (index >= 0 && e.key === "Escape") end(); });
  window.addEventListener("scroll", schedule, {passive:true,capture:true});
  window.addEventListener("resize", schedule);
  window.addEventListener("pageshow", () => {
    const stored = sessionStorage.getItem(key);
    if (stored !== null && steps[Number(stored)]?.page === page) go(Number(stored));
    else if (stored !== null || target) end();
  });
  document.getElementById("btn-how-it-works")?.addEventListener("click", () => go(0));
})();