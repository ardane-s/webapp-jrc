(function () {
  const { cancelOrder, fetchOrderByCode, formatRupiah } = window.JRC.api;

  const STATUS_STEP_INDEX = {
    pending: 0,
    preparing: 1,
    ready: 2,
    completed: 3,
    cancelled: -1
  };

  let currentOrder = null;

  function renderOrder(order) {
    if (!order) return;
    currentOrder = order;
    document.getElementById('trackOrderCode').textContent = `Pesanan: #${order.order_code}`;
    document.getElementById('trackBreadCode').textContent = order.order_code;

    const dt = new Date(order.created_at || Date.now());
    document.getElementById('trackDate').textContent = `Tanggal: ${dt.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`;

    const statusNoteEl = document.getElementById('trackStatusNote');
    const cancelBtn = document.getElementById('trackCancelBtn');

    if (order.status === 'cancelled') {
      statusNoteEl.textContent = 'Pesanan dibatalkan';
      statusNoteEl.style.color = 'var(--jrc-danger)';
    } else if (order.status === 'completed') {
      statusNoteEl.textContent = 'Pesanan selesai diterima';
      statusNoteEl.style.color = 'var(--jrc-cardamom)';
    } else if (order.status === 'ready') {
      statusNoteEl.textContent = 'Pesanan siap / sedang diantar';
      statusNoteEl.style.color = 'var(--jrc-cardamom)';
    } else if (order.status === 'preparing') {
      statusNoteEl.textContent = 'Sedang dipanggang di dapur (tidak bisa dibatalkan)';
      statusNoteEl.style.color = 'var(--jrc-spice)';
    } else {
      statusNoteEl.textContent = 'Menunggu konfirmasi dapur (masih dapat dibatalkan)';
      statusNoteEl.style.color = 'var(--jrc-saffron)';
    }

    if (cancelBtn) {
      cancelBtn.style.display = order.status === 'pending' ? 'inline-flex' : 'none';
    }

    const stepIdx = STATUS_STEP_INDEX[order.status] ?? 0;
    document.querySelectorAll('.step-node').forEach((node, idx) => {
      node.classList.toggle('is-done', stepIdx >= 0 && idx < stepIdx);
      node.classList.toggle('is-active', stepIdx >= 0 && idx === stepIdx);
    });

    const itemsWrap = document.getElementById('trackItemsList');
    itemsWrap.innerHTML = '';
    (order.items || []).forEach((item) => {
      const row = document.createElement('div');
      row.className = 'track-item';
      row.innerHTML = `
        <div class="track-item__left">
          <img src="${item.image_url || 'assets/images/canai-kari-platter.svg'}" alt="${item.item_name}" />
          <div>
            <div style="font-weight:700;font-size:0.92rem;">${item.item_name}</div>
            <div style="font-size:0.78rem;color:var(--jrc-ink-muted);">${item.variant_label || 'Regular · Sedang'}</div>
          </div>
        </div>
        <div style="text-align:right;">
          <div class="tnum" style="font-weight:700;">${formatRupiah(item.subtotal_idr || item.unit_price_idr * item.quantity)}</div>
          <div style="font-size:0.76rem;color:var(--jrc-ink-muted);">Qty: ${item.quantity}</div>
        </div>
      `;
      itemsWrap.appendChild(row);
    });

    const payLabels = { qris: 'QRIS Instan', va: 'Transfer Virtual Account', cash: 'Tunai / COD' };
    document.getElementById('trackPayment').textContent = payLabels[order.payment_method] || order.payment_method || 'QRIS';
    document.getElementById('trackAddress').textContent = `${order.customer_name} (${order.customer_phone}) — ${order.address || 'Outlet Pusat'}`;

    document.getElementById('trackSub').textContent = formatRupiah(order.subtotal_idr);
    document.getElementById('trackDisc').textContent = Number(order.discount_idr) > 0 ? `- ${formatRupiah(order.discount_idr)}` : formatRupiah(0);
    document.getElementById('trackShip').textContent = Number(order.delivery_fee_idr) > 0 ? formatRupiah(order.delivery_fee_idr) : 'Gratis';
    document.getElementById('trackTotal').textContent = formatRupiah(order.total_idr);
  }

  async function initTracking() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('order') || '';
    const { order } = await fetchOrderByCode(code);
    renderOrder(order);

    const lookupForm = document.getElementById('trackLookupForm');
    const lookupInput = document.getElementById('trackLookupInput');
    if (lookupInput && order?.order_code) lookupInput.value = order.order_code;

    lookupForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const targetCode = lookupInput.value.trim();
      if (!targetCode) return;
      try {
        const res = await fetchOrderByCode(targetCode);
        renderOrder(res.order);
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    document.getElementById('trackCancelBtn')?.addEventListener('click', async () => {
      if (!currentOrder) return;
      try {
        const res = await cancelOrder(currentOrder.order_code);
        renderOrder({ ...currentOrder, status: res.order?.status || 'cancelled' });
        window.JRC.toast?.('Pesanan dibatalkan & stok dikembalikan');
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    document.getElementById('trackRefreshBtn')?.addEventListener('click', async () => {
      const targetCode = lookupInput?.value.trim() || code;
      try {
        const res = await fetchOrderByCode(targetCode);
        renderOrder(res.order);
        window.JRC.toast?.('Status pesanan diperbarui');
      } catch (err) {
        window.JRC.toast?.(err.message);
      }
    });

    document.getElementById('trackPrintBtn')?.addEventListener('click', () => window.print());
  }

  initTracking();
})();
