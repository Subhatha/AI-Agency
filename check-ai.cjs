const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const mock = require("node:http").createServer(async (req, res) => {
  let body = "";
  for await (const part of req) body += part;
  const { messages } = JSON.parse(body);
  assert.equal(req.headers.authorization, "Bearer fake");
  const content = messages[0].content.startsWith("Extract")
    ? JSON.stringify({
        party: "Sample",
        ref: "A1",
        day: "2025-01-01",
        due: "2025-01-02",
        amount: 23.45,
        tax: "2",
        category: "Supplies",
      })
    : "Sample reply";
  res.end(JSON.stringify({ choices: [{ message: { content } }] }));
});
mock.listen(0, "127.0.0.1", async () => {
  const server = spawn(process.execPath, ["server.cjs"], {
    env: {
      ...process.env,
      FINANCE_PORT: "3281",
      AI_KEY: "fake",
      AI_ENDPOINT: "http://127.0.0.1:" + mock.address().port,
    },
  });
  let browser;
  try {
    await require("node:events").once(server.stdout, "data");
    browser = await chromium.launch({ channel: "msedge" });
    const p = await browser.newPage();
    p.setDefaultTimeout(4000);
    p.on("dialog", (d) => d.accept());
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:3281");
    await p.click("#settings");
    await p.click("#test");
    await p.waitForSelector("text=Connected. You can now generate drafts.");
    await p.click("#setup form button");
    await p.click("#add");
    await p.click("summary");
    await p.fill("#source", "test");
    await p.click("#extract");
    await p.waitForFunction(
      () => document.querySelector("[name=party]").value === "Sample",
    );
    await p.click("#record .primary");
    await p.click("#actions button");
    await p.click("#enhance");
    await p.waitForFunction(
      () =>
        document.querySelector("#draft").textContent.split("Sample reply")
          .length === 4,
    );
    console.log("AI PASS");
  } finally {
    await browser?.close();
    server.kill();
    mock.close();
  }
});
