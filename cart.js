(function () {
  const CART_KEY = 'coart_cart';

  function getCart() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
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

  function updateCartBadge() {
    const items = getCart();
    const count = items.reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
    const badge = document.getElementById('cart-badge');
    if (badge) {
      badge.textContent = count;
      badge.classList.toggle('hidden', count === 0);
    }
  }

  function injectDrawer() {
    if (document.getElementById('cart-drawer')) return;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div id="cart-backdrop" class="fixed inset-0 bg-black/50 z-40 hidden transition-opacity" onclick="closeCart()"></div>
      <aside id="cart-drawer" class="fixed top-0 right-0 h-screen max-h-screen w-full max-w-md bg-[#fbf9f4] text-[#2f4538] shadow-2xl z-50 transform translate-x-full transition-transform duration-300 flex flex-col">
        <div class="flex items-center justify-between px-5 py-4 border-b border-[#d8d0bf]">
          <h2 class="text-lg font-semibold text-[#163a2a]">Your Cart</h2>
          <button type="button" onclick="closeCart()" aria-label="Close cart"
                  class="text-2xl leading-none text-[#5b6d62] hover:text-[#163a2a] px-2">&times;</button>
        </div>
        <div id="cart-items" class="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3"></div>
        <div id="cart-footer" class="border-t border-[#d8d0bf] px-5 py-4 space-y-3 bg-[#f6f3ec]">
          <div class="flex items-center justify-between text-base font-semibold text-[#163a2a]">
            <span>Subtotal</span>
            <span id="cart-subtotal">$0.00</span>
          </div>
          <div class="flex items-center gap-4 text-xs text-[#2f4538]">
            <label class="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="radio" name="cart-fulfillment" value="shipping" checked class="accent-[#163a2a]">
              <span>Shipping</span>
            </label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="radio" name="cart-fulfillment" value="pickup" class="accent-[#163a2a]">
              <span>Free Parker, CO Pickup</span>
            </label>
          </div>
          <p id="cart-error" class="hidden text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2"></p>
          <button type="button" id="cart-checkout-btn" onclick="proceedToCheckout()"
                  class="w-full bg-[#163a2a] hover:bg-[#1f4f3a] text-[#f6f3ec] font-medium py-2.5 px-4 rounded transition">
            Checkout with Square
          </button>
          <button type="button" id="empty-cart-btn" onclick="clearCart()"
                  class="w-full text-xs text-[#5b6d62] hover:text-red-700 underline py-1 transition">
            Empty Cart
          </button>
        </div>
      </aside>
    `;
    document.body.appendChild(wrapper);
  }

  function renderCart() {
    injectDrawer();
    const container = document.getElementById('cart-items');
    const subtotalEl = document.getElementById('cart-subtotal');
    const checkoutBtn = document.getElementById('cart-checkout-btn');
    const emptyBtn = document.getElementById('empty-cart-btn');
    const items = getCart();

    if (!items.length) {
      container.innerHTML = `
        <div class="text-center py-12 space-y-3">
          <p class="text-sm text-[#5b6d62]">Your cart is empty.</p>
          <button type="button" onclick="closeCart()"
                  class="text-xs font-medium text-[#163a2a] underline hover:text-[#1f4f3a]">
            Continue Browsing
          </button>
        </div>
      `;
      if (subtotalEl) subtotalEl.textContent = '$0.00';
      if (checkoutBtn) {
        checkoutBtn.disabled = true;
        checkoutBtn.classList.add('opacity-50', 'cursor-not-allowed');
      }
      if (emptyBtn) emptyBtn.classList.remove('hidden');
      return;
    }

    if (checkoutBtn) {
      checkoutBtn.disabled = false;
      checkoutBtn.classList.remove('opacity-50', 'cursor-not-allowed');
    }
    if (emptyBtn) emptyBtn.classList.remove('hidden');

    let subtotal = 0;
    container.innerHTML = items.map((item, idx) => {
      const price = Number(item.price) || 0;
      const qty = Number(item.qty) || 1;
      subtotal += price * qty;
      const thumb = item.src
        ? `<img src="${item.src}" alt="" class="w-16 h-16 object-cover rounded border border-[#d8d0bf] shrink-0">`
        : '';
      return `
        <div class="flex gap-3 p-3 bg-white border border-[#e2dacb] rounded">
          ${thumb}
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-[#163a2a] leading-snug break-words">${(item.title || 'Artwork').replace(/\bLayer\s+(\d+):/gi, '$1:').replace(/\s*\|\s*(?:Layer\s*)?5:\s*Eclipse Black/gi, '')}</p>
            <p class="text-xs text-[#5b6d62] mt-0.5">$${price.toFixed(2)} each</p>
            <div class="flex items-center gap-2 mt-2">
              <button type="button" onclick="updateCartQty(${idx}, -1)"
                      class="w-6 h-6 rounded border border-[#c8c0ae] text-xs font-bold hover:bg-[#ebe6da]">&minus;</button>
              <span class="text-xs font-medium w-4 text-center">${qty}</span>
              <button type="button" onclick="updateCartQty(${idx}, 1)"
                      class="w-6 h-6 rounded border border-[#c8c0ae] text-xs font-bold hover:bg-[#ebe6da]">+</button>
              <button type="button" onclick="removeCartItem(${idx})"
                      class="ml-auto text-xs text-red-700 hover:underline">Remove</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (subtotalEl) subtotalEl.textContent = '$' + subtotal.toFixed(2);
  }

  function openCart() {
    injectDrawer();
    renderCart();
    const backdrop = document.getElementById('cart-backdrop'); if (backdrop) backdrop.classList.remove('hidden');
    requestAnimationFrame(() => {
      const drawer = document.getElementById('cart-drawer'); if (drawer) drawer.classList.remove('translate-x-full');
    });
  }

  function closeCart() {
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    if (drawer) drawer.classList.add('translate-x-full');
    if (backdrop) backdrop.classList.add('hidden');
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

  async function checkoutWithSquare() {
    const items = getCart();
    if (!items.length) return;
    const btn = document.getElementById('cart-checkout-btn');
    const errEl = document.getElementById('cart-error');
    const fulfillment = document.querySelector('input[name="cart-fulfillment"]:checked')?.value || 'shipping';

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Redirecting to Square\u2026';
    }
    if (errEl) errEl.classList.add('hidden');

    try {
      const res = await fetch('checkout.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, fulfillment })
      });
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || 'Could not start Square checkout. Please try again or email info@coloradoartwork.com.');
      }
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || 'Could not start Square checkout. Please try again.';
        errEl.classList.remove('hidden');
      }
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Checkout with Square';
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
  window.checkoutWithSquare = checkoutWithSquare;
  window.proceedToCheckout = proceedToCheckout;

  document.addEventListener('DOMContentLoaded', () => {
    injectDrawer();
    updateCartBadge();
    if (new URLSearchParams(window.location.search).get('openCart') === '1') {
      openCart();
    }
  });
})();