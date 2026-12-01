import { test, expect, navigate, openSchedule } from "./fixtures";

test("failed saves retain the draft and accurately report save status", async ({
  page,
  request,
  schedule,
}) => {
  await request.post(`/api/schedules/${schedule.id}/staff`, {
    data: { name: "An", max_hours: 40 },
  });
  await openSchedule(page, schedule.id);
  await page
    .getByRole("button", { name: "Assign shift to An on Monday", exact: true })
    .click();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    `**/api/schedules/${schedule.id}/assignments`,
    async (route) => {
      await pending;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Save temporarily unavailable" }),
      });
    },
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save assignment", exact: true })
    .click();
  await expect(
    page.getByRole("banner").getByText("Saving…", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Saved locally", { exact: true })).toHaveCount(0);
  release();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Save temporarily unavailable",
  );
  await expect(
    page.getByRole("dialog").getByLabel("Day", { exact: true }),
  ).toHaveValue("0");
  await expect(page.getByText("Saved locally", { exact: true })).toHaveCount(0);
  await page.unroute(`**/api/schedules/${schedule.id}/assignments`);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save assignment", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Edit An, Monday, Morning", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
});

test("keyboard cancellation restores focus and mobile controls stay reachable", async ({
  page,
  request,
  schedule,
}) => {
  await request.post(`/api/schedules/${schedule.id}/staff`, {
    data: { name: "An", max_hours: 40 },
  });
  await openSchedule(page, schedule.id);
  const origin = page.getByRole("button", {
    name: "Assign shift to An on Monday",
    exact: true,
  });
  await origin.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(origin).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  const sunday = page.getByRole("button", {
    name: "Assign shift to An on Sunday",
    exact: true,
  });
  await sunday.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog").getByLabel("Day", { exact: true }),
  ).toHaveValue("6");
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await navigate(page, "Weekly insights");
  await expect(
    page.getByRole("heading", { name: "Weekly insights.", exact: true }),
  ).toBeVisible();
});

test("add busy Saturday cover, replace an absent person, and remove the cover", async ({
  page,
  request,
  schedule,
}) => {
  for (const name of ["An", "Binh"])
    await request.post(`/api/schedules/${schedule.id}/staff`, {
      data: { name, max_hours: 40 },
    });
  await request.post(`/api/schedules/${schedule.id}/demand/sample`);
  await openSchedule(page, schedule.id);
  await expect(page.getByText("0h", { exact: true })).toBeVisible();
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
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("8h", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Edit An, Saturday, Morning", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByLabel("Team member", { exact: true })
    .selectOption({ label: "Binh · 0/40h" });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save assignment", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Edit Binh, Saturday, Morning",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Edit Binh, Saturday, Morning",
      exact: true,
    }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Edit Binh, Saturday, Morning", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("0h", { exact: true })).toBeVisible();
  await expect(
    page.getByText("210 staff-hours still needed", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Assign shift to Binh on Saturday",
      exact: true,
    }),
  ).toBeFocused();
});
