(function () {
  const pills = document.querySelectorAll("[data-filter]");
  const cards = document.querySelectorAll("[data-art-card]");
  const dialog = document.getElementById("quick-view");
  const qvImg = document.getElementById("qv-img");
  const qvTitle = document.getElementById("qv-title");
  const qvSummary = document.getElementById("qv-summary");
  const qvPrice = document.getElementById("qv-price");
  const qvLink = document.getElementById("qv-link");
  const qvAdd = document.getElementById("qv-add");
  let current = null;

  pills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const filter = pill.dataset.filter;
      pills.forEach((p) => p.setAttribute("aria-pressed", p === pill ? "true" : "false"));
      cards.forEach((card) => {
        card.hidden = !(filter === "all" || card.dataset.category === filter);
      });
    });
  });

  function selectedFrame() {
    return document.querySelector('input[name="qv-frame"]:checked')?.value === "framed";
  }

  function updateQuickPrice() {
    if (qvPrice) qvPrice.textContent = selectedFrame() ? "$35" : "$25";
  }

  document.querySelectorAll('input[name="qv-frame"]').forEach((input) => {
    input.addEventListener("change", updateQuickPrice);
  });

  function openQuickView(card) {
    current = {
      title: card.dataset.title,
      src: card.dataset.src,
      href: card.dataset.href,
      summary: card.dataset.summary,
      alt: card.dataset.alt,
      width: card.dataset.width,
      height: card.dataset.height
    };
    if (qvImg) {
      qvImg.src = current.src;
      qvImg.alt = current.alt;
      qvImg.width = Number(current.width);
      qvImg.height = Number(current.height);
    }
    if (qvTitle) qvTitle.textContent = current.title;
    if (qvSummary) qvSummary.textContent = current.summary;
    if (qvLink) qvLink.href = current.href;
    const unframed = document.querySelector('input[name="qv-frame"][value="unframed"]');
    if (unframed) unframed.checked = true;
    updateQuickPrice();
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
  }

  document.querySelectorAll("[data-quick-view]").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openQuickView(btn.closest("[data-art-card]"));
    });
  });

  document.querySelectorAll("[data-quick-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest("[data-art-card]");
      if (typeof window.addItem === "function") {
        window.addItem({
          title: card.dataset.title,
          src: card.dataset.src,
          price: 25,
          framed: false,
          qty: 1
        });
      }
      if (typeof window.flashAdded === "function") window.flashAdded(btn, "Add to cart");
    });
  });

  document.getElementById("qv-close")?.addEventListener("click", () => dialog?.close());
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  qvAdd?.addEventListener("click", () => {
    if (!current || typeof window.addItem !== "function") return;
    const framed = selectedFrame();
    window.addItem({
      title: framed ? current.title + " (Framed)" : current.title,
      src: current.src,
      price: framed ? 35 : 25,
      framed,
      qty: 1
    });
    if (typeof window.flashAdded === "function") window.flashAdded(qvAdd, "Add to Cart");
  });
})();
