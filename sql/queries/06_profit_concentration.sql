-- 06 How concentrated gross profit is across customers
--
-- Question: do a few customers earn most of the profit? This is the data of
-- the dashboard's cumulative profitability curve ("whale curve"): customers
-- ranked from most to least profitable, with the running share of total gross
-- profit. The row for the 7th customer (the top 20 % of 36) shows the share
-- the dashboard reports as "the top 7 customers earn …".
--
-- How: total each customer, rank them, and keep a running total of gross
-- profit down the ranking. Dividing the running total by the grand total gives
-- the cumulative share. If some customers lost money, the running share would
-- rise above 100 % and fall back at the end; with the base assumptions every
-- customer is profitable, so it climbs to exactly 100 %.
--
-- SQL shown: a running total with SUM(…) OVER (ORDER BY … ROWS BETWEEN
-- UNBOUNDED PRECEDING AND CURRENT ROW); ROW_NUMBER() for the rank; COUNT(*)
-- OVER () for the number of customers next to every row.

WITH by_customer AS (
  SELECT customer_id, SUM(gross_profit) AS gross_profit
  FROM traffic_eur
  GROUP BY customer_id
),
ranked AS (
  SELECT
    ROW_NUMBER() OVER (ORDER BY gross_profit DESC, customer_id) AS rank,
    COUNT(*) OVER ()                                            AS customers,
    customer_id,
    gross_profit,
    SUM(gross_profit) OVER (
      ORDER BY gross_profit DESC, customer_id
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    )                                                           AS cumulative_gross_profit,
    SUM(gross_profit) OVER ()                                   AS total_gross_profit
  FROM by_customer
)
SELECT
  rank,
  customer_id,
  ROUND(100.0 * rank / customers, 1)                                 AS share_of_customers_pct,
  ROUND(gross_profit, 2)                                             AS gross_profit_eur,
  ROUND(100.0 * cumulative_gross_profit / total_gross_profit, 1)     AS cumulative_share_pct
FROM ranked
ORDER BY rank;
