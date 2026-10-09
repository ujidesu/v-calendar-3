import { expect, test, type Locator } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/browser/');
  await expect(page.locator('#interaction-calendar')).toBeVisible();
});

test('opens range panes at selected months and follows a replacement value on reopening', async ({
  page,
  isMobile,
}) => {
  const activate = (locator: Locator) =>
    isMobile ? locator.tap() : locator.click();
  const trigger = page.locator('#range-opening-trigger');
  const calendar = page.locator('#range-opening-calendar');
  await expect(trigger).toHaveText('07.09.26 ~ 03.12.27');
  await activate(trigger);
  await expect(calendar).toBeVisible();
  await expect(calendar.locator('.vc-title')).toHaveText([
    'September 2026',
    'December 2027',
  ]);
  await expect(
    page.locator('.vc-popover-content').filter({ has: calendar }),
  ).not.toHaveClass(/enter-active/);

  await activate(calendar.locator('.vc-pane').nth(1).locator('.vc-next'));
  await expect(calendar.locator('.vc-title').nth(1)).toHaveText('January 2028');
  await activate(page.locator('#outside'));
  await expect(calendar).toHaveCount(0);
  await activate(trigger);
  await expect(calendar.locator('.vc-title')).toHaveText([
    'September 2026',
    'December 2027',
  ]);

  await activate(page.locator('#replace-opening-range'));
  await expect(calendar).toHaveCount(0);
  await activate(trigger);
  await expect(calendar.locator('.vc-title')).toHaveText([
    'June 2028',
    'March 2029',
  ]);
});

for (const input of ['bound', 'native']) {
  test(`moves the right pane when the ${input} input updates the range end`, async ({
    page,
    isMobile,
  }) => {
    const trigger = page.locator('#range-opening-trigger');
    if (isMobile) await trigger.tap();
    else await trigger.click();
    const calendar = page.locator('#range-opening-calendar');
    await expect(calendar.locator('.vc-title')).toHaveText([
      'September 2026',
      'December 2027',
    ]);

    await page
      .locator(
        input === 'bound' ? '#range-end-input' : '#range-native-end-input',
      )
      .fill(input === 'bound' ? '2028-03-15' : '15.03.28');

    await expect(calendar.locator('.vc-title')).toHaveText([
      'September 2026',
      'March 2028',
    ]);
    await expect(trigger).toHaveText('07.09.26 ~ 15.03.28');
    await expect(
      calendar.locator('.in-month.id-2028-03-15 .vc-highlight-bg-solid'),
    ).toBeVisible();
  });
}

test('moves the right pane from October to December when a combined input edits only the end month', async ({
  page,
}) => {
  const input = page.locator('#combined-range-input');
  const calendar = page.locator('#combined-range-calendar');
  await expect(input).toHaveValue('07.09.26 ~ 30.10.26');
  await input.focus();
  await expect(calendar.locator('.vc-title').nth(1)).toHaveText(
    /октябрь 2026/i,
  );

  await input.evaluate((element: HTMLInputElement) =>
    element.setSelectionRange(14, 16),
  );
  await input.pressSequentially('12');

  await expect(input).toHaveValue('07.09.26 ~ 30.12.26');
  await expect(calendar.locator('.vc-title').nth(0)).toHaveText(
    /сентябрь 2026/i,
  );
  await expect(calendar.locator('.vc-title').nth(1)).toHaveText(
    /декабрь 2026/i,
  );
  await expect(
    calendar.locator('.in-month.id-2026-12-30 .vc-highlight-bg-solid'),
  ).toBeVisible();
});

test('supports pointer and keyboard date selection', async ({ page }) => {
  const day = page.locator(
    '#interaction-calendar .id-2024-01-15 .vc-day-content',
  );

  await day.click();
  await expect(page.locator('#selected-date')).toHaveText('2024-01-15');

  await page
    .locator('#interaction-calendar .id-2024-01-16 .vc-day-content')
    .focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#selected-date')).toHaveText('2024-01-16');
});

test('applies layout custom properties without selector overrides', async ({
  page,
}) => {
  const calendar = page.locator('#variable-calendar');

  await expect(calendar.locator('.vc-day-content').first()).toHaveCSS(
    'width',
    '31px',
  );
  await expect(calendar.locator('.id-2023-12-31 .vc-day-content')).toHaveCSS(
    'opacity',
    '0.35',
  );
  await expect(calendar.locator('.vc-header').first()).toHaveCSS(
    'margin-top',
    '0px',
  );
  await expect(calendar.locator('.vc-pane').first()).toHaveCSS(
    'min-width',
    '220px',
  );
  await expect(calendar.locator('.vc-time-picker')).toHaveCSS(
    'flex-direction',
    'row',
  );
  await expect(
    calendar.locator('.vc-time-select-group .vc-base-icon'),
  ).toHaveCSS('display', 'none');
  await expect(
    calendar.locator('.vc-time-select-group select').first(),
  ).toHaveCSS('background-color', 'rgb(1, 2, 3)');
  await expect(
    calendar.locator('.vc-time-select-group select').first(),
  ).toHaveCSS('width', '22px');
});

