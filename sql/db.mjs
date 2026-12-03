// db.mjs: builds the messaging case study's SQLite database from its JSON data.
//
// Uses SQLite through Node's built-in node:sqlite module (Node 22.13 or later),
// so there is nothing to install. The database is rebuilt from the repository's
// own files every time, so the queries always see the data the dashboard shows:
//   modules/messaging/data/traffic.json      → traffic
//   modules/messaging/data/assumptions.json  → customers, discount_tiers, fx_rates
// The table layout and the formulas are in schema.sql.

import { readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const SQL_DIR = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(SQL_DIR, "..", "modules", "messaging", "data");

/** The folder that holds the numbered query files. */
export const QUERY_DIR = join(SQL_DIR, "queries");

const readJson = (name) => JSON.parse(readFileSync(join(DATA_DIR, name), "utf8"));

/**
 * Inserts rows with one prepared statement inside a transaction.
 * @param {DatabaseSync} db
 * @param {string} table
 * @param {string[]} columns
 * @param {object[]} rows objects with those columns as keys
 */
function insertAll(db, table, columns, rows) {
  const statement = db.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`);
  db.exec("BEGIN");
  for (const row of rows) statement.run(...columns.map((c) => row[c] ?? null));
  db.exec("COMMIT");
}

/**
 * Creates the database and loads the case study's data into it.
 * @param {{file?: string}} [options] file: a path to save the database to
 *   (replaced if it exists); in memory when omitted
 * @returns {DatabaseSync}
 */
export function openMessagingDb({ file } = {}) {
  if (file) rmSync(file, { force: true });
  const db = new DatabaseSync(file ?? ":memory:");
  db.exec(readFileSync(join(SQL_DIR, "schema.sql"), "utf8"));

  const assumptions = readJson("assumptions.json");
  const value = (id) => {
    const found = assumptions.assumptions.find((a) => a.id === id);
    if (!found) throw new Error(`Assumption ${id} not found`);
    return found.value;
  };

  insertAll(db, "traffic",
    ["month", "customer_id", "country", "channel", "category", "volume", "price_eur", "passthrough_eur", "cost_local", "cost_currency", "platform_cost_eur"],
    readJson("traffic.json").map((r) => ({ ...r, passthrough_eur: r.passthrough_eur ?? 0 })));
  insertAll(db, "customers", ["customer_id", "name", "industry", "size_tier", "home_country", "discount_tier"],
    assumptions.customers.map((c) => ({ ...c, customer_id: c.id })));
  const tiers = [...new Set(assumptions.customers.map((c) => c.discount_tier))];
  insertAll(db, "discount_tiers", ["discount_tier", "discount"], tiers.map((tier) => ({ discount_tier: tier, discount: value(tier) })));
  insertAll(db, "fx_rates", ["currency", "per_eur"], [{ currency: "EUR", per_eur: 1 }, { currency: "USD", per_eur: value("fx_eur_usd") }]);
  return db;
}

/** The query files, in their numbered order (01_… to 06_…). */
export function listQueries() {
  return readdirSync(QUERY_DIR).filter((f) => f.endsWith(".sql")).sort();
}

/**
 * Runs one query file and returns its rows as plain objects.
 * @param {DatabaseSync} db
 * @param {string} name file name in sql/queries, e.g. "01_headline_totals.sql"
 * @returns {object[]}
 */
export function runQuery(db, name) {
  return db.prepare(readFileSync(join(QUERY_DIR, name), "utf8")).all().map((row) => ({ ...row }));
}
