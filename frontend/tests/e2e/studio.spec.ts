import { expect, test } from '@playwright/test';

const SCREENS = [
  'Home Dashboard',
  'Live AR Studio',
  'Photo Studio',
  'Eyewear Collection',
  'Customization',
  'Smart Fit',
  'Compare Studio',
  'Capture Gallery',
  'Performance',
  'Settings',
];

test.describe('OCTO VISION Studio E2E', () => {
  test('navigates all 10 screens, filters collection, switches theme, and handles denied webcam', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')),
          enumerateDevices: () => Promise.resolve([]),
        },
      });
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /OCTO VISION/i })).toBeVisible();

    for (const label of SCREENS) {
      await page.getByRole('button', { name: label }).click();
    }

    // Collection search & filter verification.
    await page.getByRole('button', { name: 'Eyewear Collection' }).click();
    await expect(page.getByText(/Eyewear Collection \(20 Designs\)/i)).toBeVisible();
    await page.getByPlaceholder('Search frames...').fill('Aviator');
    await expect(page.getByRole('heading', { name: 'Premium Aviator' })).toBeVisible();

    // Theme switching verification.
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'light' }).click();
    await expect(page.locator('html')).toHaveClass(/light/);

    // Camera permission denial graceful handling.
    await page.getByRole('button', { name: 'Live AR Studio' }).click();
    await page.getByRole('button', { name: /Start Camera/i }).click();
    await expect(page.getByRole('alert')).toBeVisible();
  });
});
