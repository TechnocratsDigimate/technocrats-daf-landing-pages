// Local stand-in for the Apps Script lead receiver. QA only: never deploy.
// Usage: node scripts/qa/mock-lead-receiver.mjs [port] [outFile] [v4]
// Then start the site with LEAD_WEBHOOK_URL=http://127.0.0.1:<port>/ and LEADS_QA_ISOLATION=true.
// With "v4" it mirrors receiver-v4: a requestId already stored is acknowledged as a duplicate, not stored again.
// Fault injection for retry tests: GET /fault?next=timeout (store, then answer after 12 s: the site's
// 10 s webhook timeout fires, i.e. "stored but unacknowledged") or GET /fault?next=error (500, nothing stored).
import http from "node:http";
import fs from "node:fs";

const port = Number(process.argv[2] || 4599);
const out = process.argv[3] || ".qa-leads.jsonl";
const v4 = process.argv[4] === "v4";
const seen = new Set();
let nextFault = "";

http
  .createServer((req, res) => {
    if (req.method === "GET" && req.url?.startsWith("/fault")) {
      nextFault = new URL(req.url, "http://x").searchParams.get("next") || "";
      res.end(JSON.stringify({ nextFault }));
      return;
    }
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const fault = nextFault;
      nextFault = "";
      if (fault === "error") {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ success: false, error: "injected" }));
        return;
      }
      let id = "";
      try { id = String(JSON.parse(body).requestId || ""); } catch { /* not JSON */ }
      const duplicate = v4 && id !== "" && seen.has(id);
      if (!duplicate) {
        if (id) seen.add(id);
        fs.appendFileSync(out, body.replace(/\n/g, " ") + "\n");
      }
      const reply = () => {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(v4 ? { success: true, ...(duplicate ? { duplicate: true } : {}) } : { ok: true, duplicate: false }));
      };
      if (fault === "timeout") setTimeout(reply, 12_000);
      else reply();
    });
  })
  .listen(port, "127.0.0.1", () => console.log(`mock lead receiver on ${port}${v4 ? " (v4)" : ""}, writing ${out}`));
