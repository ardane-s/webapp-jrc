(function () {
  const KEYS = {
    SESSION: 'jrc_session_id',
    MENU: 'jrc_local_menu_v2',
    CART: 'jrc_cart_v3',
    ORDERS: 'jrc_orders_v3',
    WISHLIST: 'jrc_wishlist_ids',
    RECENTLY_VIEWED: 'jrc_recently_viewed',
    USER: 'jrc_auth_user',
    TOKEN: 'jrc_auth_token',
    ORDER_NOTE: 'jrc_order_note'
  };

  const DEFAULT_LOCAL_MENU = [
    { id: 1, slug: 'roti-canai-original', name: 'Roti Canai Original', category_slug: 'canai-gurih', category_name: 'Roti Canai Gurih', description: 'Roti canai tebar tangan berlapis renyah dengan mentega ghee asli dan kuah kari hangat.', price_idr: 12000, original_price_idr: 15000, is_flash_sale: true, flash_price_idr: 10000, stock_qty: 40, image_url: 'assets/images/canai-stack.svg', badge: 'Best Seller', prep_minutes: 8, is_spicy: false, rating: 4.9, review_count: 142, is_available: true },
    { id: 2, slug: 'roti-canai-kari', name: 'Roti Canai Kari', category_slug: 'canai-gurih', category_name: 'Roti Canai Gurih', description: 'Disajikan bersama semangkuk kuah kari 14 rempah Nusantara yang kental.', price_idr: 16000, original_price_idr: 19000, is_flash_sale: true, flash_price_idr: 13500, stock_qty: 32, image_url: 'assets/images/canai-kari-platter.svg', badge: 'Favorit Kari', prep_minutes: 10, is_spicy: true, rating: 4.9, review_count: 118, is_available: true },
    { id: 3, slug: 'roti-canai-mozzarela', name: 'Roti Canai Mozzarela', category_slug: 'canai-gurih', category_name: 'Roti Canai Gurih', description: 'Isian keju mozzarella tarik melimpah di dalam lipatan roti canai hangat.', price_idr: 22000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 24, image_url: 'assets/images/canai-savory-topping.svg', badge: 'Keju Lumer', prep_minutes: 12, is_spicy: false, rating: 4.8, review_count: 89, is_available: true },
    { id: 4, slug: 'roti-canai-beef', name: 'Roti Canai Beef', category_slug: 'canai-gurih', category_name: 'Roti Canai Gurih', description: 'Paduan daging sapi cincang berbumbu lada hitam, telur dadar, dan kuah kari spesial.', price_idr: 25000, original_price_idr: 28000, is_flash_sale: true, flash_price_idr: 21000, stock_qty: 20, image_url: 'assets/images/canai-kari-kambing.svg', badge: 'Menu Spesial', prep_minutes: 14, is_spicy: true, rating: 4.9, review_count: 96, is_available: true },
    { id: 5, slug: 'roti-canai-chicken', name: 'Roti Canai Chicken', category_slug: 'canai-gurih', category_name: 'Roti Canai Gurih', description: 'Roti canai gurih berisi suwiran ayam bumbu rempah dan daun bawang segar.', price_idr: 23000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 26, image_url: 'assets/images/canai-telur.svg', badge: 'Gurih', prep_minutes: 13, is_spicy: false, rating: 4.8, review_count: 74, is_available: true },
    { id: 6, slug: 'roti-canai-coklat', name: 'Roti Canai Coklat', category_slug: 'canai-manis', category_name: 'Roti Canai Manis', description: 'Lelehan cokelat meses dan saus cokelat hangat berpadu kerenyahan canai.', price_idr: 15000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 35, image_url: 'assets/images/canai-choco.svg', badge: 'Favorit Manis', prep_minutes: 9, is_spicy: false, rating: 4.9, review_count: 108, is_available: true },
    { id: 7, slug: 'roti-canai-choco-crunchy', name: 'Roti Canai Choco Crunchy', category_slug: 'canai-manis', category_name: 'Roti Canai Manis', description: 'Selai cokelat renyah berlapis malt crisp di atas roti canai panggang karamel.', price_idr: 18000, original_price_idr: 21000, is_flash_sale: true, flash_price_idr: 15000, stock_qty: 28, image_url: 'assets/images/canai-choco.svg', badge: 'Renyah', prep_minutes: 10, is_spicy: false, rating: 4.9, review_count: 85, is_available: true },
    { id: 8, slug: 'roti-canai-oreo', name: 'Roti Canai Oreo', category_slug: 'canai-manis', category_name: 'Roti Canai Manis', description: 'Taburan remahan biskuit cokelat hitam dan krim vanila di atas canai lembut.', price_idr: 17000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 30, image_url: 'assets/images/canai-choco.svg', badge: 'Populer', prep_minutes: 10, is_spicy: false, rating: 4.8, review_count: 67, is_available: true },
    { id: 9, slug: 'roti-canai-milo', name: 'Roti Canai Milo', category_slug: 'canai-manis', category_name: 'Roti Canai Manis', description: 'Taburan bubuk cokelat malt Milo melimpah dengan siraman susu kental manis.', price_idr: 16000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 30, image_url: 'assets/images/canai-manis.svg', badge: 'Favorit Anak', prep_minutes: 9, is_spicy: false, rating: 4.8, review_count: 79, is_available: true },
    { id: 10, slug: 'roti-canai-keju', name: 'Roti Canai Keju', category_slug: 'canai-manis', category_name: 'Roti Canai Manis', description: 'Parutan keju cheddar melimpah berpadu susu kental manis di atas canai garing.', price_idr: 16000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 34, image_url: 'assets/images/canai-manis.svg', badge: 'Klasik', prep_minutes: 9, is_spicy: false, rating: 4.8, review_count: 91, is_available: true },
    { id: 11, slug: 'roti-canai-keju-coklat', name: 'Roti Canai Keju - Coklat', category_slug: 'canai-manis', category_name: 'Roti Canai Manis', description: 'Duet klasik keju cheddar parut dan cokelat lumer dengan gula palem tipis.', price_idr: 19000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 28, image_url: 'assets/images/canai-manis.svg', badge: 'Best Seller', prep_minutes: 10, is_spicy: false, rating: 4.9, review_count: 130, is_available: true },
    { id: 12, slug: 'roti-canai-green-tea', name: 'Roti Canai Green Tea', category_slug: 'canai-glaze', category_name: 'Roti Canai Glaze', description: 'Glaze matcha Jepang lembut dengan aroma teh hijau autentik.', price_idr: 18000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 22, image_url: 'assets/images/canai-glaze.svg', badge: 'Matcha', prep_minutes: 10, is_spicy: false, rating: 4.8, review_count: 58, is_available: true },
    { id: 13, slug: 'roti-canai-tiramisu', name: 'Roti Canai Tiramisu', category_slug: 'canai-glaze', category_name: 'Roti Canai Glaze', description: 'Saus glaze tiramisu lembut beraroma kopi dan taburan cokelat bubuk halus.', price_idr: 18000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 22, image_url: 'assets/images/canai-glaze.svg', badge: 'Kopi Krim', prep_minutes: 10, is_spicy: false, rating: 4.9, review_count: 64, is_available: true },
    { id: 14, slug: 'roti-canai-vanilla', name: 'Roti Canai Vanilla', category_slug: 'canai-glaze', category_name: 'Roti Canai Glaze', description: 'Glaze susu vanila yang ringan, wangi, dan lembut melapisi canai panggang.', price_idr: 17000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 25, image_url: 'assets/images/canai-glaze.svg', badge: 'Lembut', prep_minutes: 9, is_spicy: false, rating: 4.7, review_count: 49, is_available: true },
    { id: 15, slug: 'teh-tarik-juragan', name: 'Teh Tarik Juragan', category_slug: 'minuman', category_name: 'Minuman Tarik', description: 'Teh hitam pekat ditarik manual bersama susu evaporasi hingga berbusa halus.', price_idr: 12000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 45, image_url: 'assets/images/teh-tarik-canai.svg', badge: 'Minuman Favorit', prep_minutes: 5, is_spicy: false, rating: 4.9, review_count: 112, is_available: true },
    { id: 16, slug: 'kopi-tarik-aceh', name: 'Kopi Tarik Aceh', category_slug: 'minuman', category_name: 'Minuman Tarik', description: 'Seduhan kopi robusta Aceh saring berpadu susu creamy dengan buih lembut.', price_idr: 15000, original_price_idr: 0, is_flash_sale: false, flash_price_idr: 0, stock_qty: 30, image_url: 'assets/images/teh-tarik-canai.svg', badge: 'Kopi Susu', prep_minutes: 6, is_spicy: false, rating: 4.8, review_count: 63, is_available: true }
  ];

  const CATEGORY_NAMES = {
    'canai-gurih': 'Roti Canai Gurih',
    'canai-manis': 'Roti Canai Manis',
    'canai-glaze': 'Roti Canai Glaze',
    minuman: 'Minuman Tarik'
  };

  const PORTION_SURCHARGE = {
    Regular: 0,
    Jumbo: 6000,
    'Paket 3 Pcs': 18000
  };

  const PROMO_RULES = {
    CANAI10: { rate: 0.1, minSubtotal: 30000, freeDelivery: false, label: 'Diskon 10%' },
    JURAGAN15: { rate: 0.15, minSubtotal: 50000, freeDelivery: false, label: 'Diskon 15%' },
    GRATISONGKIR: { rate: 0, minSubtotal: 25000, freeDelivery: true, label: 'Gratis Ongkir' }
  };

  const ALLOWED_TRANSITIONS = {
    pending: ['preparing', 'cancelled'],
    preparing: ['ready', 'cancelled'],
    ready: ['completed'],
    completed: [],
    cancelled: []
  };

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  function formatRupiah(amount) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(Number(amount) || 0);
  }

  function getDisplayPrice(item) {
    return item.is_flash_sale && Number(item.flash_price_idr) > 0
      ? Number(item.flash_price_idr)
      : Number(item.price_idr);
  }

  function getStrikePrice(item) {
    if (item.is_flash_sale && Number(item.flash_price_idr) > 0) return Number(item.price_idr);
    if (Number(item.original_price_idr) > Number(item.price_idr)) return Number(item.original_price_idr);
    return 0;
  }

  function getSessionId() {
    let id = localStorage.getItem(KEYS.SESSION);
    if (!id) {
      id = 'jrc-' + Math.random().toString(36).slice(2, 11);
      localStorage.setItem(KEYS.SESSION, id);
    }
    return id;
  }

  function getAuthToken() {
    return localStorage.getItem(KEYS.TOKEN) || '';
  }

  async function apiFetch(url, options = {}) {
    if (window.location.protocol === 'file:') {
      throw new Error('Static file mode');
    }
    const token = getAuthToken();
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Id': getSessionId(),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `HTTP ${response.status}`);
    }
    return data;
  }

  async function fetchHealth() {
    try {
      return await apiFetch('/api/health');
    } catch {
      return { ok: false, database: 'offline', message: 'Mode lokal browser aktif.' };
    }
  }

  async function searchMenu(query = '', filters = {}) {
    try {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (filters.category) params.set('category', filters.category);
      if (filters.slug) params.set('slug', filters.slug);
      if (filters.flash) params.set('flash', '1');
      if (filters.all) params.set('all', '1');
      const res = await apiFetch(`/api/menu?${params.toString()}`);
      if (!query && !filters.category && !filters.slug && !filters.flash && filters.all) {
        writeStorage(KEYS.MENU, res.items || []);
      }
      return res;
    } catch {
      let localList = readStorage(KEYS.MENU, null);
      if (!Array.isArray(localList)) {
        localList = DEFAULT_LOCAL_MENU.map((m) => ({ ...m }));
        writeStorage(KEYS.MENU, localList);
      }
      const q = query.trim().toLowerCase();
      const items = localList.filter((item) => {
        if (!filters.all && (!item.is_available || item.stock_qty <= 0)) return false;
        if (filters.slug && item.slug !== filters.slug) return false;
        if (filters.category && item.category_slug !== filters.category) return false;
        if (filters.flash && !item.is_flash_sale) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q) ||
          (item.category_name || '').toLowerCase().includes(q)
        );
      });
      return { source: 'local-preview', items };
    }
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Gagal membaca file foto.'));
      reader.readAsDataURL(file);
    });
  }

  async function uploadMenuPhoto(file) {
    const dataUrl = await fileToDataUrl(file);
    try {
      const res = await apiFetch('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ fileName: file.name, dataUrl })
      });
      return res.imageUrl;
    } catch (err) {
      if (window.location.protocol !== 'file:' && err.message !== 'Static file mode' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      return dataUrl;
    }
  }

  async function createMenuItem(payload) {
    try {
      return await apiFetch('/api/menu', { method: 'POST', body: JSON.stringify(payload) });
    } catch (err) {
      if (window.location.protocol !== 'file:' && err.message !== 'Static file mode' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      const list = readStorage(KEYS.MENU, []);
      const slug = payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString().slice(-4);
      const newItem = {
        id: Math.max(0, ...list.map((m) => m.id)) + 1,
        slug,
        name: payload.name,
        category_slug: payload.categorySlug,
        category_name: CATEGORY_NAMES[payload.categorySlug] || payload.categorySlug,
        description: payload.description || '',
        story: payload.story || payload.description || '',
        price_idr: Number(payload.priceIdr),
        original_price_idr: Number(payload.originalPriceIdr || 0),
        is_flash_sale: Boolean(payload.isFlashSale),
        flash_price_idr: Number(payload.flashPriceIdr || 0),
        stock_qty: Number(payload.stockQty ?? 20),
        prep_minutes: Number(payload.prepMinutes ?? 10),
        image_url: payload.imageUrl || '',
        badge: payload.badge || (payload.isFlashSale ? 'Flash Sale' : ''),
        calories_kcal: Number(payload.caloriesKcal ?? 360),
        protein_g: Number(payload.proteinG ?? 12),
        carbs_g: Number(payload.carbsG ?? 42),
        fat_g: Number(payload.fatG ?? 14),
        ingredients: payload.ingredients || 'Adonan Canai, Mentega Ghee',
        allergens: payload.allergens || 'Gluten, Susu',
        is_spicy: Boolean(payload.isSpicy),
        rating: 5.0,
        review_count: 0,
        is_available: true
      };
      list.push(newItem);
      writeStorage(KEYS.MENU, list);
      return { source: 'local-preview', item: newItem };
    }
  }

  async function updateMenuItem(id, payload) {
    try {
      return await apiFetch(`/api/menu/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    } catch (err) {
      if (window.location.protocol !== 'file:' && err.message !== 'Static file mode' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      const list = readStorage(KEYS.MENU, []);
      const found = list.find((m) => m.id === id);
      if (!found) throw new Error('Menu tidak ditemukan.');
      if (payload.name !== undefined) found.name = payload.name;
      if (payload.categorySlug !== undefined) {
        found.category_slug = payload.categorySlug;
        found.category_name = CATEGORY_NAMES[payload.categorySlug] || payload.categorySlug;
      }
      if (payload.priceIdr !== undefined) found.price_idr = Number(payload.priceIdr);
      if (payload.originalPriceIdr !== undefined) found.original_price_idr = Number(payload.originalPriceIdr);
      if (payload.description !== undefined) found.description = payload.description;
      if (payload.story !== undefined) found.story = payload.story;
      if (payload.imageUrl !== undefined) found.image_url = payload.imageUrl;
      if (payload.badge !== undefined) found.badge = payload.badge;
      if (payload.isAvailable !== undefined) found.is_available = Boolean(payload.isAvailable);
      if (payload.stockQty !== undefined) found.stock_qty = Number(payload.stockQty);
      if (payload.isFlashSale !== undefined) found.is_flash_sale = Boolean(payload.isFlashSale);
      if (payload.flashPriceIdr !== undefined) found.flash_price_idr = Number(payload.flashPriceIdr);
      if (payload.isSpicy !== undefined) found.is_spicy = Boolean(payload.isSpicy);
      if (payload.prepMinutes !== undefined) found.prep_minutes = Number(payload.prepMinutes);
      writeStorage(KEYS.MENU, list);
      return { source: 'local-preview', item: found };
    }
  }

  async function deleteMenuItem(id) {
    try {
      return await apiFetch(`/api/menu/${id}`, { method: 'DELETE' });
    } catch (err) {
      if (window.location.protocol !== 'file:' && err.message !== 'Static file mode' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      const list = readStorage(KEYS.MENU, []).filter((m) => m.id !== id);
      writeStorage(KEYS.MENU, list);
      return { source: 'local-preview', deletedId: id };
    }
  }

  async function fetchCart() {
    try {
      const res = await apiFetch('/api/cart');
      writeStorage(KEYS.CART, res.items);
      return res;
    } catch {
      const items = readStorage(KEYS.CART, []);
      const totalQty = items.reduce((sum, item) => sum + Number(item.quantity), 0);
      return { source: 'local-preview', items, totalQty };
    }
  }

  async function updateCartItem(menuItemId, delta, variant = {}) {
    const portionLabel = variant.portionLabel || 'Regular';
    const spiceLabel = variant.spiceLabel || 'Sedang';

    try {
      const res = await apiFetch('/api/cart', {
        method: 'POST',
        body: JSON.stringify({ menuItemId, delta, portionLabel, spiceLabel })
      });
      writeStorage(KEYS.CART, res.items);
      window.dispatchEvent(new CustomEvent('jrc:cart-updated', { detail: res }));
      return res;
    } catch (err) {
      if (window.location.protocol !== 'file:' && err.message !== 'Static file mode' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      const localList = readStorage(KEYS.MENU, []);
      let items = readStorage(KEYS.CART, []);
      const foundMenu = localList.find((m) => m.id === menuItemId);
      const existing = items.find(
        (i) => i.menu_item_id === menuItemId && (i.portion_label || 'Regular') === portionLabel && (i.spice_label || 'Sedang') === spiceLabel
      );
      const nextQty = (existing ? existing.quantity : 0) + delta;
      if (foundMenu && nextQty > foundMenu.stock_qty) {
        throw new Error(`Stok ${foundMenu.name} hanya tersisa ${foundMenu.stock_qty} porsi.`);
      }
      if (existing) {
        existing.quantity = nextQty;
        if (existing.quantity <= 0) {
          items = items.filter(
            (i) => !(i.menu_item_id === menuItemId && (i.portion_label || 'Regular') === portionLabel && (i.spice_label || 'Sedang') === spiceLabel)
          );
        }
      } else if (delta > 0 && foundMenu) {
        const unitPrice = getDisplayPrice(foundMenu) + (PORTION_SURCHARGE[portionLabel] ?? 0);
        items.push({
          menu_item_id: foundMenu.id,
          slug: foundMenu.slug,
          name: foundMenu.name,
          image_url: foundMenu.image_url,
          portion_label: portionLabel,
          spice_label: spiceLabel,
          price_idr: unitPrice,
          stock_qty: foundMenu.stock_qty,
          quantity: delta
        });
      }
      writeStorage(KEYS.CART, items);
      const totalQty = items.reduce((sum, item) => sum + Number(item.quantity), 0);
      const res = { source: 'local-preview', items, totalQty };
      window.dispatchEvent(new CustomEvent('jrc:cart-updated', { detail: res }));
      return res;
    }
  }

  async function clearCart() {
    try {
      const res = await apiFetch('/api/cart', { method: 'DELETE' });
      writeStorage(KEYS.CART, []);
      window.dispatchEvent(new CustomEvent('jrc:cart-updated', { detail: res }));
      return res;
    } catch {
      writeStorage(KEYS.CART, []);
      const res = { source: 'local-preview', items: [], totalQty: 0 };
      window.dispatchEvent(new CustomEvent('jrc:cart-updated', { detail: res }));
      return res;
    }
  }

  function evaluatePromo(code, subtotalIdr) {
    const clean = String(code || '').trim().toUpperCase();
    const rule = PROMO_RULES[clean];
    if (!rule) return { valid: false, error: 'Kode promo tidak dikenali. Gunakan CANAI10, JURAGAN15, atau GRATISONGKIR.' };
    if (subtotalIdr < rule.minSubtotal) {
      return { valid: false, error: `Minimal subtotal ${formatRupiah(rule.minSubtotal)} untuk kode ${clean}.` };
    }
    return { valid: true, code: clean, ...rule };
  }

  async function createOrder(payload) {
    try {
      const res = await apiFetch('/api/orders', { method: 'POST', body: JSON.stringify(payload) });
      const orders = readStorage(KEYS.ORDERS, []);
      orders.unshift(res.order);
      writeStorage(KEYS.ORDERS, orders);
      writeStorage(KEYS.CART, []);
      window.dispatchEvent(new CustomEvent('jrc:cart-updated', { detail: { items: [], totalQty: 0 } }));
      return res;
    } catch (err) {
      if (window.location.protocol !== 'file:' && err.message !== 'Static file mode' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      const items = payload.items || [];
      const subtotal = items.reduce((s, i) => s + Number(i.price_idr) * Number(i.quantity), 0);
      const promoCheck = payload.promoCode ? evaluatePromo(payload.promoCode, subtotal) : { valid: false };
      const discount = promoCheck.valid ? Math.round(subtotal * promoCheck.rate) : 0;
      const freeShip = promoCheck.valid && promoCheck.freeDelivery;
      const delivery = payload.orderType === 'delivery' && subtotal > 0 && subtotal < 75000 && !freeShip ? 8000 : 0;
      const order = {
        order_code: 'JRC-' + Date.now().toString().slice(-6),
        customer_name: payload.customerName,
        customer_phone: payload.customerPhone,
        order_type: payload.orderType || 'delivery',
        address: payload.address || 'Outlet Pusat Juragan Roti Canai',
        payment_method: payload.paymentMethod || 'qris',
        promo_code: promoCheck.valid ? promoCheck.code : '',
        subtotal_idr: subtotal,
        discount_idr: discount,
        delivery_fee_idr: delivery,
        tax_idr: 0,
        total_idr: Math.max(0, subtotal - discount + delivery),
        notes: payload.notes || '',
        status: 'pending',
        created_at: new Date().toISOString(),
        items: items.map((i) => ({
          menu_item_id: i.menu_item_id || i.id,
          item_name: i.name,
          variant_label: `${i.portion_label || 'Regular'} · ${i.spice_label || 'Sedang'}`,
          unit_price_idr: Number(i.price_idr),
          quantity: Number(i.quantity),
          subtotal_idr: Number(i.price_idr) * Number(i.quantity),
          image_url: i.image_url || ''
        }))
      };
      const orders = readStorage(KEYS.ORDERS, []);
      orders.unshift(order);
      writeStorage(KEYS.ORDERS, orders);
      writeStorage(KEYS.CART, []);
      window.dispatchEvent(new CustomEvent('jrc:cart-updated', { detail: { items: [], totalQty: 0 } }));
      return { source: 'local-preview', order };
    }
  }

  async function fetchOrders(mineOnly = false) {
    try {
      return await apiFetch(`/api/orders${mineOnly ? '?mine=1' : ''}`);
    } catch {
      return { source: 'local-preview', orders: readStorage(KEYS.ORDERS, []) };
    }
  }

  async function fetchOrderByCode(code) {
    try {
      return await apiFetch(`/api/orders/${encodeURIComponent(code)}`);
    } catch {
      const orders = readStorage(KEYS.ORDERS, []);
      const order = (code && orders.find((o) => o.order_code === code)) || orders[0] || null;
      return { source: 'local-preview', order };
    }
  }

  async function cancelOrder(code) {
    try {
      return await apiFetch(`/api/orders/${encodeURIComponent(code)}/cancel`, { method: 'POST' });
    } catch (err) {
      if (window.location.protocol !== 'file:' && err.message !== 'Static file mode' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      const orders = readStorage(KEYS.ORDERS, []);
      const found = orders.find((o) => o.order_code === code);
      if (!found || found.status !== 'pending') {
        throw new Error('Pesanan sudah diproses dapur dan tidak dapat dibatalkan.');
      }
      found.status = 'cancelled';
      writeStorage(KEYS.ORDERS, orders);
      return { source: 'local-preview', order: found };
    }
  }

  async function updateOrderStatus(code, status) {
    try {
      return await apiFetch(`/api/orders/${encodeURIComponent(code)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
    } catch (err) {
      if (window.location.protocol !== 'file:' && err.message !== 'Static file mode' && !err.message.includes('Failed to fetch')) {
        throw err;
      }
      const orders = readStorage(KEYS.ORDERS, []);
      const found = orders.find((o) => o.order_code === code);
      if (found) {
        const allowed = ALLOWED_TRANSITIONS[found.status] || [];
        if (!allowed.includes(status)) throw new Error('Transisi status tidak diizinkan.');
        found.status = status;
        writeStorage(KEYS.ORDERS, orders);
      }
      return { source: 'local-preview', order: found };
    }
  }

  async function fetchAdminOverview() {
    return apiFetch('/api/admin/overview');
  }

  async function fetchPromos() {
    return apiFetch('/api/promos');
  }

  async function createPromo(payload) {
    return apiFetch('/api/promos', { method: 'POST', body: JSON.stringify(payload) });
  }

  async function updatePromo(code, payload) {
    return apiFetch(`/api/promos/${encodeURIComponent(code)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  }

  async function deletePromo(code) {
    return apiFetch(`/api/promos/${encodeURIComponent(code)}`, { method: 'DELETE' });
  }

  async function fetchSettings() {
    return apiFetch('/api/settings');
  }

  async function updateSettings(payload) {
    return apiFetch('/api/settings', { method: 'PATCH', body: JSON.stringify(payload) });
  }

  async function createAdminUser(payload) {
    return apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) });
  }

  async function updateAdminUser(id, payload) {
    return apiFetch(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  }

  async function loginUser(email, password) {
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      writeStorage(KEYS.USER, res.user);
      if (res.token) localStorage.setItem(KEYS.TOKEN, res.token);
      return res;
    } catch (error) {
      if (window.location.protocol !== 'file:' && error.message !== 'Static file mode' && !error.message.includes('Failed to fetch')) {
        throw error;
      }
      const lower = String(email || '').trim().toLowerCase();
      const user =
        lower === 'admin@juragancanai.id'
          ? { id: 2, first_name: 'Admin', last_name: 'Dapur JRC', email: lower, role: 'admin', points: 0 }
          : { id: 1, first_name: 'Raka', last_name: 'Wijaya', email: lower, role: 'customer', points: 0 };
      writeStorage(KEYS.USER, user);
      localStorage.setItem(KEYS.TOKEN, 'local-preview-token');
      return { source: 'local-preview', user };
    }
  }

  async function registerUser(payload) {
    try {
      const res = await apiFetch('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) });
      writeStorage(KEYS.USER, res.user);
      if (res.token) localStorage.setItem(KEYS.TOKEN, res.token);
      return res;
    } catch (error) {
      if (window.location.protocol !== 'file:' && error.message !== 'Static file mode' && !error.message.includes('Failed to fetch')) {
        throw error;
      }
      const user = {
        id: Date.now(),
        first_name: payload.firstName,
        last_name: payload.lastName || '',
        email: payload.email,
        role: 'customer',
        points: 0
      };
      writeStorage(KEYS.USER, user);
      localStorage.setItem(KEYS.TOKEN, 'local-preview-token');
      return { source: 'local-preview', user };
    }
  }

  function getCurrentUser() {
    return readStorage(KEYS.USER, null);
  }

  function logoutUser() {
    localStorage.removeItem(KEYS.USER);
    localStorage.removeItem(KEYS.TOKEN);
  }

  async function updateProfile(payload) {
    try {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      if (res.user) writeStorage(KEYS.USER, res.user);
      return res;
    } catch (error) {
      if (window.location.protocol !== 'file:' && error.message !== 'Static file mode' && !error.message.includes('Failed to fetch')) {
        throw error;
      }
      const cur = getCurrentUser();
      if (!cur) throw new Error('Silakan masuk terlebih dahulu.');
      const updated = {
        ...cur,
        first_name: String(payload.firstName || cur.first_name).trim(),
        last_name: String(payload.lastName ?? cur.last_name).trim(),
        phone: String(payload.phone ?? cur.phone ?? '').trim()
      };
      writeStorage(KEYS.USER, updated);
      return { source: 'local-preview', user: updated };
    }
  }

  async function subscribeNewsletter(email) {
    try {
      return await apiFetch('/api/newsletter', { method: 'POST', body: JSON.stringify({ email }) });
    } catch {
      return { source: 'local-preview', email };
    }
  }

  function getWishlist() {
    return new Set(readStorage(KEYS.WISHLIST, []));
  }

  function toggleWishlist(id) {
    const set = getWishlist();
    if (set.has(id)) set.delete(id);
    else set.add(id);
    writeStorage(KEYS.WISHLIST, [...set]);
    return set;
  }

  function recordRecentlyViewed(slug) {
    if (!slug) return;
    const list = readStorage(KEYS.RECENTLY_VIEWED, []).filter((s) => s !== slug);
    list.unshift(slug);
    writeStorage(KEYS.RECENTLY_VIEWED, list.slice(0, 4));
  }

  function getRecentlyViewed() {
    return readStorage(KEYS.RECENTLY_VIEWED, []);
  }

  function getOrderNote() {
    return localStorage.getItem(KEYS.ORDER_NOTE) || '';
  }

  function setOrderNote(note) {
    localStorage.setItem(KEYS.ORDER_NOTE, note);
  }

  window.JRC = window.JRC || {};
  window.JRC.api = {
    ALLOWED_TRANSITIONS,
    CATEGORY_NAMES,
    PORTION_SURCHARGE,
    PROMO_RULES,
    cancelOrder,
    clearCart,
    createAdminUser,
    createMenuItem,
    createOrder,
    createPromo,
    deleteMenuItem,
    deletePromo,
    evaluatePromo,
    fetchAdminOverview,
    fetchCart,
    fetchHealth,
    fetchOrderByCode,
    fetchOrders,
    fetchPromos,
    fetchSettings,
    formatRupiah,
    getCurrentUser,
    getDisplayPrice,
    getOrderNote,
    getRecentlyViewed,
    getStrikePrice,
    getWishlist,
    loginUser,
    logoutUser,
    recordRecentlyViewed,
    registerUser,
    searchMenu,
    setOrderNote,
    subscribeNewsletter,
    toggleWishlist,
    updateAdminUser,
    updateCartItem,
    updateMenuItem,
    updateOrderStatus,
    updateProfile,
    updateSettings,
    uploadMenuPhoto
  };
})();
