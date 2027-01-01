(function () {
  const CART_KEY = "coart_cart";
  const FREE_SHIPPING = 100;
  const SHIPPING_FLAT = 15;

  function getCart() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(items) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch (e) {}
    window.cart = items;
    updateCartBadge();
  }

  function cartCount(items) {
    return items.reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
  }

  function cartSubtotal(items) {
    return items.reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 1), 0);
  }

  function updateCartBadge() {
    const count = cartCount(getCart());
    document.querySelectorAll("#cart-badge").forEach((badge) => {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
  }

  function money(n) {
    return "$" + Number(n).toFixed(2);
  }

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }

  function displayTitle(title) {
    return String(title || "Artwork")
      .replace(/\bLayer\s+(\d+):/gi, "$1:")
      .replace(/\s*\|\s*(?:Layer\s*)?5:\s*Eclipse Black/gi, "");
  }

  function injectDrawer() {
    if (document.getElementById("cart-drawer")) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <div id="cart-backdrop" class="cart-backdrop" hidden></div>
      <aside id="cart-drawer" class="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" hidden>
        <div class="cart-drawer-head">
          <h2 id="cart-title" class="serif">Your Cart</h2>
          <button type="button" class="cart-close" id="cart-close-btn" aria-label="Close cart">&times;</button>
        </div>
        <div id="cart-items" class="cart-items"></div>
        <div class="cart-drawer-foot">
          <div class="ship-meter" id="ship-meter">
            <p id="ship-meter-label" class="meta" style="margin:0;color:var(--muted);font-size:0.85rem;"></p>
            <div class="ship-meter-bar" aria-hidden="true"><span id="ship-meter-fill"></span></div>
          </div>
          <div style="display:flex;justify-content:space-between;font-weight:600;color:var(--pine);">
            <span>Subtotal</span>
            <span id="cart-subtotal">$0.00</span>
          </div>
          <div style="display:flex;justify-content:space-between;font-weight:700;color:var(--pine);margin-top:4px;">
            <span>Estimated total</span>
            <span id="cart-estimated-total">$0.00</span>
          </div>
          <div class="fulfillment">
            <label>
              <input type="radio" name="cart-fulfillment" value="shipping" checked>
              <span>Shipping</span>
            </label>
            <label>
              <input type="radio" name="cart-fulfillment" value="pickup">
              <span>Free Parker, CO Pickup</span>
            </label>
          </div>
          <p id="cart-preview-note" class="preview-note" hidden></p>
          <p id="cart-error" class="cart-error" hidden></p>
          <button type="button" id="cart-checkout-btn" class="btn btn-primary btn-block">Checkout with Square</button>
        </div>
      </aside>
    `;
    document.body.appendChild(wrapper);
    document.getElementById("cart-backdrop").addEventListener("click", closeCart);
    document.getElementById("cart-close-btn").addEventListener("click", closeCart);
    document.getElementById("cart-checkout-btn").addEventListener("click", proceedToCheckout);
document.querySelectorAll('input[name="cart-fulfillment"]').forEach((input) => {
      input.addEventListener("change", renderCart);
    });
  }

  function shippingCost(subtotal, fulfillment) {
    if (fulfillment === "pickup") return 0;
    return subtotal >= FREE_SHIPPING ? 0 : SHIPPING_FLAT;
  }

  function renderCart() {
    injectDrawer();
    const container = document.getElementById("cart-items");
    const subtotalEl = document.getElementById("cart-subtotal");
    const totalEl = document.getElementById("cart-estimated-total");
    const checkoutBtn = document.getElementById("cart-checkout-btn");
    const meterLabel = document.getElementById("ship-meter-label");
    const meterFill = document.getElementById("ship-meter-fill");
    const items = getCart();
    const fulfillment = document.querySelector('input[name="cart-fulfillment"]:checked')?.value || "shipping";
    const subtotal = cartSubtotal(items);

    const frameFee = items.reduce((sum, item) => sum + (item.framed ? (Number(item.qty) || 1) * 15 : 0), 0);

    const effectiveSubtotal = subtotal + frameFee;
    const remaining = Math.max(0, FREE_SHIPPING - effectiveSubtotal);
    const progress = Math.min(100, (effectiveSubtotal / FREE_SHIPPING) * 100);

    if (meterFill) meterFill.style.width = progress + "%";
    if (meterLabel) {
      if (!items.length) {
        meterLabel.textContent = "Spend $100 for free shipping, or choose free Parker pickup.";
      } else if (fulfillment === "pickup") {
        meterLabel.textContent = "Free local pickup in Parker, CO. No shipping charge.";
      } else if (remaining === 0) {
        meterLabel.textContent = "You unlocked free shipping.";
      } else {
        meterLabel.textContent = money(remaining) + " away from free shipping. Orders of $100 or more ship free.";
      }
    }

    if (!items.length) {
      container.innerHTML = `
        <div style="text-align:center;padding:32px 8px;">
          <p style="color:var(--muted);">Your cart is empty.</p>
          <button type="button" class="btn btn-secondary" id="cart-continue-btn">Continue Browsing</button>
        </div>
      `;
      document.getElementById("cart-continue-btn")?.addEventListener("click", closeCart);
      if (subtotalEl) subtotalEl.textContent = "$0.00";
      if (totalEl) totalEl.textContent = "$0.00";
      if (checkoutBtn) checkoutBtn.disabled = true;
      return;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;

    container.innerHTML = items.map((item, idx) => {
      const basePrice = Number(item.price) || 0;
      const qty = Number(item.qty) || 1;
      const isFramed = Boolean(item.framed);
      const unitPrice = basePrice + (isFramed ? 15 : 0);
      const thumb = item.src
        ? `<img src="${escapeHtml(item.src)}" alt="" width="64" height="80">`
        : "";
      return `
        <div class="cart-line">
          ${thumb}
          <div style="flex:1;min-width:0;">
            <p style="margin:0;font-weight:600;color:var(--pine);">${escapeHtml(displayTitle(item.title))}</p>
            <p style="margin:4px 0 0;color:var(--muted);font-size:0.85rem;">${money(unitPrice)} each${isFramed ? " (framed)" : ""}</p>
            <label style="display:inline-flex;align-items:center;gap:6px;margin:6px 0 2px;font-size:0.85rem;color:var(--ink,#1d2b24);cursor:pointer;">
              <input type="checkbox" data-frame="${idx}" ${isFramed ? "checked" : ""}>
              <span>Add black frame (+$15)</span>
            </label>
            <div class="qty-row">
              <button type="button" class="qty-btn" data-qty="${idx}" data-delta="-1" aria-label="Decrease quantity">&minus;</button>
              <span>${qty}</span>
              <button type="button" class="qty-btn" data-qty="${idx}" data-delta="1" aria-label="Increase quantity">+</button>
              <button type="button" data-remove="${idx}" aria-label="Remove item" title="Remove item" style="margin-left:auto;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:none;background:transparent;color:var(--muted,#5a665e);border-radius:8px;cursor:pointer;" onmouseover="this.style.color='#b42318';this.style.background='rgba(180,35,24,0.08)'" onmouseout="this.style.color='var(--muted,#5a665e)';this.style.background='transparent'"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll("[data-qty]").forEach((btn) => {
      btn.addEventListener("click", () => updateCartQty(Number(btn.dataset.qty), Number(btn.dataset.delta)));
    });
    container.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => removeCartItem(Number(btn.dataset.remove)));
    });
    container.querySelectorAll("[data-frame]").forEach((chk) => {
      chk.addEventListener("change", () => {
        const idx = Number(chk.dataset.frame);
        const list = getCart();
        if (list[idx]) {
          list[idx].framed = chk.checked;
          if (typeof saveCart === "function") saveCart(list);
          else localStorage.setItem("coart_cart", JSON.stringify(list));
          renderCart();
        }
      });
    });

    const ship = shippingCost(subtotal + frameFee, fulfillment);
    if (subtotalEl) {
      subtotalEl.textContent = money(subtotal + frameFee) + (ship ? " + " + money(ship) + " shipping" : fulfillment === "pickup" ? " · pickup" : " · free shipping");
    }
    if (totalEl) {
      totalEl.textContent = money(subtotal + frameFee + ship);
    }
  }

  let lastFocus = null;

  function openCart() {
    injectDrawer();
    renderCart();
    lastFocus = document.activeElement;
    const nav = document.getElementById("site-nav");
    const toggle = document.getElementById("nav-toggle");
    if (nav) nav.classList.remove("is-open");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    // cart-toast-hide-on-open
    const activeToast = document.getElementById("cart-toast");
    if (activeToast) activeToast.hidden = true;
    window.clearTimeout(showAddToast.timer);
    const drawer = document.getElementById("cart-drawer");
    const backdrop = document.getElementById("cart-backdrop");
    drawer.hidden = false;
    setTimeout(() => document.getElementById("cart-close-btn")?.focus(), 0);
    drawer.inert = false;
    backdrop.hidden = false;
    requestAnimationFrame(() => drawer.classList.add("is-open"));
    document.body.style.overflow = "hidden";
    document.getElementById("cart-close-btn")?.focus();
  }

  function closeCart() {
    const drawer = document.getElementById("cart-drawer");
    const backdrop = document.getElementById("cart-backdrop");
    if (!drawer) return;
    drawer.classList.remove("is-open");
    drawer.inert = true;
    backdrop.hidden = true;
    document.body.style.overflow = "";
    window.setTimeout(() => {
      if (!drawer.classList.contains("is-open")) drawer.hidden = true;
    }, 250);
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function updateCartQty(idx, delta) {
    const items = getCart();
    if (!items[idx]) return;
    items[idx].qty = (Number(items[idx].qty) || 1) + delta;
    if (items[idx].qty <= 0) items.splice(idx, 1);
    saveCart(items);
    renderCart();
  }

  function removeCartItem(idx) {
    const items = getCart();
    items.splice(idx, 1);
    saveCart(items);
    renderCart();
  }

  function clearCart() {
    saveCart([]);
    renderCart();
  }

  function addItem(item) {
    const items = getCart();
    const existing = items.find((entry) => entry.title === item.title);
    if (existing) {
      existing.qty = (Number(existing.qty) || 1) + (Number(item.qty) || 1);
    } else {
      items.push({
        title: item.title,
        src: item.src,
        price: Number(item.price),
        framed: Boolean(item.framed),
        custom: Boolean(item.custom),
        qty: Number(item.qty) || 1
      });
    }
    saveCart(items);
    showAddToast();
    return items;
  }

  function flashAdded(button, restoreLabel) {
    if (!button) return;
    button.textContent = "Added ✓";
    window.setTimeout(() => {
      button.textContent = restoreLabel;
    }, 1600);
  }

  function shippingProgressMessage() {
    const subtotal = cartSubtotal(getCart());
    const remaining = Math.max(0, FREE_SHIPPING - subtotal);
    if (remaining === 0) return "Free shipping unlocked.";
    return money(remaining) + " more to reach $100 for free shipping.";
  }

  function showAddToast() {
    const openDrawer = document.getElementById("cart-drawer");
    if (openDrawer && !openDrawer.hidden) return;
    let toast = document.getElementById("cart-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "cart-toast";
      toast.className = "cart-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.innerHTML = `
      <p>Added to cart. ${shippingProgressMessage()}</p>
      <button type="button" class="btn btn-secondary" id="cart-toast-view">View Cart</button>
    `;
    toast.hidden = false;
    document.getElementById("cart-toast-view")?.addEventListener("click", () => {
      toast.hidden = true;
      openCart();
    });
    window.clearTimeout(showAddToast.timer);
    showAddToast.timer = window.setTimeout(() => {
      toast.hidden = true;
    }, 4200);
  }

  function showPreviewCheckout(message) {
    const note = document.getElementById("cart-preview-note");
    const errEl = document.getElementById("cart-error");
    if (errEl) errEl.hidden = true;
    if (note) {
      note.hidden = false;
      note.textContent = message;
    }
  }

  async function checkoutWithSquare() {
    const items = getCart();
    if (!items.length) return;
    const btn = document.getElementById("cart-checkout-btn");
    const errEl = document.getElementById("cart-error");
    const note = document.getElementById("cart-preview-note");
    const fulfillment = document.querySelector('input[name="cart-fulfillment"]:checked')?.value || "shipping";

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Redirecting to Square…";
    }
    if (errEl) errEl.hidden = true;
    if (note) note.hidden = true;

    try {
      const res = await fetch("/checkout.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, fulfillment })
      });
      const raw = await res.text();
      let data = null;
      try {
        data = JSON.parse(raw);
      } catch (e) {
        data = null;
      }

      if (res.ok && data && data.url) {
        window.location.href = data.url;
        return;
      }

      if (!data || !data.url) {
        throw new Error((data && data.error) || "Could not start Square checkout. Please try again or email info@coloradoartwork.com.");
      }

      throw new Error(data.error || "Could not start Square checkout. Please try again or email info@coloradoartwork.com.");
    } catch (err) {
      if (err && err.name === "TypeError") {
        if (errEl) {
          errEl.textContent = "Network error reaching checkout. Please check your connection and try again, or email info@coloradoartwork.com.";
          errEl.hidden = false;
        }
      } else if (errEl) {
        errEl.textContent = err.message || "Could not start Square checkout. Please try again.";
        errEl.hidden = false;
      }
    } finally {
      if (btn) {
        btn.disabled = getCart().length === 0;
        btn.textContent = "Checkout with Square";
      }
    }
  }

  function proceedToCheckout() {
    return checkoutWithSquare();
  }

  window.getCart = getCart;
  window.saveCart = saveCart;
  window.updateCartBadge = updateCartBadge;
  window.renderCart = renderCart;
  window.openCart = openCart;
  window.closeCart = closeCart;
  window.updateCartQty = updateCartQty;
  window.removeCartItem = removeCartItem;
  window.clearCart = clearCart;
  window.addItem = addItem;
  window.flashAdded = flashAdded;
  window.checkoutWithSquare = checkoutWithSquare;
  window.proceedToCheckout = proceedToCheckout;

  // cart-focus-trap: keep Tab/Shift+Tab inside #cart-drawer when open
  document.addEventListener("keydown", (e) => {
    const drawer = document.getElementById("cart-drawer");
    if (!drawer || drawer.hidden) return;
    if (e.key === "Tab") {
      const focusables = Array.from(
        drawer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !drawer.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !drawer.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    const drawer = document.getElementById("cart-drawer");
    if (e.key === "Escape" && drawer && drawer.classList.contains("is-open")) {
      closeCart();
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    injectDrawer();
    const drawer = document.getElementById("cart-drawer");
    if (drawer) drawer.inert = true;
    updateCartBadge();
    if (new URLSearchParams(window.location.search).get("openCart") === "1") {
      openCart();
    }
  });
})();
