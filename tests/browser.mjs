import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await ctx.newPage(),
    base = process.env.TEST_URL || "http://127.0.0.1:3000";
  const button = (name) => p.getByRole("button", { name, exact: true });
  await p.goto(base);
  await button("Alex").click();
  await p.getByRole("heading", { name: "Today’s jobs" }).waitFor();
  await p.getByRole("button", { name: "Fit casing", exact: true, pressed: false }).click();
  await p.getByRole("button", { name: "Fit casing", exact: true, pressed: true }).waitFor();
  await p.reload();
  await p.getByRole("button", { name: "Fit casing", exact: true, pressed: true }).click();
  await p.getByRole("button", { name: "Fit casing", exact: true, pressed: false }).waitFor();
  const second = await browser.newContext();
  const j = await second.newPage();
  await j.goto(base);
  await j.getByRole("button", { name: "Jo", exact: true }).click();
  await j.getByRole("button", { name: "Open menu" }).click();
  await j.getByRole("button", { name: "Board", exact: true }).click();
  let card = j
    .locator("article")
    .filter({ has: j.getByRole("heading", { name: "Entry casing" }) });
  await card.getByText("Join as helper").click();
  await card.getByRole("button", { name: "Fit casing", pressed: false }).click();
  await p.getByRole("button", { name: "Fit casing", exact: true, pressed: true }).waitFor({ timeout: 12000 });
  await card.getByText("Leave assignment").click();
  await card.getByText("Join as helper").waitFor();
  await p.getByText(/In progress · Alex ·/).waitFor({ timeout: 12000 });
  await p.getByText("＋ Punch item or extra work").click();
  await p.getByLabel("Unit", { exact: true }).fill("609");
  await p
    .locator(".room")
    .filter({ hasText: "Bedroom" })
    .getByRole("button", { name: "Door opening" })
    .click();
  await p.getByLabel("Action required").fill("Adjust latch");
  await button("Create job").click();
  await button("Open menu").click();
  await button("Board").click();
  await p.getByRole("heading", { name: "Adjust latch" }).waitFor();
  await p.getByText("Bedroom / Door opening", { exact: true }).waitFor();
  await button("Open menu").click();
  await button("Supervisor").click();
  await p.getByLabel("Supervisor key").fill("8808");
  await button("Unlock controls").click();
  await p.getByText("Plan review & task generation").click();
  await p
    .getByRole("textbox", { name: /Unit \| trade/ })
    .fill("612 | Hardware | Strike plate | Fit plate; Check latch");
  await button("Save review draft").click();
  await button("Publish reviewed jobs").click();
  await button("Open menu").click();
  await button("Board").click();
  await p.getByRole("heading", { name: "Strike plate" }).waitFor();
  await button("Open menu").click();
  await button("Report").click();
  await button("Copy report").click();
  assert.match(
    await p.evaluate(() => navigator.clipboard.readText()),
    /Bedroom \/ Door opening/,
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  console.log(
    "PASS mobile identity, reload, two-browser sync, helper leave, punch map, reviewed draft generation, report clipboard and viewport",
  );
} finally {
  await browser.close();
}