test('displays dates from adjacent months in every monthly pane', async ({
  page,
}) => {
  const singlePane = page.locator('#interaction-calendar .vc-pane').first();
  const periodPanes = page.locator('#period-calendar .vc-pane');

  await expect(singlePane.locator('.id-2023-12-31 .vc-day-content')).toHaveText(
    '31',
  );
  await expect(singlePane.locator('.id-2023-12-31 .vc-day-content')).toHaveCSS(
    'opacity',
    '0.6',
  );
  await expect(singlePane.locator('.id-2024-02-01 .vc-day-content')).toHaveCSS(
    'opacity',
    '0.6',
  );

  await expect(
    periodPanes.nth(0).locator('.id-2023-12-31 .vc-day-content'),
  ).toHaveCSS('opacity', '0.6');
  await expect(
    periodPanes.nth(1).locator('.id-2024-01-28 .vc-day-content'),
  ).toHaveCSS('opacity', '0.6');
  await expect(
    periodPanes.nth(1).locator('.id-2024-03-01 .vc-day-content'),
  ).toHaveCSS('opacity', '0.6');
});

test('selects an adjacent month date without moving the visible page', async ({
  page,
}) => {
  const calendar = page.locator('#interaction-calendar');
  const adjacentDate = calendar.locator('.id-2023-12-31 .vc-day-content');

  await expect(adjacentDate).toHaveCSS('opacity', '0.6');
  await expect(adjacentDate).toHaveAttribute('tabindex', '-1');
  await adjacentDate.click();

  await expect(page.locator('#selected-date')).toHaveText('2023-12-31');
  await expect(calendar.locator('.vc-title')).toHaveText('January 2024');
});

test('supports a real touch tap in WebKit', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'webkit-touch');
  const day = page.locator(
    '#interaction-calendar .id-2024-01-17 .vc-day-content',
  );
  const box = await day.boundingBox();
  expect(box).not.toBeNull();

  await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2);

  await expect(page.locator('#selected-date')).toHaveText('2024-01-17');
});

