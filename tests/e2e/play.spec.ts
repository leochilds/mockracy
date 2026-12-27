import { expect, test } from '@playwright/test';

const shots = process.env.SHOTS;
const shot = async (page: import('@playwright/test').Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await page.getByLabel('Tribe number').fill('42');
  await page.getByRole('button', { name: 'Meet this tribe' }).click();
});

test('Given a new tribe, when I choose a form of governance, then I see the dashboard', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Who governs?' })).toBeVisible();
  await shot(page, '1-start');
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  await expect(page.getByRole('heading', { name: 'The tribe', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'End spring' })).toBeEnabled();
  await shot(page, '2-dashboard');
});

test('Given enough authority, when I enact a policy, then it is in force and authority is spent', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByRole('tab', { name: /Belief and custom/ }).click();
  await page.getByRole('button', { name: /Storytelling nights/ }).click();
  await page.getByRole('button', { name: /^Enact for \d+ authority$/ }).click();
  await expect(page.locator('[data-policy="storytelling"]')).toContainText('In force');
  await expect(page.locator('.stat').filter({ hasText: 'Authority' }).locator('.stat-value')).not.toHaveText('6');
  await expect(page.locator('.consent')).toContainText('adult members want this gone');
  await expect(page.getByLabel('Authority', { exact: true })).toContainText('keeping it in force costs nothing');
  await expect(page.locator('.sources li').first()).toBeVisible();
  await shot(page, '3-policy');
});

test('Given a tribe, when I end seasons, then time passes and a report appears', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The eldest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  for (let i = 0; i < 12; i++) {
    const choice = page.locator('.choice:not([disabled])').first();
    if (await choice.isVisible()) {
      if (i > 3) await shot(page, '4-event');
      await choice.click();
    }
    const carryOn = page.getByRole('button', { name: 'Carry on' });
    if (await carryOn.isVisible()) await carryOn.click();
    const end = page.locator('.end-turn');
    if (await end.isEnabled()) await end.click();
  }
  const choice = page.locator('.choice:not([disabled])').first();
  if (await choice.isVisible()) await choice.click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: /What happened in/ })).toBeVisible();
  await expect(page.locator('.modal-report .fact').first()).toBeVisible();
  await expect(page.locator('.modal-report .chip').first()).toBeVisible();
  await shot(page, '5-report');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'See what happened' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('.dot-adult').first().click();
  await expect(page.locator('.person .radar svg')).toBeVisible();
  await page.getByLabel('Shade by').selectOption('aggression');
  await shot(page, '6-person');
});

test('Given a game in progress, when I reload the page, then the same game is restored', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The eldest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.locator('.end-turn').click();
  await page.getByRole('button', { name: 'Carry on' }).click();
  const before = await page.evaluate(() => JSON.stringify((window as any).mockracy.state));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'The tribe', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const after = await page.evaluate(() => JSON.stringify((window as any).mockracy.state));
  expect(after).toBe(before);
});

test('Given a playthrough, when I look back, then I see an earlier point and cannot change it', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The eldest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.locator('.end-turn').click();
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.getByText('Replay and saved games').click();
  await page.getByLabel('Step through the playthrough').fill('1');
  await expect(page.getByText('You are looking back at decision 1')).toBeVisible();
  await expect(page.locator('.end-turn')).toBeDisabled();
  await page.getByRole('button', { name: 'Return to now' }).click();
  await expect(page.locator('.end-turn')).toBeEnabled();
});

test('Given a society, when I select parts of its picture, then I see the links and the people involved', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The strongest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  await expect(page.getByRole('heading', { name: 'The state of society' })).toBeVisible();
  await page.getByRole('button', { name: /^Violence/ }).click();
  await expect(page.locator('.web-detail')).toContainText('What pushes on it');
  await expect(page.locator('.web-detail')).toContainText('Aggressive people start fights');
  await shot(page, '7-situation');
  await page.locator('.web-detail').getByRole('button', { name: 'Aggression', exact: true }).click();
  await expect(page.getByLabel('Shade by')).toHaveValue('aggression');
  await page.getByRole('tab', { name: /Law/ }).click();
  await page.getByRole('button', { name: /Taboo on violence/ }).click();
  await expect(page.locator('[data-policy="violence_taboo"] .link-list')).toContainText('Violence');
  await page.getByRole('button', { name: 'Enact for' }).click();
  await page.getByRole('button', { name: 'Show it in the picture of society' }).click();
  await expect(page.locator('.web-detail')).toContainText('adults like it');
  await expect(page.locator('.legend')).toContainText('Strongly against');
  await shot(page, '8-policy');
});

