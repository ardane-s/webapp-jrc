import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT_DIR, loadEnv } from './env.js';
import { queryDb, getLastDbError } from './db.js';
import { getSupabasePublicConfig, getSupabaseAdminClient } from './supabase.js';
import { FALLBACK_CATEGORIES, FALLBACK_MENU_ITEMS } from './fallback-data.js';

loadEnv();

const PORT = Number(process.env.PORT || 3000);
const AUTH_SECRET = process.env.AUTH_SECRET || 'jrc-dev-hmac-secret-2026';
const LOCAL_STORE_PATH = path.join(ROOT_DIR, 'server', 'local-store.json');
const UPLOADS_DIR = path.join(ROOT_DIR, 'assets', 'uploads');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

const PORTION_SURCHARGE = {
  Regular: 0,
  Jumbo: 6000,
  'Paket 3 Pcs': 18000
};

const DEFAULT_PROMOS = [
  { code: 'CANAI10', label: 'Diskon 10%', rate: 0.1, minSubtotal: 30000, freeDelivery: false, isActive: true },
  { code: 'JURAGAN15', label: 'Diskon 15%', rate: 0.15, minSubtotal: 50000, freeDelivery: false, isActive: true },
  { code: 'GRATISONGKIR', label: 'Gratis Ongkir', rate: 0, minSubtotal: 25000, freeDelivery: true, isActive: true }
];

const DEFAULT_SETTINGS = {
  outletName: 'Juragan Roti Canai Kemang',
  openHours: '07:00 – 22:00 WIB',
  whatsapp: '0811-0022-3344',
  deliveryFeeIdr: 8000,
  freeDeliveryMinIdr: 75000,
  isOpen: true
};

const ALLOWED_TRANSITIONS = {
  pending: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed'],
  completed: [],
  cancelled: []
};

function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

function loadLocalStore() {
  const defaults = {
    menu: FALLBACK_MENU_ITEMS.map((item) => ({ ...item })),
    orders: [],
    subscribers: [],
    carts: {},
    promos: DEFAULT_PROMOS.map((p) => ({ ...p })),
    settings: { ...DEFAULT_SETTINGS },
    users: [
      {
        id: 1,
        first_name: 'Raka',
        last_name: 'Wijaya',
        email: 'member@juragancanai.id',
        phone: '081299887766',
        role: 'customer',
        points: 0,
        password_hash: hashPassword('juragan123')
      },
      {
        id: 2,
        first_name: 'Admin',
        last_name: 'Dapur JRC',
        email: 'admin@juragancanai.id',
        phone: '081100223344',
        role: 'admin',
        points: 0,
        password_hash: hashPassword('admin123')
      }
    ]
  };

  try {
    if (!fs.existsSync(LOCAL_STORE_PATH)) return defaults;
    const parsed = JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, 'utf8'));
    return {
      menu: Array.isArray(parsed.menu) && parsed.menu.length > 0
        ? parsed.menu
        : FALLBACK_MENU_ITEMS.map((item) => ({ ...item })),
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : [],
      carts: parsed.carts && typeof parsed.carts === 'object' ? parsed.carts : {},
      promos: Array.isArray(parsed.promos) && parsed.promos.length > 0 ? parsed.promos : defaults.promos,
      settings: parsed.settings && typeof parsed.settings === 'object' ? { ...DEFAULT_SETTINGS, ...parsed.settings } : defaults.settings,
      users: Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : defaults.users
    };
  } catch {
    return defaults;
  }
}

const localStore = loadLocalStore();

