(function () {
  const root = document.querySelector("[data-product]");
  if (!root) return;
  const priceEl = document.getElementById("product-price");
  const addBtn = document.getElementById("product-add");
  const title = root.dataset.title;
  const src = root.dataset.src;

  function framed() {
    return document.querySelector('input[name="product-frame"]:checked')?.value === "framed";
  }

  function updatePrice() {
    if (priceEl) priceEl.textContent = framed() ? "$35" : "$25";
  }

  document.querySelectorAll('input[name="product-frame"]').forEach((input) => {
    input.addEventListener("change", updatePrice);
  });
  updatePrice();

  addBtn?.addEventListener("click", () => {
    const isFramed = framed();
    if (typeof window.addItem === "function") {
      window.addItem({
        title: isFramed ? title + " (Framed)" : title,
        src,
        price: isFramed ? 35 : 25,
        framed: isFramed,
        qty: 1
      });
    }
    if (typeof window.flashAdded === "function") window.flashAdded(addBtn, "Add to Cart");
  });
})();
