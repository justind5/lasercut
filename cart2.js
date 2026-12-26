/* Colorado Artwork — cart drawer + Square checkout.
   Preserves the live cart2.js (v=4) behavior: localStorage key 'coart_cart',
   item shape { title, src, price, framed, qty[, custom] }, fulfillment choice,
   and POST checkout.php with JSON body { items, fulfillment }. */
(function () {
  const CART_KEY = 'coart_cart';
  const FREE_SHIPPING_THRESHOLD = 75;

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

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function money(n) {
    return '$' + n.toFixed(2);
  }

  function injectDrawer() {
    if (document.getElementById('cart-drawer')) return;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div id="cart-backdrop" class="cart-backdrop hidden" onclick="closeCart()"></div>
      <aside id="cart-drawer" class="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" aria-hidden="true">
        <div class="cart-head">
          <h2 id="cart-title">Your Cart <span id="cart-count" class="cart-count"></span></h2>
          <button type="button" class="cart-close" onclick="closeCart()" aria-label="Close cart">&times;</button>
        </div>
        <div id="ship-progress" class="ship-progress">
          <p id="ship-progress-text"></p>
          <div class="ship-track" role="progressbar" aria-label="Progress toward free shipping" aria-valuemin="0" aria-valuemax="75" aria-valuenow="0" id="ship-track">
            <div id="ship-fill" class="ship-fill"></div>
          </div>
          <div class="ship-scale" aria-hidden="true"><span>$0</span><span>Free shipping at $75</span></div>
        </div>
        <div id="cart-items" class="cart-items"></div>
        <div id="cart-footer" class="cart-footer">
          <div class="cart-subtotal">
            <span>Subtotal</span>
            <span id="cart-subtotal">$0.00</span>
          </div>
          <fieldset class="cart-fulfill">
            <legend>Delivery</legend>
            <label>
              <input type="radio" name="cart-fulfillment" value="shipping" checked>
              <span>Shipping</span>
            </label>
            <label>
              <input type="radio" name="cart-fulfillment" value="pickup">
              <span>Free Parker, CO Pickup</span>
            </label>
          </fieldset>
          <p class="cart-note" id="cart-ship-note">Shipping is $15, free over $75.</p>
          <p id="cart-error" class="cart-error hidden" role="alert"></p>
          <button type="button" id="cart-checkout-btn" class="cart-checkout" onclick="proceedToCheckout()">
            Checkout with Square
          </button>
          <button type="button" id="empty-cart-btn" class="cart-empty-btn" onclick="clearCart()">
            Empty Cart
          </button>
        </div>
      </aside>
    `;
    document.body.appendChild(wrapper);
    wrapper.querySelectorAll('input[name="cart-fulfillment"]').forEach(r => {
      r.addEventListener('change', renderCart);
    });
  }

  function updateShippingProgress(subtotal, hasItems) {
    const box = document.getElementById('ship-progress');
    const text = document.getElementById('ship-progress-text');
    const fill = document.getElementById('ship-fill');
    const track = document.getElementById('ship-track');
    if (!box || !text || !fill) return;
    const pct = Math.max(0, Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100));
    fill.style.width = pct + '%';
    if (track) track.setAttribute('aria-valuenow', String(Math.min(subtotal, FREE_SHIPPING_THRESHOLD)));
    const unlocked = subtotal >= FREE_SHIPPING_THRESHOLD;
    box.classList.toggle('is-unlocked', unlocked);
    if (unlocked) {
      text.innerHTML = '<strong>Free shipping unlocked!</strong>';
    } else if (!hasItems) {
      text.innerHTML = 'Free shipping on orders over <strong>$75</strong>.';
    } else {
      const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
      text.innerHTML = 'Add <strong>' + money(remaining) + '</strong> more for free shipping';
    }
  }

  function renderCart() {
    injectDrawer();
    const container = document.getElementById('cart-items');
    const subtotalEl = document.getElementById('cart-subtotal');
    const checkoutBtn = document.getElementById('cart-checkout-btn');
    const emptyBtn = document.getElementById('empty-cart-btn');
    const countEl = document.getElementById('cart-count');
    const noteEl = document.getElementById('cart-ship-note');
    const items = getCart();
    const pickup = document.querySelector('input[name="cart-fulfillment"]:checked')?.value === 'pickup';

    let subtotal = 0;
    items.forEach(item => { subtotal += (Number(item.price) || 0) * (Number(item.qty) || 1); });
    const count = items.reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
    if (countEl) countEl.textContent = count ? '(' + count + ')' : '';
    updateShippingProgress(subtotal, items.length > 0);
    if (noteEl) {
      noteEl.textContent = pickup
        ? 'Free local pickup in Parker, CO. We\u2019ll follow up with pickup details.'
        : (subtotal >= FREE_SHIPPING_THRESHOLD ? 'Your order qualifies for free shipping.' : 'Shipping is $15, free over $75.');
    }

    if (!items.length) {
      container.innerHTML = `
        <div class="cart-empty">
          <p>Your cart is empty.</p>
          <button type="button" class="link-btn" onclick="closeCart()">
            Continue Browsing
          </button>
        </div>
      `;
      if (subtotalEl) subtotalEl.textContent = '$0.00';
      if (checkoutBtn) checkoutBtn.disabled = true;
      if (emptyBtn) emptyBtn.classList.add('hidden');
      return;
    }

    if (checkoutBtn) checkoutBtn.disabled = false;
    if (emptyBtn) emptyBtn.classList.remove('hidden');

    container.innerHTML = items.map((item, idx) => {
      const price = Number(item.price) || 0;
      const qty = Number(item.qty) || 1;
      const thumb = item.src
        ? `<img src="${escapeHtml(item.src)}" alt="" loading="lazy">`
        : '';
      const title = (item.title || 'Artwork').replace(/\bLayer\s+(\d+):/gi, '$1:').replace(/\s*\|\s*(?:Layer\s*)?5:\s*Eclipse Black/gi, '');
      return `
        <div class="cart-line">
          ${thumb}
          <div class="cart-line-body">
            <p class="cart-line-title">${escapeHtml(title)}</p>
            <p class="cart-line-price">${money(price)} each</p>
            <div class="cart-line-controls">
              <button type="button" class="qty-btn" onclick="updateCartQty(${idx}, -1)" aria-label="Decrease quantity">&minus;</button>
              <span class="qty-val">${qty}</span>
              <button type="button" class="qty-btn" onclick="updateCartQty(${idx}, 1)" aria-label="Increase quantity">+</button>
              <button type="button" class="cart-remove" onclick="removeCartItem(${idx})">Remove</button>
            </div>
          </div>
          <span class="cart-line-total">${money(price * qty)}</span>
        </div>
      `;
    }).join('');

    if (subtotalEl) subtotalEl.textContent = money(subtotal);
  }

  let lastFocus = null;

  function openCart() {
    injectDrawer();
    renderCart();
    lastFocus = document.activeElement;
    const backdrop = document.getElementById('cart-backdrop'); if (backdrop) backdrop.classList.remove('hidden');
    const drawerEl = document.getElementById('cart-drawer');
    if (drawerEl) drawerEl.setAttribute('aria-hidden', 'false');
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      const drawer = document.getElementById('cart-drawer'); if (drawer) drawer.classList.add('is-open');
      const closeBtn = drawer && drawer.querySelector('.cart-close'); if (closeBtn) closeBtn.focus();
    });
  }

  function closeCart() {
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    const wasOpen = drawer && drawer.classList.contains('is-open');
    if (drawer) { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); }
    if (backdrop) backdrop.classList.add('hidden');
    const lb = document.getElementById('lightbox');
    if (!(lb && lb.classList.contains('is-open'))) document.documentElement.style.overflow = '';
    if (wasOpen && lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  function isCartOpen() {
    const drawer = document.getElementById('cart-drawer');
    return !!(drawer && drawer.classList.contains('is-open'));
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
  window.isCartOpen = isCartOpen;
  window.updateCartQty = updateCartQty;
  window.removeCartItem = removeCartItem;
  window.clearCart = clearCart;
  window.checkoutWithSquare = checkoutWithSquare;
  window.proceedToCheckout = proceedToCheckout;

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isCartOpen()) closeCart();
  });

  document.addEventListener('DOMContentLoaded', () => {
    injectDrawer();
    updateCartBadge();
    if (new URLSearchParams(window.location.search).get('openCart') === '1') {
      openCart();
    }
  });
})();