test('renders a two-month period horizontally with per-pane controls', async ({
  page,
}) => {
  const calendar = page.locator('#period-calendar');
  const panes = calendar.locator('.vc-pane');

  await expect(panes).toHaveCount(2);
  const firstBox = await panes.nth(0).boundingBox();
  const secondBox = await panes.nth(1).boundingBox();
  expect(firstBox).not.toBeNull();
  expect(secondBox).not.toBeNull();
  expect(secondBox!.x).toBeGreaterThanOrEqual(firstBox!.x + firstBox!.width);
  await expect(panes.nth(0).locator('.vc-arrow')).toHaveCount(2);
  await expect(panes.nth(1).locator('.vc-arrow')).toHaveCount(2);
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('January 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('February 2024');

  await panes.nth(1).locator('.vc-next').click();
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('January 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('March 2024');

  await panes.nth(1).locator('.vc-title').click();
  await page.locator('.vc-nav-item[data-id="2024.06"]').click();
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('January 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('June 2024');

  await panes.nth(0).locator('.vc-title').click();
  await page.locator('.vc-nav-item[data-id="2024.08"]').click();
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('August 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('September 2024');

  await panes.nth(0).locator('.vc-title').click();
  await page.locator('.vc-nav-title').click();
  await page.locator('.vc-nav-item[data-id="2025"]').click();
  await page.locator('.vc-nav-item[data-id="2025.08"]').click();
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('August 2025');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('September 2025');

  await panes.nth(1).locator('.vc-title').click();
  await page.locator('.vc-nav-title').click();
  await page.locator('.vc-nav-item[data-id="2024"]').click();
  await page.locator('.vc-nav-item[data-id="2024.06"]').click();
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('May 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('June 2024');
});

test('keeps keyboard navigation inside the focused period pane', async ({
  page,
}) => {
  const panes = page.locator('#period-calendar .vc-pane');
  await panes.nth(1).locator('.in-month.id-2024-02-15 .vc-day-content').focus();
  await page.keyboard.press('PageUp');

  await expect(panes.nth(0).locator('.vc-title')).toHaveText('December 2023');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('January 2024');
  await expect(
    panes.nth(1).locator('.in-month.id-2024-01-15 .vc-day-content'),
  ).toBeFocused();

  await page.keyboard.press('PageDown');
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('December 2023');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('February 2024');
  await expect(
    panes.nth(1).locator('.in-month.id-2024-02-15 .vc-day-content'),
  ).toBeFocused();
});

test('routes a swipe to the pane where the gesture began', async ({ page }) => {
  const panes = page.locator('#period-calendar .vc-pane');
  const pointer = { pointerType: 'touch', isPrimary: true, screenY: 100 };
  await panes.nth(1).dispatchEvent('pointerdown', { ...pointer, screenX: 200 });
  await panes.nth(0).dispatchEvent('pointerup', { ...pointer, screenX: 50 });

  await expect(panes.nth(0).locator('.vc-title')).toHaveText('January 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('March 2024');
});

test('sorts a range selected in reverse click order across period panes', async ({
  page,
}) => {
  const panes = page.locator('#range-period-calendar .vc-pane');
  await panes.nth(1).locator('.vc-title').click();
  await page.locator('.vc-nav-item[data-id="2024.06"]').click();
  await panes.nth(1).locator('.in-month.id-2024-06-15 .vc-day-content').click();
  await panes.nth(0).locator('.in-month.id-2024-01-10 .vc-day-content').click();

  await expect(page.locator('#selected-range')).toHaveText(
    '2024-01-10 / 2024-06-15',
  );
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('January 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('June 2024');
  await expect(
    panes.nth(1).locator('.in-month.id-2024-06-15 .vc-highlight').last(),
  ).toBeVisible();
  await expect(
    panes.nth(0).locator('.in-month.id-2024-01-10 .vc-highlight').last(),
  ).toBeVisible();
});

test('animates panes separately and settles concurrent navigation calls', async ({
  page,
}) => {
  const calendar = page.locator('#animated-period-calendar');
  const panes = calendar.locator('.vc-pane-wrapper');
  await calendar.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const pane = document.querySelector(
      '#animated-period-calendar .vc-pane-wrapper:first-child .vc-pane',
    );
    (
      window as typeof window & { stationaryPane?: Element | null }
    ).stationaryPane = pane;
  });
  await panes.nth(1).locator('.vc-next').click();
  await expect(calendar.locator('[class*="-leave-active"]')).toHaveCount(0);
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('January 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('March 2024');
  expect(
    await page.evaluate(() => {
      const pane = document.querySelector(
        '#animated-period-calendar .vc-pane-wrapper:first-child .vc-pane',
      );
      return (
        pane ===
        (window as typeof window & { stationaryPane?: Element | null })
          .stationaryPane
      );
    }),
  ).toBe(true);
  await expect(calendar.locator('.vc-pane-container')).not.toHaveClass(
    /in-transition/,
  );

  await page.locator('#move-both-panes').click();
  await expect(page.locator('#moves-complete')).toHaveText('true');
  await expect(calendar.locator('[class*="-leave-active"]')).toHaveCount(0);
  await expect(panes.nth(0).locator('.vc-title')).toHaveText('February 2024');
  await expect(panes.nth(1).locator('.vc-title')).toHaveText('April 2024');
  await expect(calendar.locator('.vc-pane-container')).not.toHaveClass(
    /in-transition/,
  );
});

test('keeps trimmed period panes at the same week count', async ({ page }) => {
  const panes = page.locator('#balanced-period-calendar .vc-pane');

  await expect(panes).toHaveCount(2);
  await expect(panes.nth(0).locator('.vc-week')).toHaveCount(6);
  await expect(panes.nth(1).locator('.vc-week')).toHaveCount(6);

  const firstWeeksBox = await panes.nth(0).locator('.vc-weeks').boundingBox();
  const secondWeeksBox = await panes.nth(1).locator('.vc-weeks').boundingBox();
  expect(firstWeeksBox).not.toBeNull();
  expect(secondWeeksBox).not.toBeNull();
  expect(firstWeeksBox!.height).toBe(secondWeeksBox!.height);
});

test('keeps compact period headers inside their panes', async ({ page }) => {
  const panes = page.locator('#balanced-period-calendar .vc-pane');

  for (let index = 0; index < 2; index += 1) {
    const paneBox = await panes.nth(index).boundingBox();
    const headerBox = await panes
      .nth(index)
      .locator('.vc-header')
      .boundingBox();
    const prevBox = await panes.nth(index).locator('.vc-prev').boundingBox();
    const nextBox = await panes.nth(index).locator('.vc-next').boundingBox();

    expect(paneBox).not.toBeNull();
    expect(headerBox).not.toBeNull();
    expect(prevBox).not.toBeNull();
    expect(nextBox).not.toBeNull();
    expect(headerBox!.x).toBeGreaterThanOrEqual(paneBox!.x);
    expect(headerBox!.x + headerBox!.width).toBeLessThanOrEqual(
      paneBox!.x + paneBox!.width,
    );
    expect(prevBox!.x).toBeGreaterThanOrEqual(headerBox!.x);
    expect(nextBox!.x + nextBox!.width).toBeLessThanOrEqual(
      headerBox!.x + headerBox!.width,
    );
  }
});

test('honors explicit themes and reacts only in automatic mode', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('#explicit-light')).toHaveClass(/vc-light/);
  await expect(page.locator('#explicit-dark')).toHaveClass(/vc-dark/);
  await expect(page.locator('#automatic')).toHaveClass(/vc-dark/);

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('#automatic')).toHaveClass(/vc-light/);
  await expect(page.locator('#explicit-dark')).toHaveClass(/vc-dark/);
});

test('keeps theme state isolated between instances', async ({ page }) => {
  await expect(page.locator('#instance-light')).toHaveClass(/vc-light/);
  await expect(page.locator('#instance-dark')).toHaveClass(/vc-dark/);
});

test('uses the iframe document theme and cleans up on unmount', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const frame = page.frameLocator('#theme-frame');
  await expect(frame.locator('#iframe-calendar')).toHaveClass(/vc-light/);

  await frame.locator('#iframe-date-trigger').focus();
  const iframePopover = frame.locator(
    'body > .vc-popover-content-wrapper .vc-date-picker-content',
  );
  await expect(iframePopover).toBeVisible();
  await expect(
    page.locator('body > .vc-popover-content-wrapper .vc-date-picker-content'),
  ).toHaveCount(0);

  await page.locator('#unmount-frame').click();
  await expect(frame.locator('#iframe-calendar')).toHaveCount(0);
  await expect(iframePopover).toHaveCount(0);
});

test('closes popovers on outside pointer, Escape, focus loss, and trigger removal', async ({
  page,
}) => {
  await page.locator('#click-trigger').click();
  await expect(page.locator('#click-popover-content')).toBeVisible();
  await page.locator('#outside').click();
  await expect(page.locator('#click-popover-content')).toHaveCount(0);

  await page.locator('#click-trigger').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#click-popover-content')).toHaveCount(0);

  await page.locator('#focus-trigger').focus();
  await expect(page.locator('#focus-popover-content')).toBeVisible();
  await page.locator('#outside').focus();
  await expect(page.locator('#focus-popover-content')).toHaveCount(0);

  await page.locator('#click-trigger').click();
  await page.locator('#remove-click-trigger').click();
  await expect(page.locator('#click-popover-content')).toHaveCount(0);
});

test('teleports a date picker popover outside clipping ancestors and removes it on unmount', async ({
  page,
}) => {
  await page.locator('#teleport-trigger').focus();

  const teleportedPopover = page.locator(
    'body > .vc-popover-content-wrapper .vc-date-picker-content',
  );
  await expect(teleportedPopover).toBeVisible();
  await expect(
    page.locator('#teleport-clipping-parent .vc-popover-content-wrapper'),
  ).toHaveCount(0);

  await page.locator('#outside').click();
  await expect(teleportedPopover).toHaveCount(0);

  await page.locator('#teleport-trigger').focus();
  await expect(teleportedPopover).toBeVisible();

  await page.locator('#toggle-teleported-picker').click();

  await expect(teleportedPopover).toHaveCount(0);
});

test('removes media-query and popover listeners during unmount', async ({
  page,
}) => {
  const mediaBefore = await page.evaluate(() => window.__mediaListenerCount);
  await page.locator('#toggle-automatic').click();
  await expect
    .poll(() => page.evaluate(() => window.__mediaListenerCount))
    .toBe(mediaBefore - 1);

  const popoversBefore = await page.evaluate(
    () => window.__popoverListenerCount,
  );
  await page.locator('#toggle-lifecycle').click();
  await expect(page.locator('#lifecycle-calendar')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__popoverListenerCount))
    .toBe(popoversBefore + 10);
  await page.locator('#toggle-lifecycle').click();
  await expect
    .poll(() => page.evaluate(() => window.__popoverListenerCount))
    .toBe(popoversBefore);
});
