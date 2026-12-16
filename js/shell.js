(function () {
  const {
    fetchCart,
    formatRupiah,
    getCurrentUser,
    getDisplayPrice,
    getOrderNote,
    searchMenu,
    setOrderNote,
    updateCartItem
  } = window.JRC.api;

  function showToast(message) {
    let toast = document.getElementById('jrcToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'jrcToast';
      toast.className = 'jrc-toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('is-visible'), 2300);
  }

  window.JRC.toast = showToast;

  function injectCartDrawer() {
    if (document.getElementById('cartDrawerBackdrop')) return;
    document.body.insertAdjacentHTML(
      'beforeend',
      `
      <div class="cart-backdrop" id="cartDrawerBackdrop" aria-hidden="true">
        <aside class="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cartDrawerTitle">
          <div class="cart-drawer__head">
            <div class="cart-drawer__title-group">
              <h2 class="cart-drawer__title" id="cartDrawerTitle">Keranjang</h2>
              <span class="cart-drawer__count tnum" id="drawerCountBadge">0</span>
            </div>
            <button type="button" class="cart-drawer__close" id="closeCartDrawerBtn" aria-label="Tutup keranjang">&times;</button>
          </div>
          <div class="cart-drawer__body">
            <div id="drawerItemsList"></div>
            <div class="drawer-upsell" id="drawerUpsellWrap" hidden>
              <p class="drawer-upsell__label">Lengkapi Sajianmu</p>
              <div class="drawer-upsell__card" id="drawerUpsellCard"></div>
            </div>
            <label class="drawer-note" id="drawerNoteWrap">
              Catatan Dapur (Opsional)
              <textarea id="drawerOrderNote" placeholder="Contoh: Kuah kari dipisah, sambal ekstra..."></textarea>
            </label>
          </div>
          <div class="cart-drawer__foot">
            <div class="cart-drawer__subtotal">
              <span>Subtotal</span>
              <span class="tnum" id="drawerSubtotal">Rp 0</span>
            </div>
            <p class="cart-drawer__hint">Gratis ongkir untuk pesanan di atas Rp 75.000</p>
            <div class="cart-drawer__actions">
              <a href="checkout.html" class="btn btn--spice" id="drawerCheckoutLink">Lanjut ke Checkout</a>
              <a href="menu.html" class="btn btn--outline" id="drawerBrowseLink">Jelajahi Menu</a>
            </div>
          </div>
        </aside>
      </div>
      `
    );
  }

  function renderDrawer(cartData) {
    const { items = [], totalQty = 0 } = cartData;
    const badge = document.getElementById('cartBadge');
    const drawerBadge = document.getElementById('drawerCountBadge');
    const listEl = document.getElementById('drawerItemsList');
    const subtotalEl = document.getElementById('drawerSubtotal');
    const checkoutLink = document.getElementById('drawerCheckoutLink');
    const noteWrap = document.getElementById('drawerNoteWrap');
    const upsellWrap = document.getElementById('drawerUpsellWrap');

    if (badge) {
      badge.textContent = String(totalQty);
      badge.classList.toggle('is-empty', totalQty <= 0);
    }
    if (drawerBadge) drawerBadge.textContent = String(totalQty);
    if (!listEl || !subtotalEl) return;

    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="search-results__empty" style="background:var(--jrc-white);border:1px dashed var(--jrc-border-strong);border-radius:12px;padding:24px 16px;">
          <strong style="display:block;color:var(--jrc-ink);margin-bottom:4px;">Keranjang masih kosong</strong>
          Belum ada produk yang ditambahkan. Pilih roti canai favorit Anda terlebih dahulu.
        </div>
      `;
      subtotalEl.textContent = formatRupiah(0);
      if (checkoutLink) checkoutLink.style.display = 'none';
      if (noteWrap) noteWrap.style.display = 'none';
      if (upsellWrap) upsellWrap.hidden = true;
      return;
    }

    if (checkoutLink) checkoutLink.style.display = 'inline-flex';
    if (noteWrap) noteWrap.style.display = 'flex';
    if (upsellWrap && upsellWrap.dataset.ready === '1') upsellWrap.hidden = false;

    let total = 0;
    listEl.innerHTML = '';

    for (const item of items) {
      const lineTotal = Number(item.price_idr) * Number(item.quantity);
      total += lineTotal;

      const card = document.createElement('div');
      card.className = 'drawer-item';

      const img = document.createElement('img');
      img.className = 'drawer-item__img';
      img.src = item.image_url || 'assets/images/canai-kari-platter.svg';
      img.alt = item.name;

      const body = document.createElement('div');
      const top = document.createElement('div');
      top.className = 'drawer-item__top';

      const title = document.createElement('h3');
      title.className = 'drawer-item__name';
      title.textContent = item.name;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.style.cssText = 'border:none;background:transparent;color:#6f6961;cursor:pointer;font-size:1rem;padding:0 2px;';
      removeBtn.setAttribute('aria-label', `Hapus ${item.name}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        updateCartItem(item.menu_item_id, -Number(item.quantity), {
          portionLabel: item.portion_label,
          spiceLabel: item.spice_label
        });
      });

      top.append(title, removeBtn);

      const meta = document.createElement('div');
      meta.className = 'drawer-item__meta';
      meta.textContent = `${item.portion_label || 'Regular'} · ${item.spice_label || 'Sedang'}`;

      const bottom = document.createElement('div');
      bottom.className = 'drawer-item__bottom';

      const stepper = document.createElement('div');
      stepper.className = 'qty-stepper';

      const dec = document.createElement('button');
      dec.type = 'button';
      dec.textContent = '−';
      dec.setAttribute('aria-label', `Kurangi ${item.name}`);
      dec.addEventListener('click', () =>
        updateCartItem(item.menu_item_id, -1, {
          portionLabel: item.portion_label,
          spiceLabel: item.spice_label
        })
      );

      const qty = document.createElement('span');
      qty.className = 'tnum';
      qty.textContent = String(item.quantity);

      const inc = document.createElement('button');
      inc.type = 'button';
      inc.textContent = '+';
      inc.setAttribute('aria-label', `Tambah ${item.name}`);
      inc.addEventListener('click', async () => {
        try {
          await updateCartItem(item.menu_item_id, 1, {
            portionLabel: item.portion_label,
            spiceLabel: item.spice_label
          });
        } catch (err) {
          showToast(err.message);
        }
      });

      stepper.append(dec, qty, inc);

      const priceEl = document.createElement('span');
      priceEl.className = 'drawer-item__price tnum';
      priceEl.textContent = formatRupiah(lineTotal);

      bottom.append(stepper, priceEl);
      body.append(top, meta, bottom);
      card.append(img, body);
      listEl.appendChild(card);
    }

    subtotalEl.textContent = formatRupiah(total);
  }

  function openDrawer(open) {
    const backdrop = document.getElementById('cartDrawerBackdrop');
    if (!backdrop) return;
    backdrop.classList.toggle('is-open', open);
    backdrop.setAttribute('aria-hidden', String(!open));
  }

  window.JRC.openCartDrawer = () => openDrawer(true);

  function bindNavSearch() {
    const wrapEl = document.getElementById('desktopSearchWrap');
    const boxEl = wrapEl?.querySelector('.nav-search__box');
    const inputEl = document.getElementById('navSearchInput');
    const resultsEl = document.getElementById('searchResults');
    if (!inputEl || !resultsEl || !wrapEl) return;

    boxEl?.addEventListener('click', () => {
      wrapEl.classList.add('is-expanded');
      inputEl.focus();
    });

    let timer = null;
    const render = async (query) => {
      if (!query.trim()) {
        resultsEl.classList.remove('is-open');
        return;
      }
      const { items = [], source } = await searchMenu(query);
      resultsEl.innerHTML = `<div class="search-results__meta">Menu (${source === 'postgresql' ? 'PostgreSQL' : 'Preview'})</div>`;
      if (items.length === 0) {
        resultsEl.innerHTML += '<div class="search-results__empty">Menu tidak ditemukan.</div>';
      } else {
        for (const item of items.slice(0, 5)) {
          const row = document.createElement('div');
          row.className = 'search-results__item';
          row.innerHTML = `
            <a href="menu-detail.html?slug=${encodeURIComponent(item.slug)}">
              <div class="search-results__title">${item.name}</div>
              <div class="search-results__price tnum">${formatRupiah(getDisplayPrice(item))}</div>
            </a>
          `;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'search-results__add';
          btn.textContent = '+ Keranjang';
          btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            try {
              await updateCartItem(item.id, 1);
              showToast(`${item.name} ditambahkan`);
            } catch (err) {
              showToast(err.message);
            }
          });
          row.appendChild(btn);
          resultsEl.appendChild(row);
        }
      }
      resultsEl.classList.add('is-open');
    };

    inputEl.addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => render(e.target.value), 160);
    });
    inputEl.addEventListener('focus', () => {
      wrapEl.classList.add('is-expanded');
      if (inputEl.value.trim()) render(inputEl.value);
    });
    inputEl.addEventListener('blur', () => {
      if (!inputEl.value.trim()) wrapEl.classList.remove('is-expanded');
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#desktopSearchWrap')) {
        resultsEl.classList.remove('is-open');
        if (!inputEl.value.trim()) wrapEl.classList.remove('is-expanded');
      }
    });
  }

  function bindNavLinks() {
    const links = document.querySelectorAll('.nav-links .nav-links__link');
    links.forEach((link) => {
      link.addEventListener('click', () => {
        const href = link.getAttribute('href') || '';
        if (href.startsWith('#')) {
          links.forEach((l) => l.classList.remove('is-active'));
          link.classList.add('is-active');
        }
      });
    });
  }

  function syncUserPill() {
    const user = getCurrentUser();
    const accountLabel = document.getElementById('navAccountLabel');
    const accountLink = document.getElementById('navAccountLink');
    if (user && accountLabel && accountLink) {
      accountLabel.textContent = user.first_name || 'Akun';
      accountLink.href = user.role === 'admin' ? 'admin.html' : 'account.html';
    }
  }

  async function initShell() {
    injectCartDrawer();
    syncUserPill();
    bindNavSearch();
    bindNavLinks();

    const noteInput = document.getElementById('drawerOrderNote');
    if (noteInput) {
      noteInput.value = getOrderNote();
      noteInput.addEventListener('input', (e) => setOrderNote(e.target.value));
    }

    document.getElementById('cartToggleBtn')?.addEventListener('click', () => openDrawer(true));
    document.getElementById('closeCartDrawerBtn')?.addEventListener('click', () => openDrawer(false));
    document.getElementById('cartDrawerBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'cartDrawerBackdrop') openDrawer(false);
    });
    const upsellWrap = document.getElementById('drawerUpsellWrap');
    const upsellCard = document.getElementById('drawerUpsellCard');
    if (upsellWrap && upsellCard) {
      searchMenu('').then(({ items = [] }) => {
        const drink = items.find((m) => m.category_slug === 'minuman') || items[0];
        if (!drink) {
          upsellWrap.dataset.ready = '0';
          upsellWrap.hidden = true;
          return;
        }
        upsellWrap.dataset.ready = '1';
        upsellCard.innerHTML = `
          <img src="${drink.image_url || 'assets/images/canai-stack.svg'}" alt="${drink.name}" />
          <div class="drawer-upsell__info">
            <div class="drawer-upsell__name">${drink.name}</div>
            <div class="drawer-upsell__price tnum">${formatRupiah(getDisplayPrice(drink))}</div>
          </div>
          <button type="button" class="btn btn--outline" id="drawerUpsellBtn" style="padding:7px 12px;font-size:0.76rem;">+ Tambah</button>
        `;
        document.getElementById('drawerUpsellBtn')?.addEventListener('click', async () => {
          try {
            await updateCartItem(drink.id, 1);
            showToast(`${drink.name} ditambahkan`);
          } catch (err) {
            showToast(err.message);
          }
        });
        fetchCart().then((c) => {
          upsellWrap.hidden = !(c?.items?.length > 0);
        });
      });
    }

    const mobileBtn = document.getElementById('mobileMenuBtn');
    const mobileDrawer = document.getElementById('mobileDrawer');
    mobileBtn?.addEventListener('click', () => {
      const open = !mobileDrawer.classList.contains('is-open');
      mobileDrawer.classList.toggle('is-open', open);
      mobileBtn.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        openDrawer(false);
        mobileDrawer?.classList.remove('is-open');
      }
    });

    renderDrawer(await fetchCart());
    window.addEventListener('jrc:cart-updated', (e) => {
      if (e.detail) renderDrawer(e.detail);
    });
  }

  initShell();
})();
