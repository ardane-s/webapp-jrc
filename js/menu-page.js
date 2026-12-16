(function () {
  const {
    formatRupiah,
    getDisplayPrice,
    getRecentlyViewed,
    getStrikePrice,
    getWishlist,
    searchMenu,
    toggleWishlist,
    updateCartItem
  } = window.JRC.api;

  const gridEl = document.getElementById('fullMenuGrid');
  const recentEl = document.getElementById('recentlyViewedGrid');
  const countEl = document.getElementById('menuCountLabel');
  const searchInput = document.getElementById('fullMenuSearchInput');
  const sortSelect = document.getElementById('menuSortSelect');
  const priceRange = document.getElementById('priceRangeInput');
  const priceRangeLabel = document.getElementById('priceRangeValue');
  const resetBtn = document.getElementById('resetFiltersBtn');

  let allItems = [];

  function renderCard(item) {
    const wishlist = getWishlist();
    const liked = wishlist.has(item.id);
    const activePrice = getDisplayPrice(item);
    const oldPrice = getStrikePrice(item);

    const card = document.createElement('article');
    card.className = 'menu-card';
    card.innerHTML = `
      <div class="menu-card__media">
        <a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}">
          <img src="${item.image_url}" alt="${item.name}" loading="lazy" />
        </a>
        ${item.badge ? `<span class="menu-card__badge">${item.badge}</span>` : ''}
        <button type="button" class="menu-card__wish ${liked ? 'is-liked' : ''}" aria-label="Favorit ${item.name}">
          ${liked ? '♥' : '♡'}
        </button>
      </div>
      <h3 class="menu-card__title"><a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}">${item.name}</a></h3>
      <p class="menu-card__desc">${item.description}</p>
      <div class="menu-card__meta">★ ${item.rating || 4.8} (${item.review_count || 32}) · Stok ${item.stock_qty}</div>
      <div class="menu-card__foot">
        <div>
          ${oldPrice > activePrice ? `<div style="font-size:0.72rem;color:var(--jrc-ink-muted);text-decoration:line-through;" class="tnum">${formatRupiah(oldPrice)}</div>` : ''}
          <span class="menu-card__price tnum">${formatRupiah(activePrice)}</span>
        </div>
        <button type="button" class="menu-card__add" aria-label="Tambah ${item.name} ke keranjang">+</button>
      </div>
    `;

    card.querySelector('.menu-card__wish').addEventListener('click', (e) => {
      const next = toggleWishlist(item.id);
      const isLiked = next.has(item.id);
      e.currentTarget.classList.toggle('is-liked', isLiked);
      e.currentTarget.textContent = isLiked ? '♥' : '♡';
    });

    card.querySelector('.menu-card__add').addEventListener('click', async () => {
      try {
        await updateCartItem(item.id, 1);
        window.JRC.toast?.(`${item.name} ditambahkan`);
        window.JRC.openCartDrawer?.();
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    return card;
  }

  function applyFilters() {
    if (!gridEl) return;
    const query = (searchInput?.value || '').trim().toLowerCase();
    const checkedCats = Array.from(document.querySelectorAll('input[name="category"]:checked')).map((el) => el.value);
    const maxPrice = Number(priceRange?.value || 50000);
    const spiceFilter = document.querySelector('input[name="spice"]:checked')?.value || 'all';
    const sortBy = sortSelect?.value || 'popular';

    let filtered = allItems.filter((item) => {
      if (checkedCats.length > 0 && !checkedCats.includes('') && !checkedCats.includes(item.category_slug)) return false;
      if (getDisplayPrice(item) > maxPrice) return false;
      if (spiceFilter === 'spicy' && !item.is_spicy) return false;
      if (spiceFilter === 'mild' && item.is_spicy) return false;
      if (query) {
        const hay = `${item.name} ${item.description} ${item.category_name}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      filtered.sort((a, b) => getDisplayPrice(a) - getDisplayPrice(b));
    } else if (sortBy === 'price-desc') {
      filtered.sort((a, b) => getDisplayPrice(b) - getDisplayPrice(a));
    } else {
      filtered.sort((a, b) => Number(b.review_count || 0) - Number(a.review_count || 0));
    }

    if (countEl) countEl.textContent = `${filtered.length} Menu Ditemukan`;
    gridEl.innerHTML = '';
    if (filtered.length === 0) {
      gridEl.innerHTML =
        allItems.length === 0
          ? `<div class="search-results__empty" style="grid-column:1/-1;background:#fff;border:1px solid var(--jrc-border);border-radius:12px;padding:42px 24px;">
              <strong style="display:block;font-size:1rem;margin-bottom:6px;color:var(--jrc-ink);">Katalog Menu Masih Kosong</strong>
              <p style="margin:0 0 16px;">Belum ada produk yang ditambahkan. Tambahkan menu asli beserta fotonya melalui Admin Dashboard.</p>
              <a href="admin.html" class="btn btn--spice">Buka Admin Menu</a>
             </div>`
          : '<div class="search-results__empty" style="grid-column:1/-1;background:#fff;border:1px solid var(--jrc-border);border-radius:12px;padding:36px;">Tidak ada menu yang cocok dengan filter Anda.</div>';
      return;
    }
    filtered.forEach((item) => gridEl.appendChild(renderCard(item)));
  }

  function renderRecentlyViewed() {
    const recentSection = document.getElementById('recentlyViewedSection');
    if (!recentEl || !recentSection) return;
    const slugs = getRecentlyViewed();
    const matched = slugs.map((slug) => allItems.find((i) => i.slug === slug)).filter(Boolean);
    if (matched.length === 0) {
      recentSection.hidden = true;
      return;
    }
    recentSection.hidden = false;
    recentEl.innerHTML = '';
    matched.forEach((found) => recentEl.appendChild(renderCard(found)));
  }

  async function initMenuPage() {
    const params = new URLSearchParams(window.location.search);
    const initialCat = params.get('category');
    if (initialCat) {
      const allBox = document.querySelector('input[name="category"][value=""]');
      const targetBox = document.querySelector(`input[name="category"][value="${initialCat}"]`);
      if (allBox && targetBox) {
        allBox.checked = false;
        targetBox.checked = true;
      }
    }

    const { items = [] } = await searchMenu('');
    allItems = items;
    applyFilters();
    renderRecentlyViewed();

    searchInput?.addEventListener('input', applyFilters);
    document.getElementById('fullMenuSearchForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      applyFilters();
    });
    sortSelect?.addEventListener('change', applyFilters);
    priceRange?.addEventListener('input', () => {
      if (priceRangeLabel) priceRangeLabel.textContent = formatRupiah(priceRange.value);
      applyFilters();
    });

    document.querySelectorAll('input[name="category"]').forEach((box) => {
      box.addEventListener('change', () => {
        if (box.value === '' && box.checked) {
          document.querySelectorAll('input[name="category"]:not([value=""])').forEach((other) => (other.checked = false));
        } else if (box.value !== '' && box.checked) {
          const allBox = document.querySelector('input[name="category"][value=""]');
          if (allBox) allBox.checked = false;
        }
        applyFilters();
      });
    });

    document.querySelectorAll('input[name="spice"]').forEach((radio) => radio.addEventListener('change', applyFilters));

    resetBtn?.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      if (priceRange) {
        priceRange.value = '50000';
        if (priceRangeLabel) priceRangeLabel.textContent = formatRupiah(50000);
      }
      document.querySelectorAll('input[name="category"]').forEach((el) => (el.checked = el.value === ''));
      const allSpice = document.querySelector('input[name="spice"][value="all"]');
      if (allSpice) allSpice.checked = true;
      applyFilters();
    });
  }

  initMenuPage();
})();
