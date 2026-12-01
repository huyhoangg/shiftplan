import { test, expect, navigate, openSchedule } from "./fixtures";

test("shift time edits propagate, destructive actions can be canceled or confirmed", async ({
  page,
  request,
  schedule,
}) => {
  let state = await (
    await request.post(`/api/schedules/${schedule.id}/staff`, {
      data: { name: "An", max_hours: 8 },
    })
  ).json();
  await request.post(`/api/schedules/${schedule.id}/demand/sample`);
  await request.post(`/api/schedules/${schedule.id}/assignments`, {
    data: {
      staff_id: state.staff[0].id,
      shift_id: state.shifts[0].id,
      weekday: 0,
    },
  });
  await openSchedule(page, schedule.id);
  await navigate(page, "Schedule settings");
  await page.getByRole("button", { name: "Edit Morning", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("End time", { exact: true })
    .selectOption("17");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "weekly limit",
  );
  await page
    .getByRole("dialog")
    .getByLabel("End time", { exact: true })
    .selectOption("11");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await navigate(page, "Weekly schedule");
  await expect(
    page.getByRole("button", { name: "Edit An, Monday, Morning", exact: true }),
  ).toContainText("07:00–11:00");
  await expect(page.getByText("4h", { exact: true })).toBeVisible();
  await navigate(page, "Schedule settings");
  await page.getByRole("button", { name: "Clear roster", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  state = await (await request.get(`/api/schedules/${schedule.id}`)).json();
  expect(state.assignments).toHaveLength(1);
  await page.getByRole("button", { name: "Clear roster", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Clear roster", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const cleared = await (
    await request.get(`/api/schedules/${schedule.id}`)
  ).json();
  expect(cleared.assignments).toHaveLength(0);
  for (const key of ["staff", "shifts", "demand"])
    expect(cleared[key]).toEqual(state[key]);
  await navigate(page, "Weekly schedule");
  await page
    .getByRole("button", { name: "Assign shift to An on Monday", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save assignment", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await navigate(page, "Schedule settings");
  await page
    .getByRole("button", { name: "Delete Morning", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "assignments using this shift",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  expect(
    (await (await request.get(`/api/schedules/${schedule.id}`)).json())
      .assignments,
  ).toHaveLength(1);
  await page
    .getByRole("button", { name: "Delete Morning", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete shift", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Edit Morning", exact: true }),
  ).toHaveCount(0);
  state = await (await request.get(`/api/schedules/${schedule.id}`)).json();
  expect(state.assignments).toHaveLength(0);
  expect(state.shifts).toHaveLength(1);
});
