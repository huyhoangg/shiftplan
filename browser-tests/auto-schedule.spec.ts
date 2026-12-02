import { test, expect, openSchedule } from "./fixtures";

test("manager reviews a real proposal and can cancel without changing the saved roster", async ({
  page,
  request,
  schedule,
}) => {
  await request.post(`/api/schedules/${schedule.id}/staff`, {
    data: { name: "An", max_hours: 40 },
  });
  await request.post(`/api/schedules/${schedule.id}/demand/sample`);
  await openSchedule(page, schedule.id);
  await page
    .getByRole("button", { name: "Auto-schedule", exact: true })
    .click();
  const preview = page.getByRole("dialog", { name: "Schedule proposal" });
  await expect(
    preview.getByText("Proposal roster", { exact: true }),
  ).toBeVisible();
  await expect(preview.getByText(/shortage remains/)).toBeVisible();
  await preview.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(preview).toBeHidden();
  const saved = await (
    await request.get(`/api/schedules/${schedule.id}`)
  ).json();
  expect(saved.assignments).toEqual([]);
});

test("manager applies the reviewed proposal, reloads it and handles a stale preview", async ({
  page,
  request,
  schedule,
}) => {
  await request.post(`/api/schedules/${schedule.id}/staff`, {
    data: { name: "An", max_hours: 40 },
  });
  await request.post(`/api/schedules/${schedule.id}/demand/sample`);
  await openSchedule(page, schedule.id);
  await page
    .getByRole("button", { name: "Auto-schedule", exact: true })
    .click();
  const preview = page.getByRole("dialog", { name: "Schedule proposal" });
  await expect(
    preview.getByText("Proposal roster", { exact: true }),
  ).toBeVisible();
  await preview.getByRole("button", { name: "Apply proposal" }).click();
  await expect(preview).toBeHidden();
  const saved = await (
    await request.get(`/api/schedules/${schedule.id}`)
  ).json();
  expect(saved.assignments.length).toBeGreaterThan(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: /^Edit An,/ }).first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Auto-schedule", exact: true })
    .click();
  await expect(
    preview.getByText("Proposal roster", { exact: true }),
  ).toBeVisible();
  await request.put(`/api/schedules/${schedule.id}`, {
    data: { name: schedule.name, transactions_per_staff_hour: 25 },
  });
  await preview.getByRole("button", { name: "Apply proposal" }).click();
  await expect(preview.getByRole("alert")).toContainText("schedule changed");
  await expect(
    preview.getByRole("button", { name: "Try again" }),
  ).toBeVisible();
  const after = await (
    await request.get(`/api/schedules/${schedule.id}`)
  ).json();
  expect(after.assignments).toEqual(saved.assignments);
});

test("preview is keyboard accessible on mobile and explains missing inputs", async ({
  page,
  request,
  schedule,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSchedule(page, schedule.id);
  const trigger = page.getByRole("button", {
    name: "Auto-schedule",
    exact: true,
  });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const preview = page.getByRole("dialog", { name: "Schedule proposal" });
  await expect(preview.getByRole("alert")).toContainText(
    "Import hourly demand",
  );
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await request.post(`/api/schedules/${schedule.id}/staff`, {
    data: { name: "An", max_hours: 8 },
  });
  await request.post(`/api/schedules/${schedule.id}/demand/sample`);
  await page.reload();
  await trigger.click();
  await expect(
    preview.getByText("Proposal roster", { exact: true }),
  ).toBeVisible();
  expect(
    await preview.evaluate(
      (element) => element.getBoundingClientRect().right <= innerWidth,
    ),
  ).toBe(true);
  await expect(
    preview.getByRole("button", { name: "Apply proposal" }),
  ).toBeVisible();
  await preview
    .getByRole("combobox", { name: "Proposal coverage day" })
    .selectOption("6");
  await expect(
    preview.getByRole("region", { name: "Sunday proposed coverage" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("a time-limited proposal explains its status and can still be applied", async ({
  page,
  request,
  schedule,
}) => {
  await request.post(`/api/schedules/${schedule.id}/staff`, {
    data: { name: "An", max_hours: 8 },
  });
  await request.post(`/api/schedules/${schedule.id}/demand/sample`);
  await openSchedule(page, schedule.id);
  await page.route(
    `**/api/schedules/${schedule.id}/auto-schedule`,
    async (route) => {
      const response = await route.fetch();
      const proposal = await response.json();
      await route.fulfill({
        response,
        json: { ...proposal, status: "feasible", termination: "time_limit" },
      });
    },
  );
  await page
    .getByRole("button", { name: "Auto-schedule", exact: true })
    .click();
  const preview = page.getByRole("dialog", { name: "Schedule proposal" });
  await expect(preview.getByText(/optimality not proven/)).toBeVisible();
  await expect(
    preview.getByText("The solver reached its configured time limit."),
  ).toBeVisible();
  await preview.getByRole("button", { name: "Apply proposal" }).click();
  await expect(preview).toBeHidden();
  const applied = await (
    await request.get(`/api/schedules/${schedule.id}`)
  ).json();
  expect(applied.assignments.length).toBeGreaterThan(0);
});
