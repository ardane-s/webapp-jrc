(function () {
  const {
    ALLOWED_TRANSITIONS,
    CATEGORY_NAMES,
    createAdminUser,
    createMenuItem,
    createPromo,
    deleteMenuItem,
    deletePromo,
    fetchAdminOverview,
    fetchHealth,
    fetchOrders,
    fetchPromos,
    fetchSettings,
    formatRupiah,
    getCurrentUser,
    getDisplayPrice,
    logoutUser,
    searchMenu,
    updateAdminUser,
    updateMenuItem,
    updateOrderStatus,
    updatePromo,
    updateSettings,
    uploadMenuPhoto
  } = window.JRC.api;

  const STATUS_LABELS = {
    pending: 'Pending',
    preparing: 'Dipanggang',
    ready: 'Siap / Antar',
    completed: 'Selesai',
    cancelled: 'Dibatalkan'
  };

  const TAB_TITLES = {
    tabOverview: { title: 'Ringkasan Toko', subtitle: 'Statistik penjualan, antrian dapur, dan ringkasan stok menu hari ini.' },
    tabOrders: { title: 'Pesanan & Kasir', subtitle: 'Kelola status pesanan pelanggan dan cetak struk dapur.' },
    tabMenus: { title: 'Katalog Menu', subtitle: 'Tambah, ubah, atur stok, Flash Sale, dan upload foto produk.' },
    tabPromos: { title: 'Promo & Voucher', subtitle: 'Atur kode voucher diskon dan gratis ongkir untuk checkout.' },
    tabTeam: { title: 'Akun & Pelanggan', subtitle: 'Kelola akun staf, admin, dan pantau aktivitas member.' },
    tabSettings: { title: 'Pengaturan Toko', subtitle: 'Atur nama outlet, jam buka, kontak WhatsApp, dan tarif ongkir.' }
  };

  const REAL_FLAVOR_PRESETS = [
    { name: 'Roti Canai Original', cat: 'canai-gurih', price: 12000, spicy: false },
    { name: 'Roti Canai Kari', cat: 'canai-gurih', price: 16000, spicy: true },
    { name: 'Roti Canai Mozzarela', cat: 'canai-gurih', price: 22000, spicy: false },
    { name: 'Roti Canai Beef', cat: 'canai-gurih', price: 25000, spicy: true },
    { name: 'Roti Canai Chicken', cat: 'canai-gurih', price: 23000, spicy: false },
    { name: 'Roti Canai Coklat', cat: 'canai-manis', price: 15000, spicy: false },
    { name: 'Roti Canai Choco Crunchy', cat: 'canai-manis', price: 18000, spicy: false },
    { name: 'Roti Canai Oreo', cat: 'canai-manis', price: 17000, spicy: false },
    { name: 'Roti Canai Milo', cat: 'canai-manis', price: 16000, spicy: false },
    { name: 'Roti Canai Keju', cat: 'canai-manis', price: 16000, spicy: false },
    { name: 'Roti Canai Keju - Coklat', cat: 'canai-manis', price: 19000, spicy: false },
    { name: 'Roti Canai Green Tea', cat: 'canai-glaze', price: 18000, spicy: false },
    { name: 'Roti Canai Tiramisu', cat: 'canai-glaze', price: 18000, spicy: false },
    { name: 'Roti Canai Vanilla', cat: 'canai-glaze', price: 17000, spicy: false }
  ];

  let orders = [];
  let menuItems = [];
  let promos = [];
  let settings = {};
  let overviewData = null;
  let selectedOrderCode = null;
  let statusFilter = 'all';
  let chartMetric = 'revenue';

  const modalEl = document.getElementById('menuEditorModal');
  const formEl = document.getElementById('adminMenuForm');
  const editingIdInput = document.getElementById('editingMenuId');
  const photoPreview = document.getElementById('menuPhotoPreview');
  const photoDropText = document.getElementById('photoDropText');
  const imageUrlInput = document.getElementById('menuImageUrlInput');
  const flashCheck = document.getElementById('isFlashSaleCheck');
  const flashPriceWrap = document.getElementById('flashPriceWrap');

  function activateTab(tabId) {
    document.querySelectorAll('.admin-nav__btn[data-admin-tab]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.adminTab === tabId);
    });
    document.querySelectorAll('.admin-tab-view').forEach((v) => {
      v.classList.toggle('is-active', v.id === tabId);
    });
    const meta = TAB_TITLES[tabId];
    if (meta) {
      document.getElementById('topbarTitle').textContent = meta.title;
      document.getElementById('topbarSubtitle').textContent = meta.subtitle;
    }
  }

  function setMenuModalOpen(open) {
    modalEl?.classList.toggle('is-open', open);
  }

  function setPhotoPreview(url) {
    if (!photoPreview || !photoDropText) return;
    if (url) {
      photoPreview.src = url;
      photoPreview.classList.add('is-visible');
      photoDropText.innerHTML = '<strong>Foto terpasang</strong> · Klik untuk mengganti foto';
    } else {
      photoPreview.removeAttribute('src');
      photoPreview.classList.remove('is-visible');
      photoDropText.innerHTML = '<strong>Klik untuk upload foto produk</strong> (PNG / JPG / WEBP, maks 5 MB)';
    }
  }

  function resetCrudForm() {
    if (!formEl) return;
    formEl.reset();
    editingIdInput.value = '';
    setPhotoPreview('');
    flashPriceWrap.style.display = 'none';
    document.getElementById('crudFormHeading').textContent = 'Tambah Menu Baru';
    document.getElementById('submitMenuBtn').textContent = 'Simpan Menu';
  }

  function openEditModal(item) {
    if (!formEl || !item) return;
    editingIdInput.value = String(item.id);
    formEl.querySelector('[name="name"]').value = item.name || '';
    formEl.querySelector('[name="categorySlug"]').value = item.category_slug || 'canai-gurih';
    formEl.querySelector('[name="badge"]').value = item.badge || '';
    formEl.querySelector('[name="priceIdr"]').value = item.price_idr || '';
    formEl.querySelector('[name="originalPriceIdr"]').value = item.original_price_idr || 0;
    formEl.querySelector('[name="stockQty"]').value = item.stock_qty ?? 20;
    formEl.querySelector('[name="isSpicy"]').checked = Boolean(item.is_spicy);
    formEl.querySelector('[name="description"]').value = item.description || '';

    const isFlash = Boolean(item.is_flash_sale);
    flashCheck.checked = isFlash;
    flashPriceWrap.style.display = isFlash ? 'block' : 'none';
    document.getElementById('flashPriceInput').value = item.flash_price_idr || '';

    imageUrlInput.value = item.image_url || '';
    setPhotoPreview(item.image_url || '');

    document.getElementById('crudFormHeading').textContent = `Edit Menu: ${item.name}`;
    document.getElementById('submitMenuBtn').textContent = 'Simpan Perubahan';
    setMenuModalOpen(true);
  }

  function renderPresets() {
    const wrap = document.getElementById('flavorPresets');
    if (!wrap || !formEl) return;
    wrap.innerHTML = '';
    REAL_FLAVOR_PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-chip';
      btn.textContent = p.name.replace('Roti Canai ', '');
      btn.addEventListener('click', () => {
        resetCrudForm();
        formEl.querySelector('[name="name"]').value = p.name;
        formEl.querySelector('[name="categorySlug"]').value = p.cat;
        formEl.querySelector('[name="priceIdr"]').value = p.price;
        formEl.querySelector('[name="isSpicy"]').checked = p.spicy;
      });
      wrap.appendChild(btn);
    });
  }

  function renderDailyChart(ov) {
    const chartEl = document.getElementById('dailyStatsChart');
    const footEl = document.getElementById('dailyStatsFoot');
    if (!chartEl || !footEl) return;

    const stats = ov?.dailyStats || [];
    const vals = stats.map((d) => (chartMetric === 'orders' ? Number(d.ordersCount || 0) : Number(d.revenue || 0)));
    const maxVal = Math.max(1, ...vals);
    const total7Days = vals.reduce((s, v) => s + v, 0);

    chartEl.innerHTML = stats
      .map((d, idx) => {
        const val = vals[idx];
        const pct = total7Days > 0 ? Math.max(6, Math.round((val / maxVal) * 100)) : 3;
        const labelText = val === 0 ? '0' : chartMetric === 'orders' ? `${val}` : `${Math.round(val / 1000)}rb`;
        return `
          <div class="chart-col" title="${d.label}: ${chartMetric === 'orders' ? `${val} order` : formatRupiah(val)}">
            <span class="chart-col__val tnum">${labelText}</span>
            <div class="chart-col__track"><div class="chart-col__fill" style="height:${pct}%;"></div></div>
            <span class="chart-col__lbl">${d.label.split(' ')[0]}</span>
          </div>
        `;
      })
      .join('');

    footEl.innerHTML = `
      <span>Total 7 Hari: <strong>${chartMetric === 'orders' ? `${total7Days} order` : formatRupiah(total7Days)}</strong></span>
      <span>${total7Days === 0 ? 'Belum ada transaksi minggu ini' : 'Dari transaksi non-batal'}</span>
    `;
  }

  function renderOverview() {
    const k = overviewData?.kpis || {
      totalRevenue: 0,
      totalOrders: 0,
      cancelledCount: 0,
      pendingCount: 0,
      preparingCount: 0,
      readyCount: 0,
      availableMenu: menuItems.filter((m) => m.is_available).length,
      totalMenu: menuItems.length,
      flashSaleCount: menuItems.filter((m) => m.is_flash_sale).length,
      lowStockCount: menuItems.filter((m) => Number(m.stock_qty) <= 10).length,
      avgOrderValue: 0,
      completionRate: 0
    };

    document.getElementById('kpiRevenue').textContent = formatRupiah(k.totalRevenue);
    document.getElementById('kpiRevenueSub').textContent = `${k.totalOrders - k.cancelledCount} transaksi valid`;

    const activeQueue = k.pendingCount + k.preparingCount + k.readyCount;
    document.getElementById('kpiActiveQueue').textContent = String(activeQueue);
    document.getElementById('kpiQueueSub').textContent = `${k.pendingCount} pending · ${k.preparingCount + k.readyCount} diproses`;

    document.getElementById('kpiMenuCount').textContent = `${k.availableMenu} / ${k.totalMenu}`;
    document.getElementById('kpiMenuSub').textContent = `${k.flashSaleCount} Flash Sale · ${k.lowStockCount} stok menipis`;

    document.getElementById('kpiAov').textContent = formatRupiah(k.avgOrderValue);
    document.getElementById('kpiCompletionSub').textContent = `Penyelesaian ${k.completionRate}%`;

    renderDailyChart(overviewData);

    // Kitchen queue + Low stock concise list
    const queueBox = document.getElementById('dashKitchenQueueBox');
    const activeOrders = orders.filter((o) => ['pending', 'preparing', 'ready'].includes(o.status));
    if (queueBox) {
      if (activeOrders.length === 0) {
        queueBox.innerHTML = '<div class="empty-panel">Tidak ada antrian pesanan aktif saat ini.</div>';
      } else {
        queueBox.innerHTML = activeOrders
          .slice(0, 4)
          .map((o) => {
            const nextStep = (ALLOWED_TRANSITIONS[o.status] || []).find((st) => st !== 'cancelled');
            return `
              <div class="dash-row">
                <div>
                  <strong>#${o.order_code} · ${o.customer_name}</strong>
                  <div style="font-size:0.74rem;color:var(--jrc-ink-muted);">${(o.items || []).length} item · ${o.order_type || 'delivery'}</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="status-badge status-badge--${o.status}">${STATUS_LABELS[o.status] || o.status}</span>
                  ${nextStep ? `<button type="button" class="quick-btn dash-advance-btn" data-code="${o.order_code}" data-next="${nextStep}">→ ${STATUS_LABELS[nextStep]}</button>` : ''}
                </div>
              </div>
            `;
          })
          .join('');
        queueBox.querySelectorAll('.dash-advance-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            await updateOrderStatus(btn.dataset.code, btn.dataset.next);
            await refreshAllData();
          });
        });
      }
    }

    const stockBox = document.getElementById('dashStockAlertBox');
    const lowStockList = menuItems.filter((m) => Number(m.stock_qty) <= 10);
    if (stockBox) {
      stockBox.innerHTML =
        lowStockList.length === 0
          ? ''
          : `<div style="font-size:0.76rem;font-weight:700;color:var(--jrc-danger);margin-bottom:6px;">Stok Kritis (&le; 10 porsi)</div>` +
            lowStockList
              .slice(0, 3)
              .map(
                (m) => `
              <div class="dash-row">
                <span>${m.name} (${m.stock_qty} porsi)</span>
                <button type="button" class="quick-btn dash-restock-btn" data-id="${m.id}">+10 Stok</button>
              </div>
            `
              )
              .join('');

      stockBox.querySelectorAll('.dash-restock-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const item = menuItems.find((m) => m.id === Number(btn.dataset.id));
          if (!item) return;
          await updateMenuItem(item.id, { stockQty: Number(item.stock_qty) + 10 });
          await refreshAllData();
        });
      });
    }

    const catBox = document.getElementById('categoryBreakdownBox');
    if (catBox) {
      const cats = overviewData?.categoryBreakdown || Object.entries(CATEGORY_NAMES).map(([slug, name]) => ({ slug, name, menuCount: 0, soldQty: 0, revenue: 0 }));
      const maxCat = Math.max(1, ...cats.map((c) => Number(c.soldQty || c.menuCount || 0)));
      const useCount = cats.every((c) => Number(c.soldQty || 0) === 0);
      catBox.innerHTML = cats
        .map((c) => {
          const val = useCount ? Number(c.menuCount || 0) : Number(c.soldQty || 0);
          const pct = Math.max(6, Math.round((val / maxCat) * 100));
          return `
            <div>
              <div class="breakdown-row__top">
                <strong>${c.name}</strong>
                <span class="tnum" style="color:var(--jrc-ink-muted);">${c.menuCount} menu · ${c.soldQty} terjual</span>
              </div>
              <div class="breakdown-track"><div class="breakdown-fill" style="width:${pct}%;"></div></div>
            </div>
          `;
        })
        .join('');
    }

    const recentBox = document.getElementById('adminRecentOrdersBox');
    if (recentBox) {
      recentBox.innerHTML =
        orders.length === 0
          ? '<div class="empty-panel">Belum ada transaksi masuk.</div>'
          : orders
              .slice(0, 5)
              .map(
                (o) => `
              <div class="dash-row">
                <div>
                  <strong>#${o.order_code} · ${o.customer_name}</strong>
                  <div style="font-size:0.74rem;color:var(--jrc-ink-muted);">${STATUS_LABELS[o.status] || o.status}</div>
                </div>
                <strong class="tnum" style="color:var(--jrc-spice);">${formatRupiah(o.total_idr)}</strong>
              </div>
            `
              )
              .join('');
    }
  }

  function renderMenuCrud() {
    const tbody = document.getElementById('adminMenuTableBody');
    const emptyEl = document.getElementById('adminMenuEmpty');
    const tableEl = document.getElementById('adminMenuTable');
    const q = (document.getElementById('adminMenuSearch')?.value || '').trim().toLowerCase();
    const cat = document.getElementById('adminCategoryFilter')?.value || '';

    document.getElementById('navMenuBadge').textContent = String(menuItems.length);
    document.getElementById('tableMenuCount').textContent = String(menuItems.length);

    const filtered = menuItems.filter((item) => {
      if (cat && item.category_slug !== cat) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!tbody || !emptyEl || !tableEl) return;
    if (filtered.length === 0) {
      tableEl.style.display = 'none';
      emptyEl.style.display = 'block';
      return;
    }

    tableEl.style.display = 'table';
    emptyEl.style.display = 'none';
    tbody.innerHTML = '';

    filtered.forEach((item) => {
      const tr = document.createElement('tr');
      const activePrice = getDisplayPrice(item);
      tr.innerHTML = `
        <td>
          ${item.image_url ? `<img src="${item.image_url}" alt="${item.name}" class="table-thumb" />` : `<div class="table-thumb"></div>`}
        </td>
        <td>
          <strong>${item.name}</strong>
          ${item.badge ? `<div style="font-size:0.7rem;color:var(--jrc-spice);font-weight:700;">${item.badge}</div>` : ''}
        </td>
        <td>${item.category_name || item.category_slug}</td>
        <td class="tnum">
          <strong>${formatRupiah(activePrice)}</strong>
          ${item.is_flash_sale && Number(item.flash_price_idr) > 0 ? `<div style="font-size:0.7rem;color:var(--jrc-ink-muted);text-decoration:line-through;">${formatRupiah(item.price_idr)}</div>` : ''}
        </td>
        <td class="tnum">
          <div style="display:inline-flex;align-items:center;gap:4px;">
            <button type="button" class="status-tab stock-dec-btn" style="padding:2px 8px;">−</button>
            <span>${item.stock_qty}</span>
            <button type="button" class="status-tab stock-inc-btn" style="padding:2px 8px;">+</button>
          </div>
        </td>
        <td>
          <button type="button" class="status-tab toggle-flash-btn ${item.is_flash_sale ? 'is-active' : ''}">
            ${item.is_flash_sale ? 'Aktif' : 'Normal'}
          </button>
        </td>
        <td>
          <button type="button" class="status-tab toggle-avail-btn">${item.is_available ? 'Tersedia' : 'Habis'}</button>
        </td>
        <td>
          <div style="display:flex;gap:8px;">
            <button type="button" class="quick-btn edit-menu-btn">Edit</button>
            <button type="button" class="quick-btn del-menu-btn" style="color:var(--jrc-danger);">Hapus</button>
          </div>
        </td>
      `;

      tr.querySelector('.stock-dec-btn').addEventListener('click', async () => {
        await updateMenuItem(item.id, { stockQty: Math.max(0, Number(item.stock_qty) - 1) });
        await refreshAllData();
      });
      tr.querySelector('.stock-inc-btn').addEventListener('click', async () => {
        await updateMenuItem(item.id, { stockQty: Number(item.stock_qty) + 5 });
        await refreshAllData();
      });
      tr.querySelector('.toggle-flash-btn').addEventListener('click', async () => {
        if (!item.is_flash_sale && (!item.flash_price_idr || Number(item.flash_price_idr) >= Number(item.price_idr))) {
          const suggested = Math.max(1000, Math.round(Number(item.price_idr) * 0.85));
          await updateMenuItem(item.id, { isFlashSale: true, flashPriceIdr: suggested });
        } else {
          await updateMenuItem(item.id, { isFlashSale: !item.is_flash_sale });
        }
        await refreshAllData();
      });
      tr.querySelector('.toggle-avail-btn').addEventListener('click', async () => {
        await updateMenuItem(item.id, { isAvailable: !item.is_available });
        await refreshAllData();
      });
      tr.querySelector('.edit-menu-btn').addEventListener('click', () => openEditModal(item));
      tr.querySelector('.del-menu-btn').addEventListener('click', async () => {
        await deleteMenuItem(item.id);
        await refreshAllData();
        window.JRC.toast?.(`Menu "${item.name}" dihapus`);
      });

      tbody.appendChild(tr);
    });
  }

  function renderReceipt(order) {
    const paper = document.getElementById('adminReceiptPaper');
    if (!paper) return;
    if (!order) {
      paper.innerHTML = '<p style="text-align:center;color:var(--jrc-ink-muted);">Pilih pesanan untuk melihat struk.</p>';
      return;
    }
    const dt = new Date(order.created_at || Date.now()).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    paper.innerHTML = `
      <div style="text-align:center;border-bottom:1px dashed var(--jrc-border-strong);padding-bottom:10px;margin-bottom:10px;">
        <strong style="font-family:var(--font-serif);font-size:1.05rem;">JURAGAN ROTI CANAI</strong>
        <div style="font-size:0.72rem;color:var(--jrc-ink-muted);">#${order.order_code}</div>
      </div>
      <div class="receipt-line"><span>Pemesan</span><strong>${order.customer_name}</strong></div>
      <div class="receipt-line"><span>Waktu</span><span>${dt}</span></div>
      <div class="receipt-line" style="border-bottom:1px dashed var(--jrc-border-strong);padding-bottom:8px;margin-bottom:8px;">
        <span>Layanan</span><span>${order.order_type || 'delivery'} · ${String(order.payment_method || 'qris').toUpperCase()}</span>
      </div>
      ${(order.items || []).map((i) => `<div class="receipt-line"><span>${i.quantity}x ${i.item_name}</span><span class="tnum">${formatRupiah(i.subtotal_idr || i.unit_price_idr * i.quantity)}</span></div>`).join('')}
      <div class="receipt-line" style="border-top:1px dashed var(--jrc-border-strong);margin-top:8px;padding-top:8px;font-weight:700;font-size:0.9rem;">
        <span>Total</span><span class="tnum">${formatRupiah(order.total_idr)}</span>
      </div>
    `;
  }

  function renderOrders() {
    document.getElementById('navOrdersBadge').textContent = String(orders.length);
    const q = (document.getElementById('adminOrderSearch')?.value || '').trim().toLowerCase();

    document.querySelectorAll('#orderStatusTabs .status-tab').forEach((tab) => {
      const st = tab.dataset.statusFilter;
      const labelBase = st === 'all' ? 'Semua' : STATUS_LABELS[st] || st;
      const cnt = st === 'all' ? orders.length : orders.filter((o) => o.status === st).length;
      tab.textContent = `${labelBase} (${cnt})`;
    });

    const grid = document.getElementById('adminOrdersGrid');
    if (!grid) return;
    const filtered = orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (q && !`${o.order_code} ${o.customer_name}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!selectedOrderCode && filtered[0]) selectedOrderCode = filtered[0].order_code;
    const selectedOrder = orders.find((o) => o.order_code === selectedOrderCode) || filtered[0];
    renderReceipt(selectedOrder);

    grid.innerHTML = '';
    if (filtered.length === 0) {
      grid.innerHTML = '<div class="empty-panel" style="grid-column:1/-1;">Belum ada pesanan pada filter ini.</div>';
      return;
    }

    filtered.forEach((order) => {
      const nextOptions = ALLOWED_TRANSITIONS[order.status] || [];
      const card = document.createElement('article');
      card.className = `order-card ${order.order_code === selectedOrder?.order_code ? 'is-selected' : ''}`;
      card.innerHTML = `
        <div class="order-card__top">
          <div>
            <div style="font-weight:700;font-size:0.92rem;">${order.customer_name}</div>
            <div style="font-size:0.74rem;color:var(--jrc-ink-muted);">#${order.order_code} · ${order.customer_phone || '-'}</div>
          </div>
          <span class="status-badge status-badge--${order.status}">${STATUS_LABELS[order.status] || order.status}</span>
        </div>
        <div style="font-size:0.78rem;color:var(--jrc-ink-muted);margin-bottom:10px;">
          ${(order.items || []).length} item · ${order.order_type || 'delivery'}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid var(--jrc-border);">
          <strong class="tnum" style="color:var(--jrc-spice);">${formatRupiah(order.total_idr)}</strong>
          ${
            nextOptions.length > 0
              ? `<select class="catalog-sort order-status-select" style="height:30px;font-size:0.74rem;">
                  <option value="">Ubah status...</option>
                  ${nextOptions.map((st) => `<option value="${st}">→ ${STATUS_LABELS[st] || st}</option>`).join('')}
                </select>`
              : `<span style="font-size:0.72rem;color:var(--jrc-ink-muted);">Status final</span>`
          }
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('select')) return;
        selectedOrderCode = order.order_code;
        renderOrders();
      });

      card.querySelector('.order-status-select')?.addEventListener('change', async (e) => {
        const nextStatus = e.target.value;
        if (!nextStatus) return;
        await updateOrderStatus(order.order_code, nextStatus);
        await refreshAllData();
        window.JRC.toast?.(`Status #${order.order_code} → ${STATUS_LABELS[nextStatus]}`);
      });

      grid.appendChild(card);
    });
  }

  function renderPromos() {
    const tbody = document.getElementById('adminPromosBody');
    if (!tbody) return;
    tbody.innerHTML =
      promos.length === 0
        ? '<tr><td colspan="5" style="text-align:center;color:var(--jrc-ink-muted);padding:20px;">Belum ada kode promo.</td></tr>'
        : promos
            .map(
              (p) => `
          <tr>
            <td><strong>${p.code}</strong></td>
            <td>${p.label} ${p.freeDelivery ? '(Gratis Ongkir)' : `(${Math.round(Number(p.rate || 0) * 100)}%)`}</td>
            <td class="tnum">${formatRupiah(p.minSubtotal)}</td>
            <td>
              <button type="button" class="status-tab toggle-promo-btn ${p.isActive !== false ? 'is-active' : ''}" data-code="${p.code}" data-active="${p.isActive !== false}">
                ${p.isActive !== false ? 'Aktif' : 'Nonaktif'}
              </button>
            </td>
            <td><button type="button" class="quick-btn del-promo-btn" data-code="${p.code}" style="color:var(--jrc-danger);">Hapus</button></td>
          </tr>
        `
            )
            .join('');

    tbody.querySelectorAll('.toggle-promo-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await updatePromo(btn.dataset.code, { isActive: btn.dataset.active !== 'true' });
        await refreshAllData();
      });
    });

    tbody.querySelectorAll('.del-promo-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await deletePromo(btn.dataset.code);
        await refreshAllData();
        window.JRC.toast?.(`Kode ${btn.dataset.code} dihapus`);
      });
    });
  }

  function renderTeam() {
    const accounts = overviewData?.accounts || [];
    document.getElementById('teamAccountsCount').textContent = String(accounts.length);
    const tbody = document.getElementById('adminAccountsBody');
    if (!tbody) return;
    tbody.innerHTML =
      accounts.length === 0
        ? '<tr><td colspan="6" style="text-align:center;color:var(--jrc-ink-muted);padding:20px;">Belum ada akun terdaftar.</td></tr>'
        : accounts
            .map(
              (a) => `
          <tr>
            <td><strong>${a.first_name} ${a.last_name || ''}</strong></td>
            <td><div>${a.email}</div><div style="font-size:0.72rem;color:var(--jrc-ink-muted);">${a.phone || '-'}</div></td>
            <td>
              <select class="catalog-sort user-role-select" data-id="${a.id}" style="height:28px;font-size:0.74rem;">
                <option value="customer" ${a.role === 'customer' ? 'selected' : ''}>Member</option>
                <option value="staff" ${a.role === 'staff' ? 'selected' : ''}>Staff</option>
                <option value="admin" ${a.role === 'admin' ? 'selected' : ''}>Admin</option>
              </select>
            </td>
            <td class="tnum">${a.points || 0}</td>
            <td class="tnum">${a.ordersCount || 0}</td>
            <td class="tnum"><strong>${formatRupiah(a.totalSpent || 0)}</strong></td>
          </tr>
        `
            )
            .join('');

    tbody.querySelectorAll('.user-role-select').forEach((sel) => {
      sel.addEventListener('change', async (e) => {
        await updateAdminUser(Number(sel.dataset.id), { role: e.target.value });
        await refreshAllData();
        window.JRC.toast?.('Peran akun diperbarui');
      });
    });
  }

  function renderSettings() {
    const form = document.getElementById('adminSettingsForm');
    if (!form || !settings) return;
    form.querySelector('[name="outletName"]').value = settings.outletName || '';
    form.querySelector('[name="openHours"]').value = settings.openHours || '';
    form.querySelector('[name="whatsapp"]').value = settings.whatsapp || '';
    form.querySelector('[name="deliveryFeeIdr"]').value = settings.deliveryFeeIdr ?? 8000;
    form.querySelector('[name="freeDeliveryMinIdr"]').value = settings.freeDeliveryMinIdr ?? 75000;
    form.querySelector('[name="isOpen"]').checked = settings.isOpen !== false;
  }

  async function refreshAllData() {
    const [health, overviewRes, ordersRes, menuRes, promoRes, settingsRes] = await Promise.all([
      fetchHealth(),
      fetchAdminOverview().catch(() => null),
      fetchOrders(false),
      searchMenu('', { all: true }),
      fetchPromos().catch(() => ({ promos: [] })),
      fetchSettings().catch(() => ({ settings: {} }))
    ]);

    const dbPill = document.getElementById('adminDbBadge');
    if (dbPill) {
      const isPg = health.database === 'postgresql';
      dbPill.classList.toggle('is-pg', isPg);
      dbPill.textContent = isPg ? 'PostgreSQL: Terhubung' : 'Mode Lokal (JSON + Uploads)';
    }

    orders = ordersRes.orders || [];
    menuItems = menuRes.items || [];
    overviewData = overviewRes;
    promos = promoRes.promos || overviewRes?.promos || [];
    settings = settingsRes.settings || overviewRes?.settings || {};

    renderOverview();
    renderMenuCrud();
    renderOrders();
    renderPromos();
    renderTeam();
    renderSettings();
  }

  async function bootWorkspace() {
    document.getElementById('adminAccessGate').style.display = 'none';
    document.getElementById('adminWorkspace').style.display = 'grid';

    const opUser = getCurrentUser();
    if (opUser) {
      document.getElementById('sidebarOperatorName').textContent = `${opUser.first_name || 'Admin'} ${opUser.last_name || ''}`.trim();
      document.getElementById('sidebarOperatorRole').textContent = opUser.email || 'Admin';
    }

    renderPresets();
    activateTab('tabOverview');

    document.getElementById('adminLogoutBtn')?.addEventListener('click', () => {
      logoutUser();
      window.location.href = 'login.html';
    });

    document.querySelectorAll('.admin-nav__btn[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => activateTab(btn.dataset.adminTab));
    });

    document.querySelectorAll('[data-chart-metric]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chartMetric = btn.dataset.chartMetric;
        document.querySelectorAll('[data-chart-metric]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderDailyChart(overviewData);
      });
    });

    document.getElementById('refreshDashBtn')?.addEventListener('click', async () => {
      await refreshAllData();
      window.JRC.toast?.('Data diperbarui');
    });

    document.getElementById('jumpOrdersBtn')?.addEventListener('click', () => activateTab('tabOrders'));
    document.getElementById('openNewMenuModalBtn')?.addEventListener('click', () => {
      resetCrudForm();
      setMenuModalOpen(true);
    });
    document.getElementById('closeMenuModalBtn')?.addEventListener('click', () => setMenuModalOpen(false));
    document.getElementById('cancelEditMenuBtn')?.addEventListener('click', () => setMenuModalOpen(false));
    modalEl?.addEventListener('click', (e) => {
      if (e.target === modalEl) setMenuModalOpen(false);
    });

    document.querySelectorAll('#orderStatusTabs .status-tab[data-status-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        statusFilter = btn.dataset.statusFilter;
        document.querySelectorAll('#orderStatusTabs .status-tab[data-status-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderOrders();
      });
    });

    document.getElementById('adminOrderSearch')?.addEventListener('input', renderOrders);
    document.getElementById('adminPrintReceiptBtn')?.addEventListener('click', () => window.print());
    document.getElementById('adminMenuSearch')?.addEventListener('input', renderMenuCrud);
    document.getElementById('adminCategoryFilter')?.addEventListener('change', renderMenuCrud);

    flashCheck?.addEventListener('change', () => {
      flashPriceWrap.style.display = flashCheck.checked ? 'block' : 'none';
    });

    imageUrlInput?.addEventListener('input', () => setPhotoPreview(imageUrlInput.value.trim()));

    document.getElementById('menuPhotoFile')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const uploadedUrl = await uploadMenuPhoto(file);
        imageUrlInput.value = uploadedUrl;
        setPhotoPreview(uploadedUrl);
        window.JRC.toast?.('Foto berhasil diunggah');
      } catch (err) {
        window.JRC.toast?.(err.message || 'Gagal mengunggah foto');
      }
    });

    formEl?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formEl);
      const editingId = Number(editingIdInput.value || 0);
      const payload = {
        name: String(fd.get('name') || '').trim(),
        categorySlug: String(fd.get('categorySlug') || 'canai-gurih'),
        badge: String(fd.get('badge') || '').trim(),
        priceIdr: Number(fd.get('priceIdr')),
        originalPriceIdr: Number(fd.get('originalPriceIdr') || 0),
        stockQty: Number(fd.get('stockQty') || 20),
        isFlashSale: Boolean(fd.get('isFlashSale')),
        flashPriceIdr: Number(fd.get('flashPriceIdr') || 0),
        isSpicy: Boolean(fd.get('isSpicy')),
        imageUrl: String(fd.get('imageUrl') || '').trim(),
        description: String(fd.get('description') || '').trim()
      };
      try {
        if (editingId > 0) {
          await updateMenuItem(editingId, payload);
          window.JRC.toast?.(`Menu "${payload.name}" diperbarui`);
        } else {
          await createMenuItem(payload);
          window.JRC.toast?.(`Menu "${payload.name}" ditambahkan`);
        }
        setMenuModalOpen(false);
        resetCrudForm();
        await refreshAllData();
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    document.getElementById('adminPromoForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await createPromo({
          code: fd.get('code'),
          label: fd.get('label'),
          rate: Number(fd.get('percent') || 0) / 100,
          minSubtotal: Number(fd.get('minSubtotal') || 0),
          freeDelivery: Boolean(fd.get('freeDelivery'))
        });
        e.target.reset();
        await refreshAllData();
        window.JRC.toast?.('Kode promo baru disimpan');
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    document.getElementById('adminCreateUserForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await createAdminUser({
          firstName: fd.get('firstName'),
          lastName: fd.get('lastName'),
          email: fd.get('email'),
          phone: fd.get('phone'),
          role: fd.get('role'),
          password: fd.get('password')
        });
        e.target.reset();
        await refreshAllData();
        window.JRC.toast?.('Akun baru berhasil dibuat');
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    document.getElementById('adminSettingsForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await updateSettings({
          outletName: fd.get('outletName'),
          openHours: fd.get('openHours'),
          whatsapp: fd.get('whatsapp'),
          deliveryFeeIdr: Number(fd.get('deliveryFeeIdr')),
          freeDeliveryMinIdr: Number(fd.get('freeDeliveryMinIdr')),
          isOpen: Boolean(fd.get('isOpen'))
        });
        await refreshAllData();
        window.JRC.toast?.('Pengaturan toko disimpan');
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    await refreshAllData();
  }

  async function initAdmin() {
    const user = getCurrentUser();
    if (!user || user.role !== 'admin') {
      document.getElementById('adminAccessGate').style.display = 'flex';
      document.getElementById('adminWorkspace').style.display = 'none';
      return;
    }
    bootWorkspace();
  }

  initAdmin();
})();
