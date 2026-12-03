# SQL on the messaging case study

Six SQL queries that answer the case study's main questions from its raw data:
where the margin is earned, which routes lose money, who the most profitable
customers are, how the business moves from month to month and how concentrated
profit is. They give the same figures as the [messaging dashboard](../modules/messaging/),
to the cent, and a test checks that they always do.

All customers are illustrative archetypes and the volumes are estimates: the
data is fictional. Every assumption and its source is in [docs/assumptions.md](../docs/assumptions.md).

## Run them

You need Node.js 22.13 or later; nothing else to install. SQLite is built into Node
(`node:sqlite`).

```
node sql/run.mjs                        # all six queries, printed as tables
node sql/run.mjs 03                     # one query (or several: 03 05)
node sql/run.mjs --save sql/messaging.db
```

The last command also saves the database as a file, which you can open in
[DB Browser for SQLite](https://sqlitebrowser.org/), DBeaver, or the `sqlite3`
shell, and run the queries there by pasting them in. The `.db` file is not kept
in the repository: it is rebuilt from the JSON data every time.

## The data

[`db.mjs`](db.mjs) loads the case study's own data files into four tables
([`schema.sql`](schema.sql)):

| Table | Rows | From | What it holds |
|---|---|---|---|
| `traffic` | 4,080 | `data/traffic.json` | messages per month × customer × country × channel × category, with price, pass-through fee and costs per message |
| `customers` | 36 | `data/assumptions.json` | name, industry, size and discount tier of each customer archetype |
| `discount_tiers` | 4 | `data/assumptions.json` | volume discount per tier: 0 %, 10 %, 20 %, 30 % |
| `fx_rates` | 2 | `data/assumptions.json` | units of each cost currency per euro: EUR 1, USD 1.13 |

The view **`traffic_eur`** turns every traffic row into euros with the dashboard's
formulas (from `modules/messaging/js/calc.js`), written once:

```
revenue       = volume × (pass-through + (list price − pass-through) × (1 − customer discount))
delivery cost = volume × cost in local currency ÷ units of that currency per euro
platform cost = volume × platform cost per message
gross profit  = revenue − delivery cost − platform cost
```

The discount applies only to our own fee, never to the third-party fee inside the
price (Meta's WhatsApp fee, US carrier fees). Every query reads this view, so no
query repeats a formula.

## The queries

| File | Question | SQL it shows |
|---|---|---|
| [`01_headline_totals.sql`](queries/01_headline_totals.sql) | Revenue, costs, gross profit and margin for the year | `SUM`, `NULLIF` against division by zero |
| [`02_margin_by_country_channel.sql`](queries/02_margin_by_country_channel.sql) | Gross margin of each route (country × channel) | `GROUP BY` on two columns, a weighted margin |
| [`03_loss_making_routes.sql`](queries/03_loss_making_routes.sql) | Which routes lose money, and how far from breaking even | `HAVING` (filter after grouping), a CTE |
| [`04_top_customers.sql`](queries/04_top_customers.sql) | Top 10 customers by gross profit and their share | `JOIN`, `RANK() OVER`, `SUM() OVER ()` |
| [`05_month_over_month.sql`](queries/05_month_over_month.sql) | Change in revenue, gross profit and margin from month to month | `LAG() OVER`, chained CTEs |
| [`06_profit_concentration.sql`](queries/06_profit_concentration.sql) | How much profit the top customers earn (the whale curve) | running total with `SUM() OVER (ORDER BY … ROWS …)` |

Each file starts with a plain-English comment: the question, how the query
answers it, and the SQL it uses.

What they show with the base assumptions: revenue €112.2M and gross profit €23.1M
(20.5 % margin); one loss-making route, **US Voice** (−€21k, it would need 7.4 %
cheaper delivery to break even); the most profitable customer is the German
parcel carrier (€2.2M, 9.5 % of gross profit); the top 7 of 36 customers earn
43.2 % of gross profit.

## How the results are checked

[`tests/sql.test.mjs`](../tests/sql.test.mjs) runs every query and compares it
with the dashboard's own JavaScript on the same data: the totals, every route,
the loss-making routes, the customer ranking, the monthly changes and the
cumulative curve. It runs with the other tests (`node --test`) on every push.
