/* Colorado Artwork — gallery filters, search, lightbox, quick add */
(function () {
  'use strict';

  var V = '1798305969';
  var CAT_LABELS = { wildlife: 'Wildlife', birds: 'Birds & Bees', landscapes: 'Landscapes' };

  // Catalog is pre-rendered in index2.html; read it back so there is one source of truth.
  var cards = Array.prototype.slice.call(document.querySelectorAll('#gallery-grid .card'));
  var galleryItems = cards.map(function (card) {
    var slug = card.dataset.slug;
    return {
      slug: slug,
      title: card.dataset.title,
      cat: card.dataset.cat,
      src: 'photos/' + slug + '.jpeg?v=' + V, // same path the live site stores in the cart
      display: 'assets2/' + slug + '-800.webp',
      card: card
    };
  });

  function findBySlug(slug) {
    for (var i = 0; i < galleryItems.length; i++) if (galleryItems[i].slug === slug) return i;
    return -1;
  }

  /* ---------------- Toast ---------------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(text) {
    if (!toastEl) return;
    toastEl.innerHTML = '';
    var span = document.createElement('span');
    span.textContent = text;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'View Cart';
    btn.addEventListener('click', function () { hideToast(); openCart(); });
    toastEl.appendChild(span);
    toastEl.appendChild(btn);
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 3500);
  }
  function hideToast() { if (toastEl) toastEl.classList.remove('is-visible'); }

  /* ---------------- Cart helpers (same item shape as the live site) ---------------- */
  function addItem(item, framed) {
    var items = (typeof getCart === 'function') ? getCart() : [];
    var basePrice = item.price ? Number(item.price) : 25;
    var price = framed ? (basePrice + 10) : basePrice;
    var label = framed ? item.title + ' (Framed)' : item.title;
    var existing = items.find(function (i) { return i.title === label; });
    if (existing) {
      existing.qty = (Number(existing.qty) || 1) + 1;
    } else {
      items.push({ title: label, src: item.src, price: price, framed: framed, qty: 1 });
    }
    if (typeof saveCart === 'function') saveCart(items);
    if (typeof updateCartBadge === 'function') updateCartBadge();
  }

  document.querySelectorAll('[data-quick-add]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var idx = findBySlug(btn.dataset.quickAdd);
      if (idx < 0) return;
      var item = galleryItems[idx];
      addItem(item, false);
      if (!btn.dataset.origText) btn.dataset.origText = btn.innerHTML;
      btn.innerHTML = 'Added &#10003;';
      btn.classList.add('is-added');
      clearTimeout(btn._t);
      btn._t = setTimeout(function () { btn.innerHTML = btn.dataset.origText; btn.classList.remove('is-added'); }, 1800);
      showToast(item.title + ' added to cart');
    });
  });

  /* ---------------- Filters + search ---------------- */
  var activeFilter = 'all';
  var query = '';
  var searchInput = document.getElementById('gallery-search');
  var resultsLine = document.getElementById('results-line');
  var noResults = document.getElementById('no-results');

  function applyFilters() {
    var shown = 0;
    galleryItems.forEach(function (item) {
      var okCat = activeFilter === 'all' || item.cat === activeFilter;
      var okQuery = !query || item.title.toLowerCase().indexOf(query) !== -1 ||
        (CAT_LABELS[item.cat] || '').toLowerCase().indexOf(query) !== -1;
      var visible = okCat && okQuery;
      item.card.classList.toggle('hidden', !visible);
      if (visible) shown++;
    });
    if (noResults) noResults.classList.toggle('hidden', shown !== 0);
    if (resultsLine) {
      resultsLine.textContent = (activeFilter === 'all' && !query) ? '' :
        'Showing ' + shown + ' of ' + galleryItems.length + ' designs';
    }
  }

  document.querySelectorAll('.pill[data-filter]').forEach(function (pill) {
    pill.addEventListener('click', function () {
      activeFilter = pill.dataset.filter;
      document.querySelectorAll('.pill[data-filter]').forEach(function (p) {
        p.setAttribute('aria-pressed', p === pill ? 'true' : 'false');
      });
      applyFilters();
    });
  });
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      query = searchInput.value.trim().toLowerCase();
      applyFilters();
    });
  }
  var clearBtn = document.getElementById('clear-filters');
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      activeFilter = 'all'; query = '';
      if (searchInput) searchInput.value = '';
      document.querySelectorAll('.pill[data-filter]').forEach(function (p) {
        p.setAttribute('aria-pressed', p.dataset.filter === 'all' ? 'true' : 'false');
      });
      applyFilters();
    });
  }

  /* ---------------- Lightbox ---------------- */
  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lb-img');
  var lbTitle = document.getElementById('lb-title');
  var lbCat = document.getElementById('lb-cat');
  var lbPrice = document.getElementById('lb-price');
  var lbAddBtn = document.getElementById('lb-add-btn');
  var lbViewCart = document.getElementById('lb-view-cart-link');
  var currentIndex = -1;
  var lastFocusEl = null;
  var openedViaHash = false;

  function isLbOpen() { return lb && lb.classList.contains('is-open'); }

  function updateLbPrice() {
    var framed = document.querySelector('input[name="lb-frame"]:checked');
    if (lbPrice) lbPrice.textContent = (framed && framed.value === 'framed') ? '$35' : '$25';
  }
  document.querySelectorAll('input[name="lb-frame"]').forEach(function (r) {
    r.addEventListener('change', updateLbPrice);
  });

  function setHash(hash) {
    if (!window.history || !window.history.replaceState) return;
    var url = window.location.pathname + window.location.search + (hash || '');
    window.history.replaceState(window.history.state, document.title, url);
  }

  function renderLightbox(index) {
    var item = galleryItems[index];
    currentIndex = index;
    lbImg.src = item.display;
    lbImg.alt = item.title + ' 8\u00d710 layered stained-glass paper art';
    lbTitle.textContent = item.title;
    if (lbCat) lbCat.textContent = CAT_LABELS[item.cat] || '';
    var unframed = document.querySelector('input[name="lb-frame"][value="unframed"]');
    if (unframed) unframed.checked = true;
    updateLbPrice();
    if (lbAddBtn) { lbAddBtn.innerHTML = 'Add to Cart'; lbAddBtn.classList.remove('is-added'); }
    if (lbViewCart) lbViewCart.classList.add('hidden');
  }

  function openLightbox(index, fromHash) {
    if (!lb || index < 0) return;
    if (!isLbOpen()) {
      lastFocusEl = document.activeElement;
      openedViaHash = !!fromHash;
    }
    renderLightbox(index);
    lb.classList.add('is-open');
    document.documentElement.style.overflow = 'hidden';
    setHash('#piece-' + galleryItems[index].slug);
    var closeBtn = lb.querySelector('.lb-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    if (!isLbOpen()) return;
    lb.classList.remove('is-open');
    document.documentElement.style.overflow = '';
    if (/^#piece-/.test(window.location.hash)) setHash('');
    if (lastFocusEl && typeof lastFocusEl.focus === 'function') lastFocusEl.focus();
  }

  function navigateLightbox(delta) {
    if (!galleryItems.length || currentIndex < 0) return;
    // step through the currently visible (filtered) pieces when possible
    var visible = galleryItems.map(function (_, i) { return i; })
      .filter(function (i) { return !galleryItems[i].card.classList.contains('hidden'); });
    if (visible.indexOf(currentIndex) === -1) visible = galleryItems.map(function (_, i) { return i; });
    var pos = visible.indexOf(currentIndex);
    var next = visible[(pos + delta + visible.length) % visible.length];
    renderLightbox(next);
    setHash('#piece-' + galleryItems[next].slug);
  }

  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[data-open]');
    if (opener) {
      e.preventDefault();
      openLightbox(findBySlug(opener.dataset.open), false);
      return;
    }
    if (e.target.closest('[data-close-lb]')) { closeLightbox(); return; }
    if (e.target === lb) { closeLightbox(); return; }
    var nav = e.target.closest('[data-nav]');
    if (nav) { navigateLightbox(Number(nav.dataset.nav)); }
  });

  if (lbAddBtn) {
    lbAddBtn.addEventListener('click', function () {
      if (currentIndex < 0) return;
      var framedEl = document.querySelector('input[name="lb-frame"]:checked');
      var framed = framedEl && framedEl.value === 'framed';
      addItem(galleryItems[currentIndex], framed);
      lbAddBtn.innerHTML = 'Added to Cart! &#10003;';
      lbAddBtn.classList.add('is-added');
      clearTimeout(lbAddBtn._t);
      lbAddBtn._t = setTimeout(function () { lbAddBtn.innerHTML = 'Add to Cart'; lbAddBtn.classList.remove('is-added'); }, 4000);
      if (lbViewCart) lbViewCart.classList.remove('hidden');
    });
  }
  if (lbViewCart) {
    lbViewCart.addEventListener('click', function () { closeLightbox(); openCart(); });
  }
  var shareBtn = document.getElementById('lb-share');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var url = window.location.href;
      var done = function () { shareBtn.textContent = 'Link copied!'; setTimeout(function () { shareBtn.textContent = 'Copy link to this piece'; }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); });
      } else {
        window.prompt('Copy this link:', url);
      }
    });
  }

  function openFromHash() {
    var m = /^#piece-([a-z0-9-]+)$/i.exec(window.location.hash || '');
    if (!m) { if (isLbOpen() && openedViaHash) closeLightbox(); return; }
    var idx = findBySlug(m[1].toLowerCase());
    if (idx >= 0) openLightbox(idx, true);
  }
  window.addEventListener('hashchange', openFromHash);

  document.addEventListener('keydown', function (e) {
    var drawer = document.getElementById('cart-drawer');
    var cartOpen = drawer && drawer.classList.contains('is-open');
    if (e.key === 'Escape') {
      if (cartOpen) closeCart();
      else if (isLbOpen()) closeLightbox();
    } else if (isLbOpen() && !cartOpen && e.key === 'ArrowLeft') {
      navigateLightbox(-1);
    } else if (isLbOpen() && !cartOpen && e.key === 'ArrowRight') {
      navigateLightbox(1);
    } else if (e.key === 'Tab' && (isLbOpen() || cartOpen)) {
      // simple focus trap
      var scope = cartOpen ? drawer : lb;
      var f = scope.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      f = Array.prototype.filter.call(f, function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------------- Order thanks banner (same behavior as live site) ---------------- */
  window.dismissOrderBanner = function () {
    var b = document.getElementById('order-thanks-banner');
    if (b) b.classList.add('hidden');
  };

  if (new URLSearchParams(window.location.search).get('order') === 'thanks') {
    if (typeof saveCart === 'function') saveCart([]);
    var b = document.getElementById('order-thanks-banner');
    if (b) b.classList.remove('hidden');
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }

  openFromHash();
})();
