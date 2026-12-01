import { test as base, expect, type Page } from "@playwright/test";
import type { Schedule } from "../src/types";

export const test = base.extend<{ schedule: Schedule }>({
  schedule: async ({ request }, use) => {
    const response = await request.post("/api/schedules", {
      data: { name: `Acceptance ${Date.now()}` },
    });
    expect(response.status()).toBe(201);
    const schedule: Schedule = await response.json();
    try {
      await use(schedule);
    } finally {
      await request.delete(`/api/schedules/${schedule.id}`);
    }
  },
});
export { expect };

export async function openSchedule(page: Page, id: string) {
  await page.goto("/");
  await page.getByLabel("Current schedule").selectOption(id);
  await expect(page.getByLabel("Current schedule")).toHaveValue(id);
  await expect(
    page.getByRole("heading", { name: "Weekly schedule.", exact: true }),
  ).toBeVisible();
}

export async function navigate(page: Page, name: string) {
  await page
    .getByRole("navigation")
    .getByRole("button", { name, exact: true })
    .click();
}
