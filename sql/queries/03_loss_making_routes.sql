-- 03 Loss-making routes
--
-- Question: which routes (country × channel) lose money over the year, and
-- how far are they from breaking even?
--
-- How: total each route as in query 02, then keep only the routes whose gross
-- profit is below zero. Cost headroom is gross profit ÷ delivery cost: how
-- much the operator's price could rise before the route stops making money.
-- For a loss-making route it is negative: delivery costs would have to fall by
-- that share to break even (US Voice: −7.4 %, so delivery would have to be
-- 7.4 % cheaper).
--
-- SQL shown: HAVING filters groups after they are added up (WHERE would filter
-- single rows before); a CTE (WITH …) names the route totals so the outer
-- query reads like a sentence.
--
-- With the base assumptions one route loses money: US Voice.

WITH routes AS (
  SELECT
    country,
    channel,
    SUM(revenue)       AS revenue,
    SUM(delivery_cost) AS delivery_cost,
    SUM(gross_profit)  AS gross_profit
  FROM traffic_eur
  GROUP BY country, channel
  HAVING SUM(gross_profit) < 0
)
SELECT
  country,
  channel,
  ROUND(revenue, 2)                                              AS revenue_eur,
  ROUND(gross_profit, 2)                                         AS gross_profit_eur,
  ROUND(100.0 * gross_profit / NULLIF(revenue, 0), 1)            AS gross_margin_pct,
  ROUND(100.0 * gross_profit / NULLIF(delivery_cost, 0), 1)      AS cost_headroom_pct
FROM routes
ORDER BY gross_profit;
