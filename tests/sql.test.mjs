// Tests for sql/: every query must give the same figures as the dashboard's
// own calculations (modules/messaging/js/calc.js) on the same data, so the
// SQL and the dashboard never tell two stories. The queries round euros to
// cents and percentages to one decimal; the expected values are rounded the
// same way.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openMessagingDb, runQuery, listQueries } from "../sql/db.mjs";
import {
  buildCalcContext, summarize, groupAndSummarize, routeProfitability, customerProfitability, monthlyTotals, whaleCurve,
} from "../modules/messaging/js/calc.js";

const data = (name) => JSON.parse(readFileSync(new URL(`../modules/messaging/data/${name}`, import.meta.url), "utf8"));
const rows = data("traffic.json");
const ctx = buildCalcContext(data("assumptions.json"));
const db = openMessagingDb();

/** Euros as the queries show them: rounded to cents (equal within half a cent). */
const sameEur = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 0.006, `${what}: SQL ${actual}, calc.js ${expected}`);
/** A share as the queries show it: per cent with one decimal. */
const pct = (share) => Math.round(share * 1000) / 10;

test("the database holds exactly the dashboard's data: every traffic row, a discount for every customer", () => {
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM traffic").get().n, rows.length);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM traffic_eur").get().n, rows.length, "no row lost in the view's joins");
  const noDiscount = db.prepare(`SELECT COUNT(*) AS n FROM customers c
    LEFT JOIN discount_tiers d ON d.discount_tier = c.discount_tier WHERE d.discount IS NULL`).get().n;
  assert.equal(noDiscount, 0);
  assert.deepEqual(listQueries().map((q) => q.slice(0, 2)), ["01", "02", "03", "04", "05", "06"]);
});

test("01 headline totals equal the dashboard's KPIs", () => {
  const [sql] = runQuery(db, "01_headline_totals.sql");
  const t = summarize(rows, ctx);
  assert.equal(sql.messages, t.volume);
  sameEur(sql.revenue_eur, t.revenue, "revenue");
  sameEur(sql.delivery_cost_eur, t.deliveryCost, "delivery cost");
  sameEur(sql.platform_cost_eur, t.platformCost, "platform cost");
  sameEur(sql.gross_profit_eur, t.grossProfit, "gross profit");
  assert.equal(sql.gross_margin_pct, pct(t.grossMarginPct));
});

test("02 margin by country and channel equals the dashboard's route totals", () => {
  const sql = runQuery(db, "02_margin_by_country_channel.sql");
  const routes = routeProfitability(rows, ctx);
  assert.equal(sql.length, routes.length);
  for (const r of routes) {
    const s = sql.find((x) => x.country === r.country && x.channel === r.channel);
    assert.ok(s, `${r.country} ${r.channel} missing`);
    assert.equal(s.messages, r.volume);
    sameEur(s.revenue_eur, r.revenue, `${r.country} ${r.channel} revenue`);
    sameEur(s.gross_profit_eur, r.grossProfit, `${r.country} ${r.channel} gross profit`);
    assert.equal(s.gross_margin_pct, pct(r.grossMarginPct));
  }
});

test("03 loss-making routes are the routes the dashboard marks as losing money", () => {
  const sql = runQuery(db, "03_loss_making_routes.sql");
  const losing = routeProfitability(rows, ctx).filter((r) => r.lossMaking);
  assert.deepEqual(sql.map((s) => `${s.country} ${s.channel}`), losing.map((r) => `${r.country} ${r.channel}`));
  assert.ok(losing.length > 0, "the base data has a loss-making route (US Voice), so the query is not empty");
  for (const [i, r] of losing.entries()) {
    sameEur(sql[i].gross_profit_eur, r.grossProfit, "gross profit");
    assert.equal(sql[i].cost_headroom_pct, pct(r.costHeadroom));
  }
});

test("04 top customers: same ranking, gross profit and share as the dashboard", () => {
  const sql = runQuery(db, "04_top_customers.sql");
  const customers = customerProfitability(rows, ctx);
  const total = summarize(rows, ctx).grossProfit;
  assert.equal(sql.length, 10);
  for (const [i, c] of customers.slice(0, 10).entries()) {
    assert.equal(sql[i].customer_id, c.customer_id, `rank ${i + 1}`);
    assert.equal(sql[i].rank, c.rank);
    sameEur(sql[i].gross_profit_eur, c.grossProfit, `${c.customer_id} gross profit`);
    assert.equal(sql[i].discount_pct, c.discount * 100);
    assert.equal(sql[i].share_of_gross_profit_pct, pct(c.grossProfit / total));
  }
});

test("05 month over month: the dashboard's monthly totals and their changes", () => {
  const sql = runQuery(db, "05_month_over_month.sql");
  const months = monthlyTotals(rows, ctx);
  assert.equal(sql.length, 12);
  assert.equal(sql[0].revenue_change_pct, null, "January has no previous month");
  for (const [i, m] of months.entries()) {
    sameEur(sql[i].revenue_eur, m.revenue, `month ${m.month} revenue`);
    sameEur(sql[i].gross_profit_eur, m.grossProfit, `month ${m.month} gross profit`);
    if (i === 0) continue;
    const prev = months[i - 1];
    assert.equal(sql[i].revenue_change_pct, pct((m.revenue - prev.revenue) / prev.revenue), `month ${m.month} revenue change`);
    sameEur(sql[i].gross_profit_change_eur, m.grossProfit - prev.grossProfit, `month ${m.month} gross profit change`);
  }
});

test("06 profit concentration follows the dashboard's whale curve, top 20 % included", () => {
  const sql = runQuery(db, "06_profit_concentration.sql");
  const curve = whaleCurve(customerProfitability(rows, ctx));
  assert.equal(sql.length, curve.points.length);
  for (const [i, p] of curve.points.entries()) {
    assert.equal(sql[i].customer_id, p.customer_id);
    assert.equal(sql[i].cumulative_share_pct, pct(p.profitSharePct));
  }
  assert.equal(sql[curve.top20.count - 1].cumulative_share_pct, pct(curve.top20.share), "the top 20 % share the dashboard reports");
});

test("the queries read the formulas from one place: no query recomputes revenue or costs", () => {
  for (const name of listQueries()) {
    const text = readFileSync(new URL(`../sql/queries/${name}`, import.meta.url), "utf8").replace(/--.*$/gm, "");
    assert.match(text, /FROM traffic_eur/, `${name} reads the traffic_eur view`);
    assert.doesNotMatch(text, /\b(FROM|JOIN)\s+traffic\b(?!_eur)/i, `${name} does not read the raw traffic table`);
    assert.doesNotMatch(text, /\b(price_eur|passthrough_eur|cost_local)\b/, `${name} does not repeat a formula`);
  }
  assert.equal(groupAndSummarize(rows, ctx, (r) => r.country).size, 5, "five markets, as the queries assume");
});
