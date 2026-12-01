import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test, expect, navigate } from "./fixtures";

test("complete the manager journey and export Unicode/quoted names correctly", async ({
  page,
  request,
}) => {
  const replacement = 'Nguyễn, "Bình"';
  let scheduleId: string | undefined;
  try {
    await page.goto("/");
    await page
      .getByRole("button", { name: "New schedule", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByLabel("Schedule name")
      .fill("Manager walkthrough");
    const created = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/schedules") && r.request().method() === "POST",
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Create schedule", exact: true })
      .click();
    scheduleId = (await (await created).json()).id;
    await expect(page.getByRole("dialog")).toBeHidden();
    for (const [name, maximum] of [
      ["An", "8"],
      [replacement, "16"],
    ]) {
      await navigate(page, "Team members");
      await page
        .getByRole("button", { name: "Add team member", exact: true })
        .first()
        .click();
      await page.getByRole("dialog").getByLabel("Full name").fill(name);
      await page
        .getByRole("dialog")
        .getByLabel("Maximum hours per week")
        .fill(maximum);
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Save changes", exact: true })
        .click();
      await expect(page.getByRole("dialog")).toBeHidden();
    }
    await navigate(page, "Demand & coverage");
    await page
      .getByRole("button", { name: "Use sample data", exact: true })
      .click();
    await expect(
      page.getByText("3,058 transactions", { exact: true }),
    ).toBeVisible();
    await navigate(page, "Weekly schedule");
    await page
      .getByRole("button", {
        name: "Assign shift to An on Saturday",
        exact: true,
      })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Save assignment", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Edit An, Saturday, Morning",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: "Assign shift to An on Monday",
        exact: true,
      })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Save assignment", exact: true })
      .click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
      "weekly limit",
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Edit An, Saturday, Morning", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByLabel("Team member", { exact: true })
      .selectOption({ label: `${replacement} · 0/16h` });
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Save assignment", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await navigate(page, "Weekly insights");
    await expect(
      page.getByRole("group", { name: "Scheduled staff-hours", exact: true }),
    ).toContainText("8h");
    await page.getByLabel("Breakdown day").selectOption("5");
    await expect(page.getByRole("row", { name: /07:00–08:00/ })).toBeVisible();
    await navigate(page, "Weekly schedule");
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV", exact: true }).click();
    const download = await downloaded;
    expect(download.suggestedFilename()).toBe("weekly-roster.csv");
    const path = await download.path();
    if (!path) throw new Error("Roster download did not complete");
    const csv = await readFile(path);
    const rows: string[][] = JSON.parse(
      execFileSync(
        ".venv/bin/python",
        [
          "-c",
          "import csv,sys,json; print(json.dumps(list(csv.reader(sys.stdin))))",
        ],
        {
          input: csv.toString("utf8").replace(/^\uFEFF/, ""),
          encoding: "utf8",
        },
      ),
    );
    expect(rows[0]).toEqual([
      "Employee",
      "Day",
      "Shift",
      "Start",
      "End",
      "Hours",
    ]);
    expect(rows[1]).toEqual([
      replacement,
      "Saturday",
      "Morning",
      "07:00",
      "15:00",
      "8",
    ]);
    expect(rows).toHaveLength(2);
  } finally {
    if (scheduleId) await request.delete(`/api/schedules/${scheduleId}`);
  }
});

test("an empty workspace can create its next Schedule after deletion", async ({
  page,
  request,
}) => {
  // This runner owns its fresh SQLite database; no user workspace is touched.
  const list = await (await request.get("/api/schedules")).json();
  for (const schedule of list)
    await request.delete(`/api/schedules/${schedule.id}`);
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "A good week starts with a plan",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Create schedule", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Schedule name")
    .fill("Fresh start");
  const created = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/schedules") && r.request().method() === "POST",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create schedule", exact: true })
    .click();
  const id = (await (await created).json()).id;
  try {
    await expect(
      page.getByRole("heading", { name: "Your team starts here", exact: true }),
    ).toBeVisible();
  } finally {
    await request.delete(`/api/schedules/${id}`);
  }
});