function saveLocalStore() {
  if (process.env.VERCEL) return;
  try {
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(localStore, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist local-store.json:', err.message);
  }
}

function signToken(user) {
  const payload = Buffer.from(
    JSON.stringify({ id: user.id, email: user.email, role: user.role, exp: Date.now() + 7 * 24 * 3600 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !token.includes('.')) return null;

  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAdmin(req, res) {
  const claims = verifyToken(req);
  if (!claims || claims.role !== 'admin') {
    sendJson(res, 403, { error: 'Akses ditolak: Endpoint ini khusus Admin Dapur Juragan.' });
    return null;
  }
  return claims;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function getSessionId(req) {
  const headerId = req.headers['x-session-id'];
  if (typeof headerId === 'string' && headerId.trim()) {
    return headerId.trim().slice(0, 120);
  }
  return 'guest-default';
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(req.body.trim() ? JSON.parse(req.body) : {});
    } catch {
      return Promise.reject(new Error('Invalid JSON body'));
    }
  }
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > maxBytes) reject(new Error('Ukuran data melebihi batas (6 MB).'));
    });
    req.on('end', () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getEffectiveUnitPrice(menuItem, portionLabel = 'Regular') {
  const basePrice =
    menuItem.is_flash_sale && Number(menuItem.flash_price_idr) > 0
      ? Number(menuItem.flash_price_idr)
      : Number(menuItem.price_idr);
  const surcharge = PORTION_SURCHARGE[portionLabel] ?? 0;
  return basePrice + surcharge;
}

function computeOrderTotals(items, orderType, promoCode) {
  const subtotalIdr = items.reduce((sum, item) => sum + Number(item.unit_price_idr) * Number(item.quantity), 0);
  const code = String(promoCode || '').trim().toUpperCase();
  const rule = (localStore.promos || []).find((p) => p.code === code && p.isActive !== false);

  let discountIdr = 0;
  let promoApplied = '';
  let freeShippingByPromo = false;

  if (rule && subtotalIdr >= Number(rule.minSubtotal || 0)) {
    discountIdr = Math.round(subtotalIdr * Number(rule.rate || 0));
    freeShippingByPromo = Boolean(rule.freeDelivery);
    promoApplied = code;
  }

  const baseFee = Number(localStore.settings?.deliveryFeeIdr ?? 8000);
  const freeMin = Number(localStore.settings?.freeDeliveryMinIdr ?? 75000);
  let deliveryFeeIdr = 0;
  if (orderType === 'delivery' && subtotalIdr > 0 && subtotalIdr < freeMin && !freeShippingByPromo) {
    deliveryFeeIdr = baseFee;
  }

  const totalIdr = Math.max(0, subtotalIdr - discountIdr + deliveryFeeIdr);
  return { subtotalIdr, discountIdr, deliveryFeeIdr, totalIdr, promoApplied };
}

function toLocalDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildAdminOverview(ordersList = [], menuRows = [], usersList = [], subscriberCount = 0) {
  const validOrders = ordersList.filter((o) => o.status !== 'cancelled');
  const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.total_idr || 0), 0);
  const grossSubtotal = validOrders.reduce((sum, o) => sum + Number(o.subtotal_idr || 0), 0);
  const totalDiscount = validOrders.reduce((sum, o) => sum + Number(o.discount_idr || 0), 0);
  const totalDeliveryFee = validOrders.reduce((sum, o) => sum + Number(o.delivery_fee_idr || 0), 0);
  const avgOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;

  const pendingCount = ordersList.filter((o) => o.status === 'pending').length;
  const preparingCount = ordersList.filter((o) => o.status === 'preparing').length;
  const readyCount = ordersList.filter((o) => o.status === 'ready').length;
  const completedCount = ordersList.filter((o) => o.status === 'completed').length;
  const cancelledCount = ordersList.filter((o) => o.status === 'cancelled').length;
  const completionRate = ordersList.length > 0 ? Math.round((completedCount / ordersList.length) * 100) : 0;

  const availableMenu = menuRows.filter((m) => m.is_available).length;
  const flashSaleCount = menuRows.filter((m) => m.is_flash_sale && m.is_available).length;
  const missingPhotoMenus = menuRows.filter((m) => !String(m.image_url || '').trim());
  const lowStock = menuRows.filter((m) => Number(m.stock_qty) <= 10);
  const outOfStockCount = menuRows.filter((m) => Number(m.stock_qty) <= 0).length;
  const totalStockUnits = menuRows.reduce((sum, m) => sum + Math.max(0, Number(m.stock_qty || 0)), 0);

  // 7-day rolling statistics
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const dailyMap = new Map();
  const dailyStats = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dt = new Date();
    dt.setHours(0, 0, 0, 0);
    dt.setDate(dt.getDate() - i);
    const key = toLocalDateKey(dt);
    const entry = {
      dateKey: key,
      label: `${dayNames[dt.getDay()]} ${dt.getDate()}/${dt.getMonth() + 1}`,
      ordersCount: 0,
      revenue: 0
    };
    dailyMap.set(key, entry);
    dailyStats.push(entry);
  }

  validOrders.forEach((o) => {
    const dt = new Date(o.created_at || Date.now());
    if (Number.isNaN(dt.getTime())) return;
    const key = toLocalDateKey(dt);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.ordersCount += 1;
      bucket.revenue += Number(o.total_idr || 0);
    }
  });

  // Category, order type, payment, and top menu aggregations
  const menuById = new Map(menuRows.map((m) => [Number(m.id), m]));
  const catStatsMap = new Map(
    FALLBACK_CATEGORIES.map((c) => [c.slug, { slug: c.slug, name: c.name, menuCount: 0, soldQty: 0, revenue: 0 }])
  );
  menuRows.forEach((m) => {
    const c = catStatsMap.get(m.category_slug);
    if (c) c.menuCount += 1;
  });

  const orderTypeBreakdown = { delivery: 0, pickup: 0 };
  const paymentMap = new Map();
  const itemSalesMap = new Map();
  const customerSpendMap = new Map();

  validOrders.forEach((o) => {
    const oType = o.order_type === 'pickup' ? 'pickup' : 'delivery';
    orderTypeBreakdown[oType] += 1;

    const pMethod = String(o.payment_method || 'qris').toUpperCase();
    const pm = paymentMap.get(pMethod) || { method: pMethod, count: 0, revenue: 0 };
    pm.count += 1;
    pm.revenue += Number(o.total_idr || 0);
    paymentMap.set(pMethod, pm);

    if (o.user_id) {
      const cs = customerSpendMap.get(Number(o.user_id)) || { ordersCount: 0, totalSpent: 0 };
      cs.ordersCount += 1;
      cs.totalSpent += Number(o.total_idr || 0);
      customerSpendMap.set(Number(o.user_id), cs);
    }

    (o.items || []).forEach((line) => {
      const mId = Number(line.menu_item_id || 0);
      const qty = Number(line.quantity || 0);
      const sub = Number(line.subtotal_idr || Number(line.unit_price_idr || 0) * qty);
      const refMenu = menuById.get(mId);
      const catSlug = refMenu?.category_slug || 'canai-gurih';
      const catBucket = catStatsMap.get(catSlug);
      if (catBucket) {
        catBucket.soldQty += qty;
        catBucket.revenue += sub;
      }

      const key = mId || line.item_name;
      const prev = itemSalesMap.get(key) || {
        menu_item_id: mId,
        name: refMenu?.name || line.item_name || 'Menu',
        category_name: refMenu?.category_name || categoryNameFromSlug(catSlug),
        image_url: refMenu?.image_url || '',
        stock_qty: refMenu?.stock_qty ?? 0,
        soldQty: 0,
        revenue: 0
      };
      prev.soldQty += qty;
      prev.revenue += sub;
      itemSalesMap.set(key, prev);
    });
  });

  const topMenus = [...itemSalesMap.values()].sort((a, b) => b.soldQty - a.soldQty || b.revenue - a.revenue).slice(0, 6);
  const accounts = usersList.map((u) => {
    const spend = customerSpendMap.get(Number(u.id)) || { ordersCount: 0, totalSpent: 0 };
    return {
      id: u.id,
      first_name: u.first_name,
      last_name: u.last_name || '',
      email: u.email,
      phone: u.phone || '',
      role: u.role || 'customer',
      points: Number(u.points || 0),
      ordersCount: spend.ordersCount,
      totalSpent: spend.totalSpent
    };
  });

  return {
    kpis: {
      totalRevenue,
      grossSubtotal,
      totalDiscount,
      totalDeliveryFee,
      avgOrderValue,
      totalOrders: ordersList.length,
      pendingCount,
      preparingCount,
      readyCount,
      progressCount: preparingCount + readyCount,
      completedCount,
      cancelledCount,
      completionRate,
      totalMenu: menuRows.length,
      availableMenu,
      flashSaleCount,
      missingPhotoCount: missingPhotoMenus.length,
      lowStockCount: lowStock.length,
      outOfStockCount,
      totalStockUnits,
      memberCount: accounts.filter((a) => a.role === 'customer').length,
      staffAdminCount: accounts.filter((a) => a.role !== 'customer').length,
      subscriberCount
    },
    dailyStats,
    categoryBreakdown: [...catStatsMap.values()],
    orderTypeBreakdown,
    paymentBreakdown: [...paymentMap.values()],
    topMenus,
    lowStock,
    missingPhotoMenus: missingPhotoMenus.slice(0, 8),
    accounts
  };
}

function getLocalCart(sessionId) {
  if (!Array.isArray(localStore.carts[sessionId])) {
    localStore.carts[sessionId] = [];
  }
  return localStore.carts[sessionId];
}

function formatLocalCart(entries) {
  return entries
    .map((entry) => {
      const item = localStore.menu.find((m) => m.id === entry.menu_item_id);
      if (!item) return null;
      return {
        menu_item_id: item.id,
        slug: item.slug,
        name: item.name,
        image_url: item.image_url,
        portion_label: entry.portion_label || 'Regular',
        spice_label: entry.spice_label || 'Sedang',
        price_idr: getEffectiveUnitPrice(item, entry.portion_label),
        stock_qty: item.stock_qty,
        quantity: entry.quantity
      };
    })
    .filter(Boolean);
}

