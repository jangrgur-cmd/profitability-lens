-- 04 Top 10 customers by gross profit
--
-- Question: which customers bring in the most gross profit, and what share of
-- the total does each one earn? The customers are fictional archetypes.
--
-- How: total each customer, join the customers table for the name, industry
-- and size, rank the customers by gross profit and divide each one's gross
-- profit by the grand total. The discount shown is the customer's volume
-- discount on our own fee (it is already inside revenue, see schema.sql).
--
-- SQL shown: JOIN to a dimension table; window functions, which compute over
-- all rows without collapsing them: RANK() OVER (ORDER BY …) numbers the
-- customers, and SUM(…) OVER () is the grand total next to every row.

WITH by_customer AS (
  SELECT
    customer_id,
    SUM(revenue)      AS revenue,
    SUM(gross_profit) AS gross_profit
  FROM traffic_eur
  GROUP BY customer_id
)
SELECT
  RANK() OVER (ORDER BY b.gross_profit DESC)                      AS rank,
  b.customer_id,
  c.name,
  c.industry,
  c.size_tier,
  ROUND(100.0 * d.discount, 0)                                    AS discount_pct,
  ROUND(b.revenue, 2)                                             AS revenue_eur,
  ROUND(b.gross_profit, 2)                                        AS gross_profit_eur,
  ROUND(100.0 * b.gross_profit / NULLIF(b.revenue, 0), 1)         AS gross_margin_pct,
  ROUND(100.0 * b.gross_profit / SUM(b.gross_profit) OVER (), 1)  AS share_of_gross_profit_pct
FROM by_customer AS b
JOIN customers AS c ON c.customer_id = b.customer_id
JOIN discount_tiers AS d ON d.discount_tier = c.discount_tier
ORDER BY b.gross_profit DESC
LIMIT 10;
