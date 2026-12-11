// Local stand-in for the Apps Script lead receiver. QA only: never deploy.
// Usage: node scripts/qa/mock-lead-receiver.mjs [port] [outFile]
// Then start the site with LEAD_WEBHOOK_URL=http://127.0.0.1:<port>/ and LEADS_QA_ISOLATION=true.
import http from "node:http";
import fs from "node:fs";

const port = Number(process.argv[2] || 4599);
const out = process.argv[3] || ".qa-leads.jsonl";
http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      fs.appendFileSync(out, body.replace(/\n/g, " ") + "\n");
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, duplicate: false }));
    });
  })
  .listen(port, "127.0.0.1", () => console.log(`mock lead receiver on ${port}, writing ${out}`));
