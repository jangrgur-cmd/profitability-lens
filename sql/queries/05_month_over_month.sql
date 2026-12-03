-- 05 Month-over-month change in revenue and gross profit
--
-- Question: how do revenue and gross profit move from one month to the next
-- over the model year? (The dashboard's monthly chart, as numbers.)
--
-- How: total each month, then put the previous month's totals next to it and
-- work out the change in euros and in per cent. January has no previous month,
-- so its change is empty (NULL). The margin change is in percentage points:
-- 20.4 % → 20.9 % is +0.5 points, not +0.5 %.
--
-- SQL shown: LAG(…) OVER (ORDER BY month), a window function that reads the
-- value from the row before; a CTE for the monthly totals.

WITH monthly AS (
  SELECT
    month,
    SUM(revenue)      AS revenue,
    SUM(gross_profit) AS gross_profit
  FROM traffic_eur
  GROUP BY month
),
with_previous AS (
  SELECT
    month,
    revenue,
    gross_profit,
    LAG(revenue)      OVER (ORDER BY month) AS prev_revenue,
    LAG(gross_profit) OVER (ORDER BY month) AS prev_gross_profit
  FROM monthly
)
SELECT
  month,
  ROUND(revenue, 2)                                                       AS revenue_eur,
  ROUND(100.0 * (revenue - prev_revenue) / NULLIF(prev_revenue, 0), 1)    AS revenue_change_pct,
  ROUND(gross_profit, 2)                                                  AS gross_profit_eur,
  ROUND(gross_profit - prev_gross_profit, 2)                              AS gross_profit_change_eur,
  ROUND(100.0 * (gross_profit - prev_gross_profit) / NULLIF(prev_gross_profit, 0), 1) AS gross_profit_change_pct,
  ROUND(100.0 * gross_profit / NULLIF(revenue, 0)
      - 100.0 * prev_gross_profit / NULLIF(prev_revenue, 0), 2)           AS margin_change_pp
FROM with_previous
ORDER BY month;
