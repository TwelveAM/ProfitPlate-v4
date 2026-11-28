// assets/header.js (v2)
// Shared header/banner for all ProfitPlate v2 pages with accessible icons

(function () {
  const themeKey = "profitplate.v4.theme";
  function applyTheme(dark) {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    const button = document.getElementById("theme-toggle");
    if (!button) return;
    button.textContent = dark ? "☀" : "☾";
    button.setAttribute("aria-pressed", String(dark));
    button.setAttribute("aria-label", ppText("Dark mode"));
    button.title = ppText(dark ? "Light mode" : "Dark mode");
  }
  function restoreTheme() {
    try { applyTheme(localStorage.getItem(themeKey) === "dark"); }
    catch { applyTheme(false); }
  }
  restoreTheme();
  window.addEventListener("pageshow", restoreTheme);
  window.addEventListener("storage", e => {
    if (e.key === themeKey || e.key === null) restoreTheme();
  });
  function renderHeader(activePage) {
    const host = document.getElementById("site-header");
    if (!host) return;
    host.innerHTML = `
<header>
  <div class="header-inner">
    <div class="hero-banner">
      <div class="hero-icons"><span role="img" aria-label="scales">⚖️</span></div>
      <div class="hero-title-block">
        <div class="hero-title-banner">PROFITPLATE</div>
        <div class="hero-subtitle-banner" data-i18n="hero_subtitle">Know your profit per plate.</div>
      </div>
      <div class="hero-icons"><span role="img" aria-label="meat">🥩</span></div>
    </div>
    <nav>
      <ul class="nav-list">
        <li><a class="nav-link" data-page="home" href="index.html?home" data-i18n="nav_home">Home</a></li>
        <li><a class="nav-link" data-page="purchases" href="purchases.html" data-i18n="nav_purchases">Purchases</a></li>
        <li><a class="nav-link" data-page="recipes" href="recipes.html" data-i18n="nav_recipes">Recipes</a></li>
        <li><a class="nav-link" data-page="settings" href="settings.html" data-i18n="nav_settings">Settings</a></li>
      </ul>
      <button type="button" id="theme-toggle"></button>
    </nav>
  </div>
</header>
    `;
    applyTheme(document.documentElement.dataset.theme === "dark");
    host.querySelector("#theme-toggle").onclick = () => {
      const dark = document.documentElement.dataset.theme !== "dark";
      applyTheme(dark);
      try { localStorage.setItem(themeKey, dark ? "dark" : "light"); } catch {}
    };
    if (window.ppExample?.active) {
      const item = document.createElement("li");
      const exit = document.createElement("button");
      exit.className = "btn btn-secondary";
      exit.dataset.phrase = "Exit example";
      exit.textContent = ppText("Exit example");
      exit.onclick = window.ppExample.close;
      item.appendChild(exit);
      host.querySelector(".nav-list").appendChild(item);
    }
    host.querySelectorAll(".nav-link").forEach((link) => {
      const page = link.getAttribute("data-page");
      if (page === activePage) {
        link.classList.add("active");
      } else {
        link.classList.remove("active");
      }
    });
  }

  // Expose renderHeader globally
  window.renderHeader = renderHeader;
})();