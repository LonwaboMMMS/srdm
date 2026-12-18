-- Shop RDM core catalogue tables. Safe to apply to an existing database.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS shop_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','draft')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shop_categories_status_order ON shop_categories(status, sort_order);

CREATE TABLE IF NOT EXISTS shop_products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  short_description TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
  billing_type TEXT NOT NULL DEFAULT 'once_off' CHECK (billing_type IN ('once_off','subscription','custom')),
  billing_interval TEXT,
  billing_interval_count INTEGER NOT NULL DEFAULT 1,
  trial_days INTEGER NOT NULL DEFAULT 0,
  custom_billing_json TEXT,
  delivery_type TEXT NOT NULL DEFAULT 'digital_download',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','unavailable')),
  is_featured INTEGER NOT NULL DEFAULT 0,
  show_homepage INTEGER NOT NULL DEFAULT 0,
  category_id TEXT REFERENCES shop_categories(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shop_products_status ON shop_products(status);
CREATE INDEX IF NOT EXISTS idx_shop_products_category ON shop_products(category_id);
CREATE INDEX IF NOT EXISTS idx_shop_products_home ON shop_products(show_homepage, is_featured);
