// run.mjs: runs the SQL queries on the messaging case study and prints the results.
//
//   node sql/run.mjs                     every query, 01 to 06
//   node sql/run.mjs 03 05               only the queries whose number is given
//   node sql/run.mjs --save sql/messaging.db
//                                        also save the database, to open it in
//                                        DB Browser for SQLite, DBeaver or the sqlite3 shell

import { basename } from "node:path";
import { listQueries, openMessagingDb, runQuery } from "./db.mjs";

const args = process.argv.slice(2);
const saveAt = args.indexOf("--save");
const file = saveAt >= 0 ? args[saveAt + 1] : undefined;
if (saveAt >= 0 && !file) throw new Error("--save needs a file name, e.g. --save sql/messaging.db");
const numbers = args.filter((a, i) => i !== saveAt && i !== saveAt + 1);

const db = openMessagingDb({ file });
const chosen = listQueries().filter((name) => numbers.length === 0 || numbers.some((n) => name.startsWith(n.padStart(2, "0"))));
if (chosen.length === 0) throw new Error(`No query matches ${numbers.join(", ")}. Queries: ${listQueries().join(", ")}`);

for (const name of chosen) {
  const rows = runQuery(db, name);
  console.log(`\n${basename(name, ".sql")} (${rows.length} ${rows.length === 1 ? "row" : "rows"})`);
  console.table(rows);
}
if (file) console.log(`\nDatabase saved to ${file}`);
db.close();
