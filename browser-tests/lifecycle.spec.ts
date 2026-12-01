import { test, expect, navigate, openSchedule } from "./fixtures";

test("create, edit, switch, and remove Schedule/team data deliberately", async ({
  page,
  request,
  schedule,
}) => {
  await openSchedule(page, schedule.id);
  await page
    .getByRole("button", { name: "Add team member", exact: true })
    .first()
    .click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill("An Nguyen");
  await dialog.getByLabel("Maximum hours per week").fill("16");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page
    .getByRole("button", {
      name: "Assign shift to An Nguyen on Monday",
      exact: true,
    })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save assignment", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Edit An Nguyen, Monday, Morning",
      exact: true,
    }),
  ).toBeVisible();
  await navigate(page, "Team members");
  await page
    .getByRole("button", { name: "Edit An Nguyen", exact: true })
    .click();
  await page.getByRole("dialog").getByLabel("Full name").fill("An Tran");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await navigate(page, "Team members");
  await expect(
    page.getByRole("button", { name: "Edit An Tran", exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "New schedule", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Schedule name")
    .fill("Independent week");
  const created = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/schedules") && r.request().method() === "POST",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create schedule", exact: true })
    .click();
  const other: { id: string } = await (await created).json();
  try {
    await expect(
      page.getByRole("heading", { name: "Your team starts here", exact: true }),
    ).toBeVisible();
    await page.getByLabel("Current schedule").selectOption(schedule.id);
    await navigate(page, "Team members");
    await page
      .getByRole("button", { name: "Delete An Tran", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "also removes their assignments",
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    let saved = await (
      await request.get(`/api/schedules/${schedule.id}`)
    ).json();
    expect(saved.assignments).toHaveLength(1);
    await page
      .getByRole("button", { name: "Delete An Tran", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Remove team member", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden();
    saved = await (await request.get(`/api/schedules/${schedule.id}`)).json();
    expect(saved.staff).toHaveLength(0);
    expect(saved.assignments).toHaveLength(0);
    await page.getByLabel("Current schedule").selectOption(other.id);
    await navigate(page, "Schedule settings");
    await page
      .getByLabel("Schedule name", { exact: true })
      .fill("Renamed independent week");
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByLabel("Current schedule").locator("option:checked"),
    ).toHaveText("Renamed independent week");
    await page
      .getByRole("button", { name: "Delete schedule", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    expect((await request.get(`/api/schedules/${other.id}`)).status()).toBe(
      200,
    );
    await page
      .getByRole("button", { name: "Delete schedule", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete schedule", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeHidden();
    expect((await request.get(`/api/schedules/${other.id}`)).status()).toBe(
      404,
    );
    expect((await request.get(`/api/schedules/${schedule.id}`)).status()).toBe(
      200,
    );
  } finally {
    await request.delete(`/api/schedules/${other.id}`);
  }
});
