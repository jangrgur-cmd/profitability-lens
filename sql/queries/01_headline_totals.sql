-- 01 Headline totals for the whole model year
--
-- Question: how much did the business sell, what did delivery cost, and how
-- much gross profit is left? These are the KPI cards at the top of the
-- dashboard's Overview tab.
--
-- How: add up every row of traffic_eur (the view that turns each traffic row
-- into euros, see schema.sql). Gross margin is gross profit as a share of
-- revenue; NULLIF turns a zero revenue into NULL, so the division can never
-- fail with "division by zero".
--
-- SQL shown: aggregate functions (SUM) without GROUP BY give one row for the
-- whole table.

SELECT
  SUM(volume)                                                  AS messages,
  ROUND(SUM(revenue), 2)                                       AS revenue_eur,
  ROUND(SUM(delivery_cost), 2)                                 AS delivery_cost_eur,
  ROUND(SUM(platform_cost), 2)                                 AS platform_cost_eur,
  ROUND(SUM(gross_profit), 2)                                  AS gross_profit_eur,
  ROUND(100.0 * SUM(gross_profit) / NULLIF(SUM(revenue), 0), 1) AS gross_margin_pct
FROM traffic_eur;
