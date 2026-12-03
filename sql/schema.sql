-- schema.sql: the messaging case study as four tables and one view (SQLite).
--
-- sql/db.mjs creates these tables and fills them from the case study's own
-- data files, modules/messaging/data/traffic.json and assumptions.json.
-- All figures are fictional or estimated; see docs/assumptions.md.

-- One row per month × customer × country × channel × message category:
-- 4,080 rows for the 12-month model year. Exactly the rows of traffic.json.
CREATE TABLE traffic (
  month             INTEGER NOT NULL,  -- 1 = January … 12 = December of the model year
  customer_id       TEXT    NOT NULL,  -- C01 … C36, see customers
  country           TEXT    NOT NULL,  -- HR, DE, FR, GB, US
  channel           TEXT    NOT NULL,  -- SMS, WhatsApp, Viber, Voice
  category          TEXT    NOT NULL,  -- authentication, utility, marketing
  volume            INTEGER NOT NULL,  -- messages (Voice: calls)
  price_eur         REAL    NOT NULL,  -- list price per message, before the customer discount
  passthrough_eur   REAL    NOT NULL,  -- third-party fee inside the price, charged on at cost (no discount)
  cost_local        REAL    NOT NULL,  -- delivery cost per message in cost_currency
  cost_currency     TEXT    NOT NULL,  -- EUR or USD, see fx_rates
  platform_cost_eur REAL    NOT NULL,  -- our own infrastructure cost per message
  PRIMARY KEY (month, customer_id, country, channel, category)
);

-- The 36 illustrative customer archetypes (fictional) and their discount tier.
CREATE TABLE customers (
  customer_id   TEXT PRIMARY KEY,
  name          TEXT NOT NULL,  -- e.g. "US ride-hailing app"
  industry      TEXT NOT NULL,
  size_tier     TEXT NOT NULL,  -- Enterprise, Mid-market, SMB
  home_country  TEXT NOT NULL,
  discount_tier TEXT NOT NULL   -- see discount_tiers
);

-- Volume discount per tier, as a share of our own fee: 0.30 = 30 %.
CREATE TABLE discount_tiers (
  discount_tier TEXT PRIMARY KEY,
  discount      REAL NOT NULL
);

-- How many units of each cost currency one euro buys: EUR 1, USD 1.13 (2025 average).
CREATE TABLE fx_rates (
  currency TEXT PRIMARY KEY,
  per_eur  REAL NOT NULL
);

-- traffic_eur: every traffic row with its money figures in euros. The formulas
-- live here once, and every query reads this view, so they are never written
-- twice. They are the dashboard's own (modules/messaging/js/calc.js):
--
--   revenue       = volume × (pass-through + (list price − pass-through) × (1 − discount))
--   delivery cost = volume × cost in local currency ÷ units of that currency per euro
--   platform cost = volume × platform cost per message
--   gross profit  = revenue − delivery cost − platform cost
--
-- The discount applies only to our own fee, never to the pass-through fee
-- (Meta's WhatsApp fee, US carrier fees). LEFT JOIN and COALESCE give a
-- customer without a tier no discount, as calc.js does.
CREATE VIEW traffic_eur AS
SELECT
  *,
  revenue - delivery_cost - platform_cost AS gross_profit
FROM (
  SELECT
    t.month,
    t.customer_id,
    t.country,
    t.channel,
    t.category,
    t.volume,
    t.volume * (t.passthrough_eur + (t.price_eur - t.passthrough_eur) * (1 - COALESCE(d.discount, 0))) AS revenue,
    t.volume * t.cost_local / fx.per_eur AS delivery_cost,
    t.volume * t.platform_cost_eur AS platform_cost
  FROM traffic AS t
  LEFT JOIN customers AS c ON c.customer_id = t.customer_id
  LEFT JOIN discount_tiers AS d ON d.discount_tier = c.discount_tier
  JOIN fx_rates AS fx ON fx.currency = t.cost_currency
);
