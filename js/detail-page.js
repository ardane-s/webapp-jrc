(function () {
  const {
    formatRupiah,
    getDisplayPrice,
    getStrikePrice,
    getWishlist,
    recordRecentlyViewed,
    searchMenu,
    toggleWishlist,
    updateCartItem
  } = window.JRC.api;

  let currentDish = null;
  let portionExtra = 0;
  let portionLabel = 'Regular';
  let spiceLabel = 'Sedang';
  let qty = 1;

  function updatePriceDisplay() {
    if (!currentDish) return;
    const unitPrice = getDisplayPrice(currentDish) + portionExtra;
    const total = unitPrice * qty;
    document.getElementById('detailPrice').textContent = formatRupiah(unitPrice);
    document.getElementById('detailAddCartBtn').textContent = `Tambah ke Keranjang · ${formatRupiah(total)}`;
  }

  function renderRelated(items, excludeId) {
    const grid = document.getElementById('relatedDishesGrid');
    if (!grid) return;
    grid.innerHTML = '';
    items
      .filter((i) => i.id !== excludeId)
      .slice(0, 3)
      .forEach((item) => {
        const card = document.createElement('article');
        card.className = 'dish-card';
        card.innerHTML = `
          <a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}" class="dish-card__media" style="display:block;">
            <img class="dish-card__img" src="${item.image_url}" alt="${item.name}" />
          </a>
          <h3 class="dish-card__title" style="min-height:auto;"><a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}">${item.name}</a></h3>
          <div class="dish-card__meta">${item.calories_kcal || 360} kkal · Stok ${item.stock_qty}</div>
          <div class="dish-card__footer">
            <span class="dish-card__price tnum">${formatRupiah(getDisplayPrice(item))}</span>
            <a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}" class="dish-card__cta">Lihat</a>
          </div>
        `;
        grid.appendChild(card);
      });
  }

  async function initDetailPage() {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('slug') || '';
    const { items = [] } = await searchMenu('');
    currentDish = (slug && items.find((i) => i.slug === slug)) || items[0];
    if (!currentDish) {
      const shell = document.querySelector('.detail-shell');
      if (shell) {
        shell.innerHTML = `
          <div style="background:var(--jrc-white);border:1px solid var(--jrc-border);border-radius:16px;padding:44px 28px;text-align:center;">
            <h1 style="font-family:var(--font-serif);margin:0 0 8px;">Menu Belum Tersedia</h1>
            <p style="margin:0 0 18px;color:var(--jrc-ink-muted);">Belum ada data produk di katalog. Silakan tambahkan menu melalui Admin Dashboard.</p>
            <a href="admin.html" class="btn btn--spice">Buka Admin Menu</a>
          </div>
        `;
      }
      return;
    }

    recordRecentlyViewed(currentDish.slug);
    document.title = `${currentDish.name} — Juragan Roti Canai`;

    document.getElementById('detailBreadcrumbCat').textContent = currentDish.category_name;
    document.getElementById('detailBreadcrumbName').textContent = currentDish.name;
    document.getElementById('detailKicker').textContent = `${currentDish.category_name}${currentDish.badge ? ' · ' + currentDish.badge : ''} · Sisa ${currentDish.stock_qty} porsi`;
    document.getElementById('detailTitle').textContent = currentDish.name;
    document.getElementById('detailRating').textContent = `★ ${currentDish.rating || 4.8}`;
    document.getElementById('detailReviews').textContent = `(${currentDish.review_count || 64} ulasan)`;
    document.getElementById('detailPrep').textContent = `${currentDish.prep_minutes || 12} mnt masak`;
    document.getElementById('detailDesc').textContent = currentDish.description;
    document.getElementById('detailStory').textContent = currentDish.story || currentDish.description;

    const mainImg = document.getElementById('detailMainImg');
    mainImg.src = currentDish.image_url;
    mainImg.alt = currentDish.name;

    const activePrice = getDisplayPrice(currentDish);
    const oldPrice = getStrikePrice(currentDish);
    const origEl = document.getElementById('detailOrigPrice');
    const discEl = document.getElementById('detailDiscountBadge');
    if (oldPrice > activePrice) {
      origEl.textContent = formatRupiah(oldPrice);
      const pct = Math.round((1 - activePrice / oldPrice) * 100);
      discEl.textContent = `HEMAT ${pct}%`;
      origEl.style.display = 'inline';
      discEl.style.display = 'inline-block';
    } else {
      origEl.style.display = 'none';
      discEl.style.display = 'none';
    }

    document.getElementById('nutCal').textContent = String(currentDish.calories_kcal || 360);
    document.getElementById('nutPro').textContent = `${currentDish.protein_g || 12}g`;
    document.getElementById('nutCarb').textContent = `${currentDish.carbs_g || 42}g`;
    document.getElementById('nutFat').textContent = `${currentDish.fat_g || 14}g`;

    const ingList = String(currentDish.ingredients || 'Tepung Terigu, Mentega Ghee, Rempah Kari').split(',');
    document.getElementById('ingredientsTags').innerHTML = ingList.map((i) => `<span class="tag-chip">${i.trim()}</span>`).join('');
    const allgList = String(currentDish.allergens || 'Gluten, Susu').split(',');
    document.getElementById('allergensTags').innerHTML = allgList.map((a) => `<span class="tag-chip">${a.trim()}</span>`).join('');

    document.querySelectorAll('[data-portion]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-portion]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        portionLabel = btn.dataset.portion;
        portionExtra = Number(btn.dataset.extra || 0);
        updatePriceDisplay();
      });
    });

    document.querySelectorAll('[data-spice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-spice]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        spiceLabel = btn.dataset.spice;
      });
    });

    const qtyEl = document.getElementById('detailQtyVal');
    document.getElementById('detailQtyDec').addEventListener('click', () => {
      qty = Math.max(1, qty - 1);
      qtyEl.textContent = String(qty);
      updatePriceDisplay();
    });
    document.getElementById('detailQtyInc').addEventListener('click', () => {
      qty = Math.min(currentDish.stock_qty || 20, qty + 1);
      qtyEl.textContent = String(qty);
      updatePriceDisplay();
    });

    const wishBtn = document.getElementById('detailWishBtn');
    const syncWish = () => {
      const liked = getWishlist().has(currentDish.id);
      wishBtn.textContent = liked ? '♥' : '♡';
      wishBtn.style.color = liked ? 'var(--jrc-spice)' : 'var(--jrc-ink)';
    };
    syncWish();
    wishBtn.addEventListener('click', () => {
      toggleWishlist(currentDish.id);
      syncWish();
    });

    const addConfigured = () => updateCartItem(currentDish.id, qty, { portionLabel, spiceLabel });

    document.getElementById('detailAddCartBtn').addEventListener('click', async () => {
      try {
        await addConfigured();
        window.JRC.toast?.(`${currentDish.name} ditambahkan ke keranjang`);
        window.JRC.openCartDrawer?.();
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    document.getElementById('detailBuyNowBtn').addEventListener('click', async () => {
      try {
        await addConfigured();
        window.location.href = 'checkout.html';
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    document.querySelectorAll('.detail-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        document.querySelectorAll('.detail-tab-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
        document.querySelectorAll('.detail-tab-panel').forEach((p) => p.classList.toggle('is-active', p.id === target));
      });
    });

    updatePriceDisplay();
    renderRelated(items, currentDish.id);
  }

  initDetailPage();
})();
