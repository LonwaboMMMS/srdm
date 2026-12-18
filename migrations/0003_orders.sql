PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS shop_orders (
 id TEXT PRIMARY KEY,
 order_number TEXT NOT NULL UNIQUE,
 customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
 customer_name TEXT NOT NULL,
 customer_email TEXT NOT NULL,
 customer_phone TEXT NOT NULL DEFAULT '',
 subtotal REAL NOT NULL CHECK(subtotal >= 0),
 total REAL NOT NULL CHECK(total >= 0),
 currency TEXT NOT NULL DEFAULT 'ZAR',
 order_status TEXT NOT NULL DEFAULT 'pending' CHECK(order_status IN ('pending','processing','completed','cancelled','refunded','on-hold')),
 payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending','paid','failed','refunded','partially_refunded')),
 payment_method TEXT,
 payment_reference TEXT,
 customer_notes TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shop_orders_customer ON shop_orders(customer_id,created_at);
CREATE INDEX IF NOT EXISTS idx_shop_orders_status ON shop_orders(order_status,payment_status,created_at);
CREATE TABLE IF NOT EXISTS shop_order_items (
 id TEXT PRIMARY KEY,
 order_id TEXT NOT NULL REFERENCES shop_orders(id) ON DELETE CASCADE,
 product_id TEXT REFERENCES shop_products(id) ON DELETE SET NULL,
 product_name TEXT NOT NULL,
 product_slug TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity > 0),
 unit_price REAL NOT NULL CHECK(unit_price >= 0),
 line_total REAL NOT NULL CHECK(line_total >= 0),
 billing_type TEXT NOT NULL,
 billing_interval TEXT,
 delivery_type TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shop_order_items_order ON shop_order_items(order_id);