function categoryNameFromSlug(slug) {
  return FALLBACK_CATEGORIES.find((c) => c.slug === slug)?.name || slug;
}

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;

  if (req.method === 'GET' && pathname === '/api/health') {
    const result = await queryDb('SELECT NOW() AS server_time');
    if (result) return sendJson(res, 200, { ok: true, database: 'postgresql', serverTime: result.rows[0].server_time });
    return sendJson(res, 200, { ok: true, database: 'fallback', message: getLastDbError() || 'Mode lokal aktif (JSON Store)' });
  }

  if (req.method === 'GET' && pathname === '/api/supabase/config') {
    const cfg = getSupabasePublicConfig();
    return sendJson(res, 200, {
      configured: Boolean(cfg.url && cfg.publishableKey),
      url: cfg.url,
      publishableKey: cfg.publishableKey
    });
  }

  // ADMIN-ONLY PHOTO UPLOAD -> Saves file directly to assets/uploads/
  if (pathname === '/api/upload' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;
    const body = await readJsonBody(req, 8 * 1024 * 1024);
    const dataUrl = String(body.dataUrl || '');
    const match = /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return sendJson(res, 400, { error: 'Format gambar harus PNG, JPG, WEBP, atau SVG.' });
    }

    const ext = match[1] === 'svg+xml' ? 'svg' : match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      return sendJson(res, 400, { error: 'Ukuran gambar maksimal 5 MB.' });
    }

    const safeBase = String(body.fileName || 'menu')
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'menu';
    const fileName = `${safeBase}-${Date.now()}.${ext}`;
    const mimeType = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;

    const supabaseAdmin = await getSupabaseAdminClient();
    if (supabaseAdmin) {
      let { error: upErr } = await supabaseAdmin.storage
        .from('menu-images')
        .upload(fileName, buffer, { contentType: mimeType, upsert: false });

      if (upErr && /bucket.*not found/i.test(upErr.message || '')) {
        await supabaseAdmin.storage.createBucket('menu-images', { public: true }).catch(() => {});
        const retry = await supabaseAdmin.storage
          .from('menu-images')
          .upload(fileName, buffer, { contentType: mimeType, upsert: false });
        upErr = retry.error;
      }

      if (upErr) {
        if (process.env.VERCEL) {
          return sendJson(res, 500, { error: `Upload Supabase Storage gagal: ${upErr.message}` });
        }
      } else {
        const { data: pubData } = supabaseAdmin.storage.from('menu-images').getPublicUrl(fileName);
        if (pubData?.publicUrl) {
          return sendJson(res, 201, { source: 'supabase-storage', imageUrl: pubData.publicUrl });
        }
      }
    } else if (process.env.VERCEL) {
      return sendJson(res, 500, { error: 'SUPABASE_SECRET_KEY belum terpasang di Environment Variables Vercel.' });
    }

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buffer);

    return sendJson(res, 201, { source: 'local-uploads', imageUrl: `assets/uploads/${fileName}` });
  }

  // MENU LIST & FILTERING
  if (pathname === '/api/menu' && req.method === 'GET') {
    const q = (searchParams.get('q') || '').trim();
    const category = (searchParams.get('category') || '').trim();
    const slug = (searchParams.get('slug') || '').trim();
    const flashOnly = searchParams.get('flash') === '1';
    const includeAll = searchParams.get('all') === '1';

    const dbResult = await queryDb(
      `SELECT m.*, c.slug AS category_slug, c.name AS category_name
       FROM menu_items m
       LEFT JOIN categories c ON c.id = m.category_id
       WHERE ($1 = TRUE OR (m.is_available = TRUE AND m.stock_qty > 0))
         AND ($2 = '' OR m.slug = $2)
         AND ($3 = '' OR c.slug = $3)
         AND ($4 = FALSE OR m.is_flash_sale = TRUE)
         AND ($5 = '' OR m.name ILIKE $6 OR m.description ILIKE $6 OR COALESCE(c.name, '') ILIKE $6)
       ORDER BY COALESCE(c.sort_order, 999), m.id`,
      [includeAll, slug, category, flashOnly, q, `%${q}%`]
    );

    if (dbResult) return sendJson(res, 200, { source: 'postgresql', items: dbResult.rows });

    const lowered = q.toLowerCase();
    const items = localStore.menu.filter((item) => {
      if (!includeAll && (!item.is_available || item.stock_qty <= 0)) return false;
      if (slug && item.slug !== slug) return false;
      if (category && item.category_slug !== category) return false;
      if (flashOnly && !item.is_flash_sale) return false;
      if (!lowered) return true;
      return (
        item.name.toLowerCase().includes(lowered) ||
        item.description.toLowerCase().includes(lowered) ||
        item.category_name.toLowerCase().includes(lowered)
      );
    });
    return sendJson(res, 200, { source: 'fallback', items });
  }

  // ADMIN-ONLY MENU CREATE
  if (pathname === '/api/menu' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const priceIdr = Number(body.priceIdr);
    const originalPriceIdr = Number(body.originalPriceIdr || 0);
    const categorySlug = String(body.categorySlug || 'canai-gurih').trim();
    const description = String(body.description || '').trim();
    const story = String(body.story || '').trim();
    const stockQty = Math.max(0, Number(body.stockQty ?? 20));
    const prepMinutes = Math.max(1, Number(body.prepMinutes ?? 10));
    const isFlashSale = Boolean(body.isFlashSale);
    const flashPriceIdr = Number(body.flashPriceIdr || 0);
    const isSpicy = Boolean(body.isSpicy);
    const badge = String(body.badge || (isFlashSale ? 'Flash Sale' : '')).trim();
    const imageUrl = String(body.imageUrl || '').trim();
    const caloriesKcal = Number(body.caloriesKcal ?? 360);
    const proteinG = Number(body.proteinG ?? 12);
    const carbsG = Number(body.carbsG ?? 42);
    const fatG = Number(body.fatG ?? 14);
    const ingredients = String(body.ingredients || 'Adonan Canai, Mentega Ghee').trim();
    const allergens = String(body.allergens || 'Gluten, Susu').trim();

    if (!name || !Number.isFinite(priceIdr) || priceIdr <= 0) {
      return sendJson(res, 400, { error: 'Nama menu dan harga valid wajib diisi.' });
    }
    if (isFlashSale && (flashPriceIdr <= 0 || flashPriceIdr >= priceIdr)) {
      return sendJson(res, 400, { error: 'Harga Flash Sale harus lebih rendah dari harga normal.' });
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString().slice(-4);

    const dbResult = await queryDb(
      `INSERT INTO menu_items (
         category_id, slug, name, description, story, price_idr, original_price_idr,
         is_flash_sale, flash_price_idr, stock_qty, image_url, badge, prep_minutes,
         calories_kcal, protein_g, carbs_g, fat_g, ingredients, allergens, is_spicy, is_available
       )
       VALUES (
         (SELECT id FROM categories WHERE slug = $1 LIMIT 1),
         $2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,TRUE
       )
       RETURNING *`,
      [
        categorySlug, slug, name, description, story || description, Math.round(priceIdr), Math.round(originalPriceIdr),
        isFlashSale, Math.round(flashPriceIdr), stockQty, imageUrl, badge, prepMinutes,
        caloriesKcal, proteinG, carbsG, fatG, ingredients, allergens, isSpicy
      ]
    );
    if (dbResult) return sendJson(res, 201, { source: 'postgresql', item: dbResult.rows[0] });

    const newItem = {
      id: Math.max(0, ...localStore.menu.map((m) => m.id)) + 1,
      slug,
      name,
      category_slug: categorySlug,
      category_name: categoryNameFromSlug(categorySlug),
      description: description || 'Roti canai hangat buatan Juragan.',
      story: story || description || 'Dibuat segar saat dipesan.',
      price_idr: Math.round(priceIdr),
      original_price_idr: Math.round(originalPriceIdr),
      is_flash_sale: isFlashSale,
      flash_price_idr: Math.round(flashPriceIdr),
      stock_qty: stockQty,
      image_url: imageUrl,
      badge,
      prep_minutes: prepMinutes,
      calories_kcal: caloriesKcal,
      protein_g: proteinG,
      carbs_g: carbsG,
      fat_g: fatG,
      ingredients,
      allergens,
      is_spicy: isSpicy,
      rating: 4.9,
      review_count: 1,
      is_available: true
    };
    localStore.menu.push(newItem);
    saveLocalStore();
    return sendJson(res, 201, { source: 'fallback', item: newItem });
  }

  // ADMIN-ONLY MENU FULL UPDATE (Edit fields, photo, stock, availability, flash sale)
  if (pathname.startsWith('/api/menu/') && req.method === 'PATCH') {
    if (!requireAdmin(req, res)) return;
    const id = Number(pathname.split('/').pop());
    const body = await readJsonBody(req);

    const name = body.name !== undefined ? String(body.name).trim() : null;
    const categorySlug = body.categorySlug !== undefined ? String(body.categorySlug).trim() : null;
    const priceIdr = Number.isFinite(Number(body.priceIdr)) && Number(body.priceIdr) > 0 ? Math.round(Number(body.priceIdr)) : null;
    const originalPriceIdr = Number.isFinite(Number(body.originalPriceIdr)) ? Math.round(Number(body.originalPriceIdr)) : null;
    const description = body.description !== undefined ? String(body.description).trim() : null;
    const story = body.story !== undefined ? String(body.story).trim() : null;
    const imageUrl = body.imageUrl !== undefined ? String(body.imageUrl).trim() : null;
    const badge = body.badge !== undefined ? String(body.badge).trim() : null;
    const isAvailable = typeof body.isAvailable === 'boolean' ? body.isAvailable : null;
    const stockQty = Number.isFinite(Number(body.stockQty)) ? Math.max(0, Number(body.stockQty)) : null;
    const isFlashSale = typeof body.isFlashSale === 'boolean' ? body.isFlashSale : null;
    const flashPriceIdr = Number.isFinite(Number(body.flashPriceIdr)) ? Math.max(0, Math.round(Number(body.flashPriceIdr))) : null;
    const isSpicy = typeof body.isSpicy === 'boolean' ? body.isSpicy : null;
    const prepMinutes = Number.isFinite(Number(body.prepMinutes)) ? Math.max(1, Number(body.prepMinutes)) : null;

    const dbResult = await queryDb(
      `UPDATE menu_items
       SET name = COALESCE($2, name),
           category_id = COALESCE((SELECT id FROM categories WHERE slug = $3 LIMIT 1), category_id),
           price_idr = COALESCE($4, price_idr),
           original_price_idr = COALESCE($5, original_price_idr),
           description = COALESCE($6, description),
           story = COALESCE($7, story),
           image_url = COALESCE($8, image_url),
           badge = COALESCE($9, badge),
           is_available = COALESCE($10, is_available),
           stock_qty = COALESCE($11, stock_qty),
           is_flash_sale = COALESCE($12, is_flash_sale),
           flash_price_idr = COALESCE($13, flash_price_idr),
           is_spicy = COALESCE($14, is_spicy),
           prep_minutes = COALESCE($15, prep_minutes)
       WHERE id = $1
       RETURNING *`,
      [id, name, categorySlug, priceIdr, originalPriceIdr, description, story, imageUrl, badge, isAvailable, stockQty, isFlashSale, flashPriceIdr, isSpicy, prepMinutes]
    );
    if (dbResult && dbResult.rows[0]) return sendJson(res, 200, { source: 'postgresql', item: dbResult.rows[0] });

    const found = localStore.menu.find((m) => m.id === id);
    if (!found) return sendJson(res, 404, { error: 'Menu tidak ditemukan.' });
    if (name !== null) found.name = name;
    if (categorySlug !== null) {
      found.category_slug = categorySlug;
      found.category_name = categoryNameFromSlug(categorySlug);
    }
    if (priceIdr !== null) found.price_idr = priceIdr;
    if (originalPriceIdr !== null) found.original_price_idr = originalPriceIdr;
    if (description !== null) found.description = description;
    if (story !== null) found.story = story;
    if (imageUrl !== null) found.image_url = imageUrl;
    if (badge !== null) found.badge = badge;
    if (isAvailable !== null) found.is_available = isAvailable;
    if (stockQty !== null) found.stock_qty = stockQty;
    if (isFlashSale !== null) found.is_flash_sale = isFlashSale;
    if (flashPriceIdr !== null) found.flash_price_idr = flashPriceIdr;
    if (isSpicy !== null) found.is_spicy = isSpicy;
    if (prepMinutes !== null) found.prep_minutes = prepMinutes;
    saveLocalStore();
    return sendJson(res, 200, { source: 'fallback', item: found });
  }

  if (pathname.startsWith('/api/menu/') && req.method === 'DELETE') {
    if (!requireAdmin(req, res)) return;
    const id = Number(pathname.split('/').pop());
    const dbResult = await queryDb('DELETE FROM menu_items WHERE id = $1 RETURNING id', [id]);
    if (dbResult) return sendJson(res, 200, { source: 'postgresql', deletedId: id });
    localStore.menu = localStore.menu.filter((m) => m.id !== id);
    saveLocalStore();
    return sendJson(res, 200, { source: 'fallback', deletedId: id });
  }

  // CART
  if (pathname === '/api/cart') {
    const sessionId = getSessionId(req);

    if (req.method === 'GET') {
      const dbResult = await queryDb(
        `SELECT ci.menu_item_id, ci.portion_label, ci.spice_label, ci.quantity,
                m.slug, m.name, m.image_url, m.price_idr, m.is_flash_sale, m.flash_price_idr, m.stock_qty
         FROM cart_items ci
         JOIN menu_items m ON m.id = ci.menu_item_id
         WHERE ci.session_id = $1
         ORDER BY ci.id`,
        [sessionId]
      );
      if (dbResult) {
        const items = dbResult.rows.map((r) => ({ ...r, price_idr: getEffectiveUnitPrice(r, r.portion_label) }));
        const totalQty = items.reduce((sum, row) => sum + Number(row.quantity), 0);
        return sendJson(res, 200, { source: 'postgresql', items, totalQty });
      }
      const items = formatLocalCart(getLocalCart(sessionId));
      const totalQty = items.reduce((sum, row) => sum + row.quantity, 0);
      return sendJson(res, 200, { source: 'fallback', items, totalQty });
    }

    if (req.method === 'DELETE') {
      const dbResult = await queryDb('DELETE FROM cart_items WHERE session_id = $1', [sessionId]);
      if (dbResult) return sendJson(res, 200, { source: 'postgresql', items: [], totalQty: 0 });
      localStore.carts[sessionId] = [];
      saveLocalStore();
      return sendJson(res, 200, { source: 'fallback', items: [], totalQty: 0 });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const menuItemId = Number(body.menuItemId);
      const delta = Number(body.delta ?? 1);
      const portionLabel = String(body.portionLabel || 'Regular').slice(0, 40);
      const spiceLabel = String(body.spiceLabel || 'Sedang').slice(0, 40);

      if (!Number.isInteger(menuItemId) || menuItemId <= 0 || !Number.isInteger(delta)) {
        return sendJson(res, 400, { error: 'menuItemId dan delta bilangan bulat wajib diisi.' });
      }

      const dbMenu = await queryDb('SELECT * FROM menu_items WHERE id = $1', [menuItemId]);
      if (dbMenu) {
        const item = dbMenu.rows[0];
        if (!item || !item.is_available) return sendJson(res, 400, { error: 'Menu sedang tidak tersedia.' });

        const unitPrice = getEffectiveUnitPrice(item, portionLabel);
        const existingRow = await queryDb(
          'SELECT quantity FROM cart_items WHERE session_id = $1 AND menu_item_id = $2 AND portion_label = $3 AND spice_label = $4',
          [sessionId, menuItemId, portionLabel, spiceLabel]
        );
        const currentQty = Number(existingRow?.rows[0]?.quantity || 0);
        const nextQty = currentQty + delta;

        if (nextQty > item.stock_qty) {
          return sendJson(res, 400, { error: `Stok ${item.name} hanya tersisa ${item.stock_qty} porsi.` });
        }

        if (nextQty <= 0) {
          await queryDb(
            'DELETE FROM cart_items WHERE session_id = $1 AND menu_item_id = $2 AND portion_label = $3 AND spice_label = $4',
            [sessionId, menuItemId, portionLabel, spiceLabel]
          );
        } else {
          await queryDb(
            `INSERT INTO cart_items (session_id, menu_item_id, portion_label, spice_label, unit_price_idr, quantity)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (session_id, menu_item_id, portion_label, spice_label)
             DO UPDATE SET quantity = $6, unit_price_idr = $5`,
            [sessionId, menuItemId, portionLabel, spiceLabel, unitPrice, nextQty]
          );
        }

        const updated = await queryDb(
          `SELECT ci.menu_item_id, ci.portion_label, ci.spice_label, ci.quantity,
                  m.slug, m.name, m.image_url, m.price_idr, m.is_flash_sale, m.flash_price_idr, m.stock_qty
           FROM cart_items ci
           JOIN menu_items m ON m.id = ci.menu_item_id
           WHERE ci.session_id = $1 ORDER BY ci.id`,
          [sessionId]
        );
        const items = (updated?.rows || []).map((r) => ({ ...r, price_idr: getEffectiveUnitPrice(r, r.portion_label) }));
        const totalQty = items.reduce((sum, row) => sum + Number(row.quantity), 0);
        return sendJson(res, 200, { source: 'postgresql', items, totalQty });
      }

      const menuItem = localStore.menu.find((m) => m.id === menuItemId);
      if (!menuItem || !menuItem.is_available) return sendJson(res, 400, { error: 'Menu tidak tersedia.' });

      const entries = getLocalCart(sessionId);
      const existing = entries.find(
        (e) => e.menu_item_id === menuItemId && e.portion_label === portionLabel && e.spice_label === spiceLabel
      );
      const nextQty = (existing ? existing.quantity : 0) + delta;

      if (nextQty > menuItem.stock_qty) {
        return sendJson(res, 400, { error: `Stok ${menuItem.name} hanya tersisa ${menuItem.stock_qty} porsi.` });
      }

      if (existing) {
        existing.quantity = nextQty;
        if (nextQty <= 0) {
          localStore.carts[sessionId] = entries.filter(
            (e) => !(e.menu_item_id === menuItemId && e.portion_label === portionLabel && e.spice_label === spiceLabel)
          );
        }
      } else if (delta > 0) {
        entries.push({ menu_item_id: menuItemId, portion_label: portionLabel, spice_label: spiceLabel, quantity: delta });
      }
      saveLocalStore();
      const items = formatLocalCart(getLocalCart(sessionId));
      const totalQty = items.reduce((sum, row) => sum + row.quantity, 0);
      return sendJson(res, 200, { source: 'fallback', items, totalQty });
    }
  }

  if (pathname === '/api/promo/validate' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const code = String(body.code || '').trim().toUpperCase();
    const subtotalIdr = Number(body.subtotalIdr || 0);
    const rule = PROMO_RULES[code];
    if (!rule) return sendJson(res, 400, { error: 'Kode promo tidak dikenali.' });
    if (subtotalIdr < rule.minSubtotal) {
      return sendJson(res, 400, { error: `Minimal belanja Rp ${rule.minSubtotal.toLocaleString('id-ID')} untuk kode ${code}.` });
    }
    return sendJson(res, 200, { code, ...rule });
  }

  // ORDERS
  if (pathname === '/api/orders' && req.method === 'GET') {
    const claims = verifyToken(req);
    const isAdmin = claims?.role === 'admin';
    const customerOnly = searchParams.get('mine') === '1' && claims?.id;

    const dbResult = await queryDb(
      `SELECT o.*,
              COALESCE(json_agg(json_build_object(
                'menu_item_id', oi.menu_item_id,
                'item_name', oi.item_name,
                'variant_label', oi.variant_label,
                'unit_price_idr', oi.unit_price_idr,
                'quantity', oi.quantity,
                'subtotal_idr', oi.subtotal_idr
              )) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE ($1 = FALSE OR o.user_id = $2)
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [Boolean(customerOnly && !isAdmin), claims?.id || 0]
    );
    if (dbResult) return sendJson(res, 200, { source: 'postgresql', orders: dbResult.rows });

    const filtered = customerOnly && !isAdmin ? localStore.orders.filter((o) => o.user_id === claims.id) : localStore.orders;
    return sendJson(res, 200, { source: 'fallback', orders: filtered });
  }

  if (pathname === '/api/orders' && req.method === 'POST') {
    const sessionId = getSessionId(req);
    const claims = verifyToken(req);
    const body = await readJsonBody(req);
    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').trim();
    const orderType = ['delivery', 'pickup', 'dine_in'].includes(body.orderType) ? body.orderType : 'delivery';
    const address = String(body.address || '').trim();
    const paymentMethod = String(body.paymentMethod || 'qris');
    const promoCode = String(body.promoCode || '').trim().toUpperCase();
    const notes = String(body.notes || '').trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !customerPhone || rawItems.length === 0) {
      return sendJson(res, 400, { error: 'Data pemesan dan minimal 1 item wajib diisi.' });
    }
    if (orderType === 'delivery' && address.length < 6) {
      return sendJson(res, 400, { error: 'Alamat pengiriman lengkap wajib diisi untuk layanan antar.' });
    }

    const dbHealth = await queryDb('SELECT 1');
    if (dbHealth) {
      const verifiedItems = [];
      for (const reqItem of rawItems) {
        const menuId = Number(reqItem.menu_item_id || reqItem.id);
        const qty = Number(reqItem.quantity || 1);
        const portion = String(reqItem.portion_label || 'Regular');
        const spice = String(reqItem.spice_label || 'Sedang');

        const mRes = await queryDb('SELECT * FROM menu_items WHERE id = $1', [menuId]);
        const menuRow = mRes?.rows[0];
        if (!menuRow || !menuRow.is_available || menuRow.stock_qty < qty) {
          return sendJson(res, 400, { error: `Stok ${menuRow?.name || 'menu'} tidak mencukupi.` });
        }
        const unitPrice = getEffectiveUnitPrice(menuRow, portion);
        verifiedItems.push({
          menu_item_id: menuRow.id,
          item_name: menuRow.name,
          variant_label: `${portion} · ${spice}`,
          unit_price_idr: unitPrice,
          quantity: qty,
          subtotal_idr: unitPrice * qty,
          image_url: menuRow.image_url
        });
      }

      const totals = computeOrderTotals(verifiedItems, orderType, promoCode);
      const orderCode = 'JRC-' + Date.now().toString().slice(-6) + Math.floor(10 + Math.random() * 89);

      const dbOrder = await queryDb(
        `INSERT INTO orders (
           order_code, user_id, customer_name, customer_phone, order_type, address, payment_method,
           promo_code, subtotal_idr, discount_idr, delivery_fee_idr, tax_idr, total_idr, notes, status
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,0,$12,$13,'pending')
         RETURNING *`,
        [
          orderCode, claims?.id || null, customerName, customerPhone, orderType,
          address || 'Outlet Pusat Juragan Roti Canai', paymentMethod, totals.promoApplied,
          totals.subtotalIdr, totals.discountIdr, totals.deliveryFeeIdr, totals.totalIdr, notes
        ]
      );

      const orderId = dbOrder.rows[0].id;
      for (const vi of verifiedItems) {
        await queryDb(
          `INSERT INTO order_items (order_id, menu_item_id, item_name, variant_label, unit_price_idr, quantity, subtotal_idr)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [orderId, vi.menu_item_id, vi.item_name, vi.variant_label, vi.unit_price_idr, vi.quantity, vi.subtotal_idr]
        );
        await queryDb('UPDATE menu_items SET stock_qty = GREATEST(0, stock_qty - $2) WHERE id = $1', [vi.menu_item_id, vi.quantity]);
      }
      await queryDb('DELETE FROM cart_items WHERE session_id = $1', [sessionId]);
      return sendJson(res, 201, { source: 'postgresql', order: { ...dbOrder.rows[0], items: verifiedItems } });
    }

    const verifiedItems = [];
    for (const reqItem of rawItems) {
      const menuId = Number(reqItem.menu_item_id || reqItem.id);
      const qty = Number(reqItem.quantity || 1);
      const portion = String(reqItem.portion_label || 'Regular');
      const spice = String(reqItem.spice_label || 'Sedang');
      const menuItem = localStore.menu.find((m) => m.id === menuId);
      if (!menuItem || !menuItem.is_available || menuItem.stock_qty < qty) {
        return sendJson(res, 400, { error: `Stok ${menuItem?.name || 'menu'} tidak mencukupi.` });
      }
      const unitPrice = getEffectiveUnitPrice(menuItem, portion);
      verifiedItems.push({
        menu_item_id: menuItem.id,
        item_name: menuItem.name,
        variant_label: `${portion} · ${spice}`,
        unit_price_idr: unitPrice,
        quantity: qty,
        subtotal_idr: unitPrice * qty,
        image_url: menuItem.image_url
      });
    }

    for (const vi of verifiedItems) {
      const m = localStore.menu.find((item) => item.id === vi.menu_item_id);
      if (m) m.stock_qty = Math.max(0, m.stock_qty - vi.quantity);
    }

    const totals = computeOrderTotals(verifiedItems, orderType, promoCode);
    const orderCode = 'JRC-' + Date.now().toString().slice(-6) + Math.floor(10 + Math.random() * 89);
    const orderRecord = {
      order_code: orderCode,
      user_id: claims?.id || null,
      customer_name: customerName,
      customer_phone: customerPhone,
      order_type: orderType,
      address: address || 'Outlet Pusat Juragan Roti Canai',
      payment_method: paymentMethod,
      promo_code: totals.promoApplied,
      subtotal_idr: totals.subtotalIdr,
      discount_idr: totals.discountIdr,
      delivery_fee_idr: totals.deliveryFeeIdr,
      tax_idr: 0,
      total_idr: totals.totalIdr,
      notes,
      status: 'pending',
      points_awarded: false,
      created_at: new Date().toISOString(),
      items: verifiedItems
    };
    localStore.orders.unshift(orderRecord);
    localStore.carts[sessionId] = [];
    saveLocalStore();
    return sendJson(res, 201, { source: 'fallback', order: orderRecord });
  }

  if (pathname.endsWith('/cancel') && pathname.startsWith('/api/orders/') && req.method === 'POST') {
    const code = decodeURIComponent(pathname.split('/')[3] || '');
    const dbRes = await queryDb('SELECT * FROM orders WHERE order_code = $1', [code]);
    if (dbRes && dbRes.rows[0]) {
      const order = dbRes.rows[0];
      if (order.status !== 'pending') {
        return sendJson(res, 400, { error: 'Pesanan sudah masuk proses dapur dan tidak dapat dibatalkan.' });
      }
      await queryDb("UPDATE orders SET status = 'cancelled' WHERE order_code = $1", [code]);
      const itemsRes = await queryDb('SELECT menu_item_id, quantity FROM order_items WHERE order_id = $1', [order.id]);
      for (const row of itemsRes?.rows || []) {
        await queryDb('UPDATE menu_items SET stock_qty = stock_qty + $2 WHERE id = $1', [row.menu_item_id, row.quantity]);
      }
      return sendJson(res, 200, { source: 'postgresql', order: { ...order, status: 'cancelled' } });
    }

    const found = localStore.orders.find((o) => o.order_code === code);
    if (!found) return sendJson(res, 404, { error: 'Pesanan tidak ditemukan.' });
    if (found.status !== 'pending') {
      return sendJson(res, 400, { error: 'Pesanan sudah masuk proses dapur dan tidak dapat dibatalkan.' });
    }
    found.status = 'cancelled';
    for (const item of found.items || []) {
      const m = localStore.menu.find((menu) => menu.id === item.menu_item_id);
      if (m) m.stock_qty += Number(item.quantity || 1);
    }
    saveLocalStore();
    return sendJson(res, 200, { source: 'fallback', order: found });
  }

  if (pathname.startsWith('/api/orders/') && req.method === 'GET') {
    const code = decodeURIComponent(pathname.split('/').pop());
    const dbResult = await queryDb(
      `SELECT o.*,
              COALESCE(json_agg(json_build_object(
                'menu_item_id', oi.menu_item_id,
                'item_name', oi.item_name,
                'variant_label', oi.variant_label,
                'unit_price_idr', oi.unit_price_idr,
                'quantity', oi.quantity,
                'subtotal_idr', oi.subtotal_idr
              )) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.order_code = $1
       GROUP BY o.id`,
      [code]
    );
    if (dbResult && dbResult.rows[0]) return sendJson(res, 200, { source: 'postgresql', order: dbResult.rows[0] });
    const found = localStore.orders.find((o) => o.order_code === code);
    if (!found) return sendJson(res, 404, { error: 'Kode pesanan tidak ditemukan.' });
    return sendJson(res, 200, { source: 'fallback', order: found });
  }

  if (pathname.startsWith('/api/orders/') && req.method === 'PATCH') {
    if (!requireAdmin(req, res)) return;
    const code = decodeURIComponent(pathname.split('/').pop());
    const body = await readJsonBody(req);
    const nextStatus = String(body.status || '').trim();

    const dbOrder = await queryDb('SELECT * FROM orders WHERE order_code = $1', [code]);
    if (dbOrder && dbOrder.rows[0]) {
      const current = dbOrder.rows[0];
      const allowed = ALLOWED_TRANSITIONS[current.status] || [];
      if (!allowed.includes(nextStatus)) {
        return sendJson(res, 400, { error: `Transisi status dari "${current.status}" ke "${nextStatus}" tidak diizinkan.` });
      }
      const updated = await queryDb('UPDATE orders SET status = $2 WHERE order_code = $1 RETURNING *', [code, nextStatus]);
      if (nextStatus === 'completed' && current.user_id && !current.points_awarded) {
        const earned = Math.floor(Number(current.total_idr) / 1000);
        await queryDb('UPDATE users SET points = points + $2 WHERE id = $1', [current.user_id, earned]);
        await queryDb('UPDATE orders SET points_awarded = TRUE WHERE id = $1', [current.id]);
      }
      if (nextStatus === 'cancelled') {
        const itemsRes = await queryDb('SELECT menu_item_id, quantity FROM order_items WHERE order_id = $1', [current.id]);
        for (const row of itemsRes?.rows || []) {
          await queryDb('UPDATE menu_items SET stock_qty = stock_qty + $2 WHERE id = $1', [row.menu_item_id, row.quantity]);
        }
      }
      return sendJson(res, 200, { source: 'postgresql', order: updated.rows[0] });
    }

    const found = localStore.orders.find((o) => o.order_code === code);
    if (!found) return sendJson(res, 404, { error: 'Pesanan tidak ditemukan.' });
    const allowed = ALLOWED_TRANSITIONS[found.status] || [];
    if (!allowed.includes(nextStatus)) {
      return sendJson(res, 400, { error: `Transisi status dari "${found.status}" ke "${nextStatus}" tidak diizinkan.` });
    }
    found.status = nextStatus;
    if (nextStatus === 'completed' && found.user_id && !found.points_awarded) {
      const u = localStore.users.find((usr) => usr.id === found.user_id);
      if (u) u.points += Math.floor(Number(found.total_idr) / 1000);
      found.points_awarded = true;
    }
    if (nextStatus === 'cancelled') {
      for (const item of found.items || []) {
        const m = localStore.menu.find((menu) => menu.id === item.menu_item_id);
        if (m) m.stock_qty += Number(item.quantity || 1);
      }
    }
    saveLocalStore();
    return sendJson(res, 200, { source: 'fallback', order: found });
  }

  if (pathname === '/api/admin/overview' && req.method === 'GET') {
    if (!requireAdmin(req, res)) return;
    const dbOrders = await queryDb(
      `SELECT o.*,
              COALESCE(json_agg(json_build_object(
                'menu_item_id', oi.menu_item_id,
                'item_name', oi.item_name,
                'quantity', oi.quantity,
                'unit_price_idr', oi.unit_price_idr,
                'subtotal_idr', oi.subtotal_idr
              )) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       GROUP BY o.id`
    );
    const dbMenu = await queryDb(
      `SELECT m.*, c.slug AS category_slug, c.name AS category_name
       FROM menu_items m
       LEFT JOIN categories c ON c.id = m.category_id
       ORDER BY m.stock_qty ASC`
    );
    const dbUsers = await queryDb('SELECT id, first_name, last_name, email, phone, role, points, created_at FROM users ORDER BY id ASC');
    const dbSubs = await queryDb('SELECT COUNT(*)::int AS cnt FROM newsletter_subscribers');

    const ordersList = dbOrders ? dbOrders.rows : localStore.orders;
    const menuRows = dbMenu ? dbMenu.rows : localStore.menu;
    const usersList = dbUsers
      ? dbUsers.rows
      : localStore.users.map(({ password_hash: _, ...safe }) => safe);
    const subscriberCount = dbSubs ? Number(dbSubs.rows[0]?.cnt || 0) : localStore.subscribers.length;

    const overview = buildAdminOverview(ordersList, menuRows, usersList, subscriberCount);
    return sendJson(res, 200, {
      source: dbOrders ? 'postgresql' : 'fallback',
      ...overview,
      promos: localStore.promos,
      settings: localStore.settings
    });
  }

  // ADMIN PROMOS CRUD
  if (pathname === '/api/promos' && req.method === 'GET') {
    return sendJson(res, 200, { source: 'fallback', promos: localStore.promos });
  }

  if (pathname === '/api/promos' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;
    const body = await readJsonBody(req);
    const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const label = String(body.label || '').trim();
    const rate = Math.max(0, Math.min(0.9, Number(body.rate || 0)));
    const minSubtotal = Math.max(0, Math.round(Number(body.minSubtotal || 0)));
    const freeDelivery = Boolean(body.freeDelivery);

    if (!code || !label) {
      return sendJson(res, 400, { error: 'Kode promo dan deskripsi singkat wajib diisi.' });
    }
    if (localStore.promos.some((p) => p.code === code)) {
      return sendJson(res, 409, { error: `Kode promo "${code}" sudah ada.` });
    }
    const created = { code, label, rate, minSubtotal, freeDelivery, isActive: true };
    localStore.promos.unshift(created);
    saveLocalStore();
    return sendJson(res, 201, { source: 'fallback', promo: created });
  }

  if (pathname.startsWith('/api/promos/') && req.method === 'PATCH') {
    if (!requireAdmin(req, res)) return;
    const code = decodeURIComponent(pathname.split('/').pop()).toUpperCase();
    const body = await readJsonBody(req);
    const found = localStore.promos.find((p) => p.code === code);
    if (!found) return sendJson(res, 404, { error: 'Kode promo tidak ditemukan.' });
    if (typeof body.isActive === 'boolean') found.isActive = body.isActive;
    if (body.label !== undefined) found.label = String(body.label).trim() || found.label;
    if (Number.isFinite(Number(body.minSubtotal))) found.minSubtotal = Math.max(0, Math.round(Number(body.minSubtotal)));
    saveLocalStore();
    return sendJson(res, 200, { source: 'fallback', promo: found });
  }

  if (pathname.startsWith('/api/promos/') && req.method === 'DELETE') {
    if (!requireAdmin(req, res)) return;
    const code = decodeURIComponent(pathname.split('/').pop()).toUpperCase();
    localStore.promos = localStore.promos.filter((p) => p.code !== code);
    saveLocalStore();
    return sendJson(res, 200, { source: 'fallback', deletedCode: code });
  }

  // STORE SETTINGS
  if (pathname === '/api/settings' && req.method === 'GET') {
    return sendJson(res, 200, { source: 'fallback', settings: localStore.settings });
  }

  if (pathname === '/api/settings' && req.method === 'PATCH') {
    if (!requireAdmin(req, res)) return;
    const body = await readJsonBody(req);
    if (body.outletName !== undefined) localStore.settings.outletName = String(body.outletName).trim() || localStore.settings.outletName;
    if (body.openHours !== undefined) localStore.settings.openHours = String(body.openHours).trim() || localStore.settings.openHours;
    if (body.whatsapp !== undefined) localStore.settings.whatsapp = String(body.whatsapp).trim() || localStore.settings.whatsapp;
    if (Number.isFinite(Number(body.deliveryFeeIdr))) localStore.settings.deliveryFeeIdr = Math.max(0, Math.round(Number(body.deliveryFeeIdr)));
    if (Number.isFinite(Number(body.freeDeliveryMinIdr))) localStore.settings.freeDeliveryMinIdr = Math.max(0, Math.round(Number(body.freeDeliveryMinIdr)));
    if (typeof body.isOpen === 'boolean') localStore.settings.isOpen = body.isOpen;
    saveLocalStore();
    return sendJson(res, 200, { source: 'fallback', settings: localStore.settings });
  }

  // ADMIN USER & STAFF MANAGEMENT
  if (pathname === '/api/admin/users' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;
    const body = await readJsonBody(req);
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const role = ['admin', 'staff', 'customer'].includes(body.role) ? body.role : 'staff';
    const password = String(body.password || '');

    if (!firstName || !email || password.length < 6) {
      return sendJson(res, 400, { error: 'Nama, email valid, dan password minimal 6 karakter wajib diisi.' });
    }
    const pwHash = hashPassword(password);
    const dbResult = await queryDb(
      `INSERT INTO users (first_name, last_name, email, phone, password_hash, role, points)
       VALUES ($1, $2, $3, $4, $5, $6, 0)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, first_name, last_name, email, phone, role, points`,
      [firstName, lastName, email, phone, pwHash, role]
    );
    if (dbResult) {
      if (!dbResult.rows[0]) return sendJson(res, 409, { error: 'Email sudah terdaftar.' });
      return sendJson(res, 201, { source: 'postgresql', user: dbResult.rows[0] });
    }
    if (localStore.users.some((u) => u.email === email)) {
      return sendJson(res, 409, { error: 'Email sudah terdaftar.' });
    }
    const newUser = {
      id: Math.max(0, ...localStore.users.map((u) => u.id)) + 1,
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      role,
      points: 0,
      password_hash: pwHash
    };
    localStore.users.push(newUser);
    saveLocalStore();
    const { password_hash: _, ...safeUser } = newUser;
    return sendJson(res, 201, { source: 'fallback', user: safeUser });
  }

  if (pathname.startsWith('/api/admin/users/') && req.method === 'PATCH') {
    if (!requireAdmin(req, res)) return;
    const id = Number(pathname.split('/').pop());
    const body = await readJsonBody(req);
    const role = ['admin', 'staff', 'customer'].includes(body.role) ? body.role : null;
    const points = Number.isFinite(Number(body.points)) ? Math.max(0, Math.round(Number(body.points))) : null;

    const dbResult = await queryDb(
      `UPDATE users
       SET role = COALESCE($2, role),
           points = COALESCE($3, points)
       WHERE id = $1
       RETURNING id, first_name, last_name, email, phone, role, points`,
      [id, role, points]
    );
    if (dbResult && dbResult.rows[0]) {
      return sendJson(res, 200, { source: 'postgresql', user: dbResult.rows[0] });
    }
    const found = localStore.users.find((u) => u.id === id);
    if (!found) return sendJson(res, 404, { error: 'Akun tidak ditemukan.' });
    if (role !== null) found.role = role;
    if (points !== null) found.points = points;
    saveLocalStore();
    const { password_hash: _, ...safeUser } = found;
    return sendJson(res, 200, { source: 'fallback', user: safeUser });
  }

  if (pathname === '/api/auth/register' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!firstName || !email || password.length < 6) {
      return sendJson(res, 400, { error: 'Nama depan, email valid, dan password minimal 6 karakter wajib diisi.' });
    }

    const pwHash = hashPassword(password);
    const dbResult = await queryDb(
      `INSERT INTO users (first_name, last_name, email, password_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, first_name, last_name, email, role, points`,
      [firstName, lastName, email, pwHash]
    );
    if (dbResult) {
      if (!dbResult.rows[0]) return sendJson(res, 409, { error: 'Email sudah terdaftar.' });
      const user = dbResult.rows[0];
      return sendJson(res, 201, { source: 'postgresql', user, token: signToken(user) });
    }

    if (localStore.users.some((u) => u.email === email)) {
      return sendJson(res, 409, { error: 'Email sudah terdaftar.' });
    }
    const newUser = {
      id: localStore.users.length + 1,
      first_name: firstName,
      last_name: lastName,
      email,
      phone: '',
      role: 'customer',
      points: 0,
      password_hash: pwHash
    };
    localStore.users.push(newUser);
    saveLocalStore();
    const { password_hash: _, ...safeUser } = newUser;
    return sendJson(res, 201, { source: 'fallback', user: safeUser, token: signToken(safeUser) });
  }

  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const pwHash = hashPassword(password);

    const dbResult = await queryDb(
      `SELECT id, first_name, last_name, email, phone, role, points, password_hash
       FROM users WHERE email = $1`,
      [email]
    );
    if (dbResult) {
      const user = dbResult.rows[0];
      if (!user || user.password_hash !== pwHash) {
        return sendJson(res, 401, { error: 'Email atau kata sandi salah.' });
      }
      const { password_hash: _, ...safeUser } = user;
      return sendJson(res, 200, { source: 'postgresql', user: safeUser, token: signToken(safeUser) });
    }

    const found = localStore.users.find((u) => u.email === email && u.password_hash === pwHash);
    if (!found) return sendJson(res, 401, { error: 'Email atau kata sandi salah.' });
    const { password_hash: _, ...safeUser } = found;
    return sendJson(res, 200, { source: 'fallback', user: safeUser, token: signToken(safeUser) });
  }

  if (pathname === '/api/auth/profile' && req.method === 'PATCH') {
    const claims = verifyToken(req);
    if (!claims?.id) {
      return sendJson(res, 401, { error: 'Silakan masuk terlebih dahulu.' });
    }
    const body = await readJsonBody(req);
    const firstName = String(body.firstName || '').trim();
    const lastName = String(body.lastName || '').trim();
    const phone = String(body.phone || '').trim();

    if (!firstName) {
      return sendJson(res, 400, { error: 'Nama depan wajib diisi.' });
    }

    const dbResult = await queryDb(
      `UPDATE users
       SET first_name = $2, last_name = $3, phone = $4
       WHERE id = $1
       RETURNING id, first_name, last_name, email, phone, role, points`,
      [claims.id, firstName, lastName, phone]
    );
    if (dbResult && dbResult.rows[0]) {
      return sendJson(res, 200, { source: 'postgresql', user: dbResult.rows[0] });
    }

    const found = localStore.users.find((u) => u.id === claims.id);
    if (!found) return sendJson(res, 404, { error: 'Akun tidak ditemukan.' });
    found.first_name = firstName;
    found.last_name = lastName;
    found.phone = phone;
    saveLocalStore();
    const { password_hash: _, ...safeUser } = found;
    return sendJson(res, 200, { source: 'fallback', user: safeUser });
  }

  if (pathname === '/api/newsletter' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return sendJson(res, 400, { error: 'Masukkan alamat email yang valid.' });
    }
    const dbResult = await queryDb(
      `INSERT INTO newsletter_subscribers (email)
       VALUES ($1)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
       RETURNING email`,
      [email]
    );
    if (dbResult) return sendJson(res, 201, { source: 'postgresql', email: dbResult.rows[0].email });
    if (!localStore.subscribers.includes(email)) {
      localStore.subscribers.push(email);
      saveLocalStore();
    }
    return sendJson(res, 201, { source: 'fallback', email });
  }

  return sendJson(res, 404, { error: 'API route not found' });
}

function serveStatic(req, res, url) {
  let reqPath = decodeURIComponent(url.pathname);
  if (reqPath === '/') reqPath = '/index.html';

  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(ROOT_DIR, safePath);

  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  const rel = path.relative(ROOT_DIR, fullPath);
  if (rel.startsWith('server') || rel.startsWith('db') || rel.startsWith('.') || rel === 'package.json') {
    res.writeHead(404);
    return res.end('Not found');
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(fullPath).pipe(res);
  });
}

export { handleApi, sendJson };

if (!process.env.VERCEL) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(req, res, url);
      }
      return serveStatic(req, res, url);
    } catch (error) {
      console.error('Request error:', error);
      if (!res.headersSent) {
        sendJson(res, 500, { error: error.message || 'Internal server error' });
      }
    }
  });

  server.listen(PORT, () => {
    console.log(`Juragan Roti Canai server listening at http://localhost:${PORT}`);
  });
}
