import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";

const chrome = "/usr/bin/google-chrome";
test("calculator fits mobile and desktop, including results and work email dialog", {
  skip: !existsSync(chrome) && !process.env.GITHUB_ACTIONS
}, () => {
  const temp = mkdtempSync(join(tmpdir(), "tdx-layout-"));
  try {
    const source = readFileSync("app/qualified-inquiry-calculator/route.ts", "utf8");
    const html = runInNewContext(source.split("const page = ")[1], { email: true, wa: false });
    const css = readFileSync("public/assets/inquiry/style.css", "utf8");
    const js = readFileSync("public/assets/inquiry/app.js", "utf8");
    const fixture = html.replace(/<link rel="stylesheet".*<\/script>/, () => "<style>"+css+"</style>")
      .replace("</body>", () => "<script>"+js+"</script></body>");
    const widths = [320, 375, 390, 430, 1440];
    const check = `
      const issues = [];
      for (const frame of document.querySelectorAll("iframe")) {
        const d = frame.contentDocument, el = id => d.getElementById(id);
        function check(stage, id) {
          const box = el(id).getBoundingClientRect();
          if (!box.width || box.left < -1 || box.right > Number(frame.width)+1 ||
              d.documentElement.scrollWidth > Number(frame.width)+1)
            issues.push([frame.width,stage,box.left,box.right,d.documentElement.scrollWidth]);
        }
        check("intro","openGate");
        el("openGate").click();
        check("tool","A0");
        ["A0","A1","A2","A3","B0","B1","B2","B3"].forEach((id,i)=>{
          el(id).value=[1200,60,6,4,1200,30,12,8][i];
          el(id).dispatchEvent(new Event("input",{bubbles:true}));
          check("field",id);
        });
        check("result","planButton");
        el("planButton").click();
        check("dialog","email");
        check("submit","submitEmail");
      }
      document.body.textContent = issues.length ? JSON.stringify(issues) : "PASS";
    `;
    const file = join(temp, "layout.html");
    const doc = '<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; frame-src \'self\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'"><body>' +
      widths.map(w => '<iframe width="'+w+'" height="800" srcdoc="'+fixture.replaceAll("&","&amp;").replaceAll('"',"&quot;")+'"></iframe>').join("") +
      '<script>window.onload=()=>{'+check+'}</script>';
    writeFileSync(file,doc);
    const output = execFileSync(chrome, ["--headless", "--disable-background-networking", "--user-data-dir="+temp+"/profile",
      "--dump-dom", pathToFileURL(file).href], {encoding:"utf8",timeout:30000,maxBuffer:4000000});
    assert.ok(output.includes("<body>PASS</body>"),output.split("<body>").pop().slice(0,450));
  } finally {
    rmSync(temp,{recursive:true,force:true});
  }
});