test('Given policies that exclude each other, when I open the choice, then the options sit on one line with the cost of changing', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The eldest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByRole('tab', { name: /Settlement/ }).click();
  const choice = page.getByRole('group', { name: 'Where the tribe lives' });
  await expect(choice.locator('[data-policy="roaming"]')).toContainText('In force');
  await expect(choice.locator('[data-policy="seasonal_camps"]')).toContainText(/\d+ authority/);
  await expect(choice.locator('[data-policy="permanent_settlement"]')).toContainText(/\d+ authority/);
  await choice.locator('[data-policy="seasonal_camps"]').click();
  await expect(page.locator('.consent')).toContainText('adult members want this change');
  await expect(page.getByRole('button', { name: /Change from roaming for \d+ authority/ })).toBeVisible();
  await shot(page, '9-options');
});

test('Given a game in progress, when I ask for a new game and confirm, then I am choosing a form of governance for a new tribe', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByRole('button', { name: 'End spring' }).click();
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await expect(page.getByRole('button', { name: 'End summer' })).toBeVisible();
  await page.getByRole('button', { name: 'New game' }).click();
  await shot(page, '9-new-game');
  await page.getByRole('button', { name: 'Start a new tribe' }).click();
  await expect(page.getByRole('heading', { name: 'Who governs?' })).toBeVisible();
});

test('Given a tribe, when I open Belonging, then who can be owned and how strangers become members are each one line of options', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The strongest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByRole('tab', { name: /Belonging/ }).click();
  await expect(page.getByRole('group', { name: 'Who can be owned' }).locator('[data-policy="no_slaves"]')).toContainText('In force');
  await expect(page.getByRole('group', { name: 'How strangers become members' }).locator('[data-policy="joiners_are_members"]')).toContainText('In force');
  await expect(page.getByRole('button', { name: /Enemies made/ })).toBeVisible();
});

test('Given a tribe that keeps slaves, when I look at it, then slaves are counted and marked apart from members', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  const saved = JSON.parse(readFileSync('docs/walkthroughs/strongest.json', 'utf8'));
  // Stop partway through the walkthrough, at the end of a season.
  let seasons = 0;
  const upTo = saved.actions.findIndex((a: { type: string }) => a.type === 'EndQuarter' && ++seasons === 60);
  const text = JSON.stringify({ game: 'mockracy', version: 1, seed: saved.seed, actions: saved.actions.slice(0, upTo) });
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), text);
  await page.goto('/');
  await expect(page.locator('.stat').filter({ hasText: 'People' })).toContainText(/\d+ slaves?/);
  await expect(page.locator('.dot-slave').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Slaves restless/ })).toBeVisible();
  await shot(page, '10-slaves');
});

const loadWalkthrough = async (page: import('@playwright/test').Page, form: string, upToSeason: number) => {
  const { readFileSync } = await import('node:fs');
  const saved = JSON.parse(readFileSync(`docs/walkthroughs/${form}.json`, 'utf8'));
  let seasons = 0;
  const upTo = saved.actions.findIndex((a: { type: string }) => a.type === 'EndQuarter' && ++seasons === upToSeason);
  const text = JSON.stringify({ game: 'mockracy', version: 1, seed: saved.seed, actions: saved.actions.slice(0, upTo + 1) });
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), text);
  await page.goto('/');
  const carryOn = page.getByRole('button', { name: 'Carry on' });
  if (await carryOn.isVisible().catch(() => false)) await carryOn.click();
};

test('Given a tribe with strengths and dangers, when I look at the picture of society, then each is marked as a strength or a danger and explains itself', async ({ page }) => {
  await loadWalkthrough(page, 'elder', 10);
  await expect(page.getByRole('button', { name: 'Open minds, Strength', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Warriors without a cause, Danger', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Makers, Strength within reach', exact: true })).toBeVisible();
  await expect(page.locator('.watch')).toContainText('Makers is within reach');
  await shot(page, '11-strengths-and-dangers');
  await page.getByRole('button', { name: 'Open minds, Strength', exact: true }).click();
  await expect(page.locator('.web-detail')).toContainText('It lasts while all of this is true');
  await expect(page.locator('.web-detail')).toContainText('Curiosity is');
  await shot(page, '12-strength-detail');
  await page.getByRole('button', { name: 'Makers, Strength within reach', exact: true }).click();
  await expect(page.locator('.web-detail')).toContainText('Not yet');
  await loadWalkthrough(page, 'elder', 40);
  await shot(page, '13-many');
});
