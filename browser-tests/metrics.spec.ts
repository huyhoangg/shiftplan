import { test, expect, navigate, openSchedule } from "./fixtures";

test("read distinct ratios and every weekday's hourly totals", async ({
  page,
  request,
  schedule,
}) => {
  let state;
  for (const name of ["An", "Binh", "Chi"])
    state = await (
      await request.post(`/api/schedules/${schedule.id}/staff`, {
        data: { name, max_hours: 40 },
      })
    ).json();
  for (const [name, start, end] of [
    ["Early", 7, 8],
    ["Late", 8, 9],
  ] as const)
    state = await (
      await request.post(`/api/schedules/${schedule.id}/shifts`, {
        data: { name, start_hour: start, end_hour: end },
      })
    ).json();
  for (const [index, name] of [
    [0, "Early"],
    [1, "Late"],
    [2, "Late"],
  ] as const) {
    await request.post(`/api/schedules/${schedule.id}/assignments`, {
      data: {
        staff_id: state.staff[index].id,
        shift_id: state.shifts.find(
          (shift: { name: string }) => shift.name === name,
        ).id,
        weekday: 0,
      },
    });
  }
  await request.post(`/api/schedules/${schedule.id}/demand`, {
    multipart: {
      file: {
        name: "worked.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(
          "Hour,Mon,Tue,Wed,Thu,Fri,Sat,Sun\n7am,10,0,0,0,0,0,0\n8am,30,0,0,0,0,0,0\n9am,50,0,0,0,0,0,0\n",
        ),
      },
    },
  });
  await openSchedule(page, schedule.id);
  await navigate(page, "Weekly insights");
  await expect(
    page.getByRole("group", {
      name: "Overall transactions / hour",
      exact: true,
    }),
  ).toContainText("30");
  await expect(
    page.getByRole("group", { name: "Mean hourly ratio", exact: true }),
  ).toContainText("12.5");
  await expect(
    page.getByRole("group", { name: "Weekly transactions", exact: true }),
  ).toContainText("90");
  await expect(
    page.getByRole("group", { name: "Scheduled staff-hours", exact: true }),
  ).toContainText("3h");
  await expect(page.getByRole("row", { name: /09:00–10:00/ })).toContainText(
    "50",
  );
  for (let day = 0; day < 7; day++) {
    await page.getByLabel("Breakdown day").selectOption(String(day));
    await expect(page.getByRole("row", { name: /07:00–08:00/ })).toBeVisible();
  }
});
