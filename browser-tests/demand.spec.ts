import { test, expect, navigate, openSchedule } from "./fixtures";

test("upload demand, recover from errors, and change its planning assumption", async ({
  page,
  request,
  schedule,
}) => {
  let saved = await (
    await request.post(`/api/schedules/${schedule.id}/staff`, {
      data: { name: "An", max_hours: 40 },
    })
  ).json();
  saved = await (
    await request.post(`/api/schedules/${schedule.id}/assignments`, {
      data: {
        staff_id: saved.staff[0].id,
        shift_id: saved.shifts[0].id,
        weekday: 0,
      },
    })
  ).json();
  await openSchedule(page, schedule.id);
  await navigate(page, "Demand & coverage");
  await expect(page.getByText(/planning assumption/i)).toBeVisible();
  const upload = page.getByLabel("Upload demand CSV");
  await upload.setInputFiles("sample_transaction_interview.csv");
  await expect(
    page.getByText("3,058 transactions", { exact: true }),
  ).toBeVisible();
  let current = await (
    await request.get(`/api/schedules/${schedule.id}`)
  ).json();
  expect(current.assignments).toEqual(saved.assignments);
  await upload.setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("not a report"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "Expected an hour column",
  );
  await expect(
    page.getByText("3,058 transactions", { exact: true }),
  ).toBeVisible();
  await upload.setInputFiles({
    name: "replacement.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Hour,Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,45,0,0,0,0,0,0\n",
    ),
  });
  await expect(
    page.getByText("45 transactions", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Staffing", exact: true }).click();
  await expect(
    page.getByTitle("1 assigned, 3 required", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Transactions per staff-hour", { exact: true })
    .fill("50");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Staffing target updated",
  );
  await expect(
    page.getByTitle("1 assigned, 1 required", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Apply", exact: true }),
  ).toBeDisabled();
  current = await (await request.get(`/api/schedules/${schedule.id}`)).json();
  expect(current.transactions_per_staff_hour).toBe(50);
  expect(current.assignments).toEqual(saved.assignments);
  expect(current.summary.shortage_hours).toBe(6);
});
