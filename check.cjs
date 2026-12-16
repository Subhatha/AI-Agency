const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage();
    p.on("pageerror", console.error);
    p.setDefaultTimeout(3000);
    await p.goto(
      require("node:url").pathToFileURL(process.cwd() + "/index.html").href,
    );
    const click = (s) => p.click(s);
    for (const kind of ["Invoice", "Bank credit"]) {
      await click("#add");
      await p.selectOption("[name=kind]", { label: kind });
      for (const [name, value] of Object.entries({
        party: "Acme",
        ref: "123",
        amount: "45.05",
        day: "2025-01-01",
      }))
        await p.fill("[name=" + name + "]", value);
      if (kind === "Invoice") {
        await p.fill("[name=due]", "2025-01-02");
        await click("[name=docs]");
      }
      await click("#record .primary");
      if (kind === "Invoice") {
        await click("[data-action=draft]");
        await click("#result button");
        await click("[data-action=edit]");
        await click("[name=paid]");
        await click("#record .primary");
      }
    }
    await p.reload();
    await click("#actions button");
    assert.match(await p.innerText("#details"), /1 matched bank entry/);
    await click("#result button");
    assert.equal(await p.innerText(".metrics strong >> nth=0"), "$45.05");
    const [d] = await Promise.all([
      p.waitForEvent("download"),
      click("#backup"),
    ]);
    p.on("dialog", (d) => d.accept());
    await click("[data-view=Transactions]");
    await click("[data-action=delete]");
    await p.setInputFiles("#file", await d.path());
    await p.waitForFunction(
      () => document.querySelectorAll("tbody tr").length === 2,
    );
    await p.setViewportSize({ width: 375, height: 812 });
    for (const v of ["Review", "Overview", "Transactions", "Reports"]) {
      await click("[data-view=" + v + "]");
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    }
    console.log("PASS");
  } finally {
    await browser.close();
  }
})();
