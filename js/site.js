(function () {
  const toggle = document.getElementById("nav-toggle");
  const nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    // nav-link-autoclose
    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  document.querySelectorAll("[data-open-cart]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (typeof window.openCart === "function") window.openCart();
    });
  });

  const banner = document.getElementById("order-thanks-banner");
  const dismiss = document.getElementById("dismiss-order-banner");
  if (dismiss && banner) {
    dismiss.addEventListener("click", () => {
      banner.hidden = true;
    });
  }

  if (banner && new URLSearchParams(window.location.search).get("order") === "thanks") {
    if (typeof window.saveCart === "function") window.saveCart([]);
    banner.hidden = false;
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }
})();
// Discourage casual right-click saving and dragging of images
document.addEventListener("contextmenu", (e) => {
  if (e.target.tagName === "IMG") e.preventDefault();
});
document.addEventListener("dragstart", (e) => {
  if (e.target.tagName === "IMG") e.preventDefault();
});