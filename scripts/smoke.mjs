import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.SHIFTPLAN_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({ channel: "chromium", headless: true });
const page = await browser.newPage({
  viewport: { width: 1512, height: 1100 },
  deviceScaleFactor: 1,
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
let scheduleId;

async function waitForMutation(path, action, status = 200) {
  const response = page.waitForResponse(
    (response) =>
      response.url().endsWith(path) && response.request().method() !== "GET",
  );
  await action();
  const result = await response;
  assert.equal(result.status(), status, await result.text());
  return result;
}
async function nav(label) {
  console.log(`Checking: ${label}`);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: label, exact: true })
    .click();
}
async function saveDialog(path, status = 200) {
  return waitForMutation(
    path,
    () =>
      page
        .getByRole("dialog")
        .getByRole("button", {
          name: /Save changes|Save assignment|Create schedule/,
        })
        .click(),
    status,
  );
}
async function addPerson(name, hours) {
  await nav("Team members");
  await page
    .getByRole("button", { name: "Add team member", exact: true })
    .first()
    .click();
  await page.getByRole("dialog").getByLabel("Full name").fill(name);
  await page
    .getByRole("dialog")
    .getByLabel("Maximum hours per week")
    .fill(String(hours));
  await saveDialog(`/api/schedules/${scheduleId}/staff`, 201);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}

try {
  await mkdir("artifacts", { recursive: true });
  await page.goto(base);
  await page
    .getByRole("heading", { name: /Weekly schedule|A good week starts/ })
    .waitFor();
  await page.screenshot({
    path: "artifacts/roster-desktop.png",
    fullPage: true,
  });

  await page.getByRole("button", { name: "New schedule", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Schedule name")
    .fill(`Product QA ${Date.now()}`);
  const created = await saveDialog("/api/schedules", 201);
  scheduleId = (await created.json()).id;
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await addPerson("QA Taylor", 8);

  await nav("Demand & coverage");
  await waitForMutation(`/api/schedules/${scheduleId}/demand/sample`, () =>
    page.getByRole("button", { name: "Use sample data" }).click(),
  );
  assert.match(await page.locator("main").innerText(), /3,058/);
  await waitForMutation(
    `/api/schedules/${scheduleId}/demand`,
    () =>
      page.getByLabel("Upload demand CSV").setInputFiles({
        name: "invalid.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("broken report"),
      }),
    422,
  );
  await page
    .getByRole("alert")
    .filter({ hasText: /Expected an hour column/ })
    .waitFor();
  const afterImport = await (
    await page.request.get(`${base}/api/schedules/${scheduleId}`)
  ).json();
  assert.equal(afterImport.summary.total_transactions, 3058);

  await nav("Weekly schedule");
  await page
    .getByRole("button", {
      name: "Assign shift to QA Taylor on Monday",
      exact: true,
    })
    .click();
  await saveDialog(`/api/schedules/${scheduleId}/assignments`, 201);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page
    .getByRole("button", {
      name: "Edit QA Taylor, Monday, Morning",
      exact: true,
    })
    .waitFor();
  await page
    .getByRole("button", {
      name: "Assign shift to QA Taylor on Tuesday",
      exact: true,
    })
    .click();
  await saveDialog(`/api/schedules/${scheduleId}/assignments`, 409);
  await page
    .getByRole("dialog")
    .getByRole("alert")
    .filter({ hasText: /weekly limit/ })
    .waitFor();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();

  await page
    .getByRole("button", {
      name: "Edit QA Taylor, Monday, Morning",
      exact: true,
    })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Day", { exact: true })
    .selectOption("2");
  const assigned = await (
    await page.request.get(`${base}/api/schedules/${scheduleId}`)
  ).json();
  const assignmentId = assigned.assignments[0].id;
  await saveDialog(`/api/schedules/${scheduleId}/assignments/${assignmentId}`);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page
    .getByRole("button", {
      name: "Edit QA Taylor, Wednesday, Morning",
      exact: true,
    })
    .waitFor();

  await addPerson("QA Sam", 16);
  await nav("Weekly schedule");
  await page
    .getByRole("button", {
      name: "Edit QA Taylor, Wednesday, Morning",
      exact: true,
    })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Team member", { exact: true })
    .selectOption({ label: "QA Sam · 0/16h" });
  await saveDialog(`/api/schedules/${scheduleId}/assignments/${assignmentId}`);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page
    .getByRole("button", {
      name: "Edit QA Sam, Wednesday, Morning",
      exact: true,
    })
    .waitFor();
  await page.reload();
  await page
    .getByRole("button", {
      name: "Edit QA Sam, Wednesday, Morning",
      exact: true,
    })
    .waitFor();

  await nav("Weekly insights");
  await page
    .getByRole("heading", { name: "Hourly breakdown", exact: true })
    .waitFor();
  await page.getByLabel("Breakdown day").selectOption("2");
  await page.screenshot({
    path: "artifacts/insights-desktop.png",
    fullPage: true,
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await nav("Weekly schedule");
  await page
    .getByRole("heading", { name: "Weekly schedule.", exact: true })
    .waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
    "Mobile page must not overflow horizontally",
  );
  await page.screenshot({
    path: "artifacts/roster-mobile.png",
    fullPage: true,
  });

  await page.setViewportSize({ width: 1512, height: 1100 });
  await nav("Schedule settings");
  await page.getByRole("button", { name: "Add shift", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Shift name").fill("Midday");
  await page.getByRole("dialog").getByLabel("Start time").selectOption("12");
  await page.getByRole("dialog").getByLabel("End time").selectOption("18");
  await saveDialog(`/api/schedules/${scheduleId}/shifts`, 201);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page
    .getByRole("button", { name: "Edit Midday", exact: true })
    .waitFor();
  await page
    .getByLabel("Schedule name", { exact: true })
    .fill("QA edited schedule");
  await waitForMutation(`/api/schedules/${scheduleId}`, () =>
    page.getByRole("button", { name: "Save changes", exact: true }).click(),
  );

  const deleted = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/schedules/${scheduleId}`) &&
      response.request().method() === "DELETE",
  );
  await page
    .getByRole("button", { name: "Delete schedule", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete schedule", exact: true })
    .click();
  assert.equal((await deleted).status(), 204);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  scheduleId = undefined;
  assert.deepEqual(
    errors,
    [],
    "Browser must not report uncaught application errors",
  );
  console.log(
    "Browser workflows passed: schedule and staff creation, demand import/error handling, assignment/cap rejection, move/reassignment, persistence, insights, responsive navigation, shift creation, schedule editing/deletion.",
  );
} catch (error) {
  await page
    .screenshot({ path: "artifacts/browser-failure.png", fullPage: true })
    .catch(() => {});
  throw error;
} finally {
  if (scheduleId)
    await page.request
      .delete(`${base}/api/schedules/${scheduleId}`)
      .catch(() => {});
  await browser.close();
}
