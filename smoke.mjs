import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(3500);
  const click = (s) => p.locator(s).first().click();
  await p.goto("http://127.0.0.1:8791");
  await p.waitForSelector(".entry");

  await click('nav a[href="#desk"]');
  await click("#login");
  await p.fill("dialog input", process.env.TEST_SPACE_KEY);
  await click("dialog form button");
  await p.getByText("退出登录").waitFor();
  p.on("dialog", (d) => d.accept());
  const visible = async () =>
    await p.evaluate(async () => await (await fetch("/api/space")).json());
  const n = (await visible()).length;
  await click("#page a");
  await p.fill("#title", "Test");
  await p.fill("textarea", "**ok**");
  await click("#editor button");
  await click("#list a");
  assert.equal((await visible()).length, n);
  await click("#page a");
  await click("#publish");
  await click("#editor button");
  await click("#list a");
  await p.waitForSelector("#delete");
  assert.equal((await visible()).length, n + 1);
  await click("#delete");
  await p.waitForSelector("#login");
  assert.equal((await visible()).length, n);
  await p.setViewportSize({ width: 390, height: 844 });
  await click("nav a");
  await p.waitForSelector("#quick button");
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await click("#quick button");
  await p.fill("dialog textarea", '{"x":2}');
  await click("#run");
  await p.waitForSelector("#result pre");
  console.log("pass");
} finally {
  await b.close();
}
