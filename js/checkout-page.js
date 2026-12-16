(function () {
  const {
    clearCart,
    createOrder,
    evaluatePromo,
    fetchCart,
    formatRupiah,
    getCurrentUser,
    getOrderNote,
    updateCartItem
  } = window.JRC.api;

  const tableBody = document.getElementById('checkoutCartRows');
  const promoInput = document.getElementById('promoCodeInput');
  const promoFeedback = document.getElementById('promoFeedback');
  const formEl = document.getElementById('checkoutForm');

  let currentItems = [];
  let appliedPromo = '';

  function computeTotals() {
    const subtotal = currentItems.reduce((s, i) => s + Number(i.price_idr) * Number(i.quantity), 0);
    const check = appliedPromo ? evaluatePromo(appliedPromo, subtotal) : { valid: false };
    const discount = check.valid ? Math.round(subtotal * check.rate) : 0;
    const freeShip = check.valid && check.freeDelivery;
    const orderType = document.querySelector('input[name="orderType"]:checked')?.value || 'delivery';
    const deliveryFee = orderType === 'delivery' && subtotal > 0 && subtotal < 75000 && !freeShip ? 8000 : 0;
    const total = Math.max(0, subtotal - discount + deliveryFee);
    return { subtotal, discount, deliveryFee, total, validPromo: check.valid ? check.code : '' };
  }

  function renderSummary() {
    const { subtotal, discount, deliveryFee, total } = computeTotals();
    const totalQty = currentItems.reduce((s, i) => s + Number(i.quantity), 0);

    document.getElementById('sumQty').textContent = `${totalQty} item`;
    document.getElementById('sumSubtotal').textContent = formatRupiah(subtotal);
    document.getElementById('sumDiscount').textContent = discount > 0 ? `- ${formatRupiah(discount)}` : formatRupiah(0);
    document.getElementById('sumDelivery').textContent = deliveryFee > 0 ? formatRupiah(deliveryFee) : 'Gratis';
    document.getElementById('sumTotal').textContent = formatRupiah(total);

    const payBtn = document.getElementById('submitOrderBtn');
    payBtn.textContent = currentItems.length > 0 ? `Bayar Sekarang · ${formatRupiah(total)}` : 'Keranjang Kosong';
    payBtn.disabled = currentItems.length === 0;
  }

  function renderCartTable(cartData) {
    currentItems = cartData.items || [];
    if (!tableBody) return;

    if (currentItems.length === 0) {
      tableBody.innerHTML = `
        <div class="search-results__empty" style="padding:28px 10px;">
          Keranjang kosong. <a href="menu.html" style="color:var(--jrc-spice);font-weight:700;text-decoration:underline;">Pilih menu terlebih dahulu</a>.
        </div>`;
      renderSummary();
      return;
    }

    tableBody.innerHTML = '';
    currentItems.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'cart-table-row';
      row.innerHTML = `
        <div class="cart-table-product">
          <button type="button" class="remove-row-btn" aria-label="Hapus ${item.name}" style="border:none;background:transparent;cursor:pointer;font-size:1.1rem;color:var(--jrc-ink-muted);">×</button>
          <img src="${item.image_url || 'assets/images/canai-kari-platter.svg'}" alt="${item.name}" />
          <div>
            <div style="font-weight:700;font-size:0.88rem;">${item.name}</div>
            <div style="font-size:0.75rem;color:var(--jrc-ink-muted);">${item.portion_label || 'Regular'} · ${item.spice_label || 'Sedang'}</div>
          </div>
        </div>
        <div class="tnum" style="font-size:0.86rem;">${formatRupiah(item.price_idr)}</div>
        <div>
          <div class="qty-stepper">
            <button type="button" class="row-dec">−</button>
            <span class="tnum">${item.quantity}</span>
            <button type="button" class="row-inc">+</button>
          </div>
        </div>
        <div class="tnum" style="font-weight:700;font-size:0.9rem;">${formatRupiah(Number(item.price_idr) * Number(item.quantity))}</div>
      `;

      row.querySelector('.remove-row-btn').addEventListener('click', () =>
        updateCartItem(item.menu_item_id, -Number(item.quantity), {
          portionLabel: item.portion_label,
          spiceLabel: item.spice_label
        })
      );
      row.querySelector('.row-dec').addEventListener('click', () =>
        updateCartItem(item.menu_item_id, -1, {
          portionLabel: item.portion_label,
          spiceLabel: item.spice_label
        })
      );
      row.querySelector('.row-inc').addEventListener('click', async () => {
        try {
          await updateCartItem(item.menu_item_id, 1, {
            portionLabel: item.portion_label,
            spiceLabel: item.spice_label
          });
        } catch (err) {
          window.JRC.toast?.(err.message);
        }
      });

      tableBody.appendChild(row);
    });

    renderSummary();
  }

  async function initCheckout() {
    const user = getCurrentUser();
    if (user) {
      const nameInput = formEl.querySelector('input[name="customerName"]');
      const phoneInput = formEl.querySelector('input[name="customerPhone"]');
      if (nameInput && !nameInput.value) nameInput.value = `${user.first_name || ''} ${user.last_name || ''}`.trim();
      if (phoneInput && !phoneInput.value && user.phone) phoneInput.value = user.phone;
    }

    const notesEl = formEl.querySelector('textarea[name="notes"]');
    if (notesEl) notesEl.value = getOrderNote();

    renderCartTable(await fetchCart());
    window.addEventListener('jrc:cart-updated', (e) => {
      if (e.detail) renderCartTable(e.detail);
    });

    document.getElementById('applyPromoBtn')?.addEventListener('click', () => {
      const { subtotal } = computeTotals();
      const result = evaluatePromo(promoInput.value, subtotal);
      if (result.valid) {
        appliedPromo = result.code;
        promoFeedback.textContent = `Promo ${result.code} diterapkan (${result.label}).`;
        promoFeedback.style.color = 'var(--jrc-cardamom)';
      } else {
        appliedPromo = '';
        promoFeedback.textContent = result.error;
        promoFeedback.style.color = 'var(--jrc-danger)';
      }
      renderSummary();
    });

    document.getElementById('clearCartBtn')?.addEventListener('click', clearCart);

    document.querySelectorAll('input[name="orderType"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        const addrGroup = document.getElementById('deliveryAddressWrap');
        if (addrGroup) addrGroup.style.display = radio.value === 'delivery' && radio.checked ? 'block' : 'none';
        renderSummary();
      });
    });

    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (currentItems.length === 0) return;

      const fd = new FormData(formEl);
      const orderType = fd.get('orderType');
      const address = String(fd.get('address') || '').trim();
      if (orderType === 'delivery' && address.length < 6) {
        window.JRC.toast?.('Masukkan alamat pengiriman minimal 6 karakter.');
        return;
      }

      const submitBtn = document.getElementById('submitOrderBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Memproses pesanan...';

      try {
        const res = await createOrder({
          customerName: fd.get('customerName'),
          customerPhone: fd.get('customerPhone'),
          orderType,
          address: orderType === 'delivery' ? address : 'Ambil di Outlet Pusat Kemang',
          paymentMethod: fd.get('paymentMethod'),
          promoCode: appliedPromo,
          notes: fd.get('notes'),
          items: currentItems
        });
        window.location.href = `order-tracking.html?order=${encodeURIComponent(res.order.order_code)}`;
      } catch (err) {
        window.JRC.toast?.(err.message || 'Gagal membuat pesanan');
        submitBtn.disabled = false;
        renderSummary();
      }
    });
  }

  initCheckout();
})();
