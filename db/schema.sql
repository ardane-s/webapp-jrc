-- Juragan Roti Canai Complete PostgreSQL Schema

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL DEFAULT '',
  email VARCHAR(160) UNIQUE NOT NULL,
  phone VARCHAR(40) NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'customer',
  points INTEGER NOT NULL DEFAULT 240,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(60) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS menu_items (
  id SERIAL PRIMARY KEY,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  name VARCHAR(140) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  story TEXT NOT NULL DEFAULT '',
  price_idr INTEGER NOT NULL CHECK (price_idr >= 0),
  original_price_idr INTEGER NOT NULL DEFAULT 0,
  is_flash_sale BOOLEAN NOT NULL DEFAULT FALSE,
  flash_price_idr INTEGER NOT NULL DEFAULT 0,
  stock_qty INTEGER NOT NULL DEFAULT 25 CHECK (stock_qty >= 0),
  image_url VARCHAR(255) NOT NULL DEFAULT '',
  badge VARCHAR(40) NOT NULL DEFAULT '',
  prep_minutes INTEGER NOT NULL DEFAULT 12,
  calories_kcal INTEGER NOT NULL DEFAULT 360,
  protein_g INTEGER NOT NULL DEFAULT 12,
  carbs_g INTEGER NOT NULL DEFAULT 42,
  fat_g INTEGER NOT NULL DEFAULT 14,
  ingredients TEXT NOT NULL DEFAULT '',
  allergens TEXT NOT NULL DEFAULT '',
  is_spicy BOOLEAN NOT NULL DEFAULT FALSE,
  rating NUMERIC(2,1) NOT NULL DEFAULT 4.8,
  review_count INTEGER NOT NULL DEFAULT 24,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cart_items (
  id SERIAL PRIMARY KEY,
  session_id VARCHAR(120) NOT NULL,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  portion_label VARCHAR(40) NOT NULL DEFAULT 'Regular',
  spice_label VARCHAR(40) NOT NULL DEFAULT 'Sedang',
  unit_price_idr INTEGER NOT NULL DEFAULT 0,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  notes VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, menu_item_id, portion_label, spice_label)
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_code VARCHAR(40) UNIQUE NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  order_type VARCHAR(30) NOT NULL DEFAULT 'delivery',
  address TEXT NOT NULL DEFAULT '',
  payment_method VARCHAR(40) NOT NULL DEFAULT 'qris',
  promo_code VARCHAR(40) NOT NULL DEFAULT '',
  subtotal_idr INTEGER NOT NULL DEFAULT 0,
  discount_idr INTEGER NOT NULL DEFAULT 0,
  delivery_fee_idr INTEGER NOT NULL DEFAULT 0,
  tax_idr INTEGER NOT NULL DEFAULT 0,
  total_idr INTEGER NOT NULL CHECK (total_idr >= 0),
  notes TEXT NOT NULL DEFAULT '',
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  points_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id INTEGER REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name VARCHAR(140) NOT NULL,
  variant_label VARCHAR(80) NOT NULL DEFAULT 'Regular · Sedang',
  unit_price_idr INTEGER NOT NULL CHECK (unit_price_idr >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  subtotal_idr INTEGER NOT NULL CHECK (subtotal_idr >= 0)
);

CREATE TABLE IF NOT EXISTS reservations (
  id SERIAL PRIMARY KEY,
  reservation_code VARCHAR(40) UNIQUE NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(40) NOT NULL,
  party_size INTEGER NOT NULL CHECK (party_size > 0),
  reserved_at TIMESTAMPTZ NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status VARCHAR(30) NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id SERIAL PRIMARY KEY,
  email VARCHAR(160) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_session ON cart_items(session_id);
CREATE INDEX IF NOT EXISTS idx_orders_code ON orders(order_code);
