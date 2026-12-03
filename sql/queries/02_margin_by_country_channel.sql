-- 02 Gross margin by country and channel
--
-- Question: in which market and on which channel do we earn our margin?
-- Each country × channel pair is a "route" (e.g. Germany SMS), the rows of
-- the dashboard's route heatmap.
--
-- How: group the traffic rows by country and channel, add up each group, and
-- divide its gross profit by its revenue. The margin is computed from the
-- group's totals, not as an average of row margins, so large rows weigh more
-- than small ones (a weighted average, as in any income statement).
--
-- SQL shown: GROUP BY on two columns; ORDER BY a calculated column.

SELECT
  country,
  channel,
  SUM(volume)                                                  AS messages,
  ROUND(SUM(revenue), 2)                                       AS revenue_eur,
  ROUND(SUM(gross_profit), 2)                                  AS gross_profit_eur,
  ROUND(100.0 * SUM(gross_profit) / NULLIF(SUM(revenue), 0), 1) AS gross_margin_pct
FROM traffic_eur
GROUP BY country, channel
ORDER BY country, revenue_eur DESC;
