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
  const choice = page.getByRole('group', { name: 'Where the people live' });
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
  // A saved game holds its state, so this tribe stays as it is when the rules change.
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/strengths-and-dangers.json', 'utf8'));
  await page.goto('/');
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

test('Given a tribe I have governed, when I start a new game, then the first tribe is kept and I can carry on with it', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The eldest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByRole('button', { name: 'End spring' }).click();
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start a new tribe' }).click();
  const saved = page.getByRole('list', { name: 'Saved games' });
  await expect(saved.getByRole('listitem')).toHaveCount(1);
  await expect(saved).toContainText('Tribe 42');
  await expect(saved).toContainText('The eldest rules');
  await shot(page, '14-saved-games-start');
  // Govern a second tribe: both are now kept.
  await page.getByLabel('Tribe number').fill('7');
  await page.getByRole('button', { name: 'Meet this tribe' }).click();
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByText('Replay and saved games').click();
  await expect(saved.getByRole('listitem')).toHaveCount(2);
  await expect(saved.getByRole('listitem').filter({ hasText: 'Tribe 7' })).toContainText('Playing now');
  await shot(page, '15-saved-games');
  await saved.getByRole('listitem').filter({ hasText: 'Tribe 42' }).getByRole('button', { name: 'Carry on' }).click();
  await expect(page.getByRole('button', { name: 'End summer' })).toBeVisible();
  await expect(page.locator('.brand')).toContainText('The eldest rules');
  // A refresh comes back to the tribe being played, not the other one.
  await page.reload();
  await expect(page.getByRole('button', { name: 'End summer' })).toBeVisible();
  await expect(page.locator('.brand')).toContainText('The eldest rules');
});

test('Given saved games, when I delete one and confirm, then it is gone and the others stay', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The eldest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start a new tribe' }).click();
  await page.getByLabel('Tribe number').fill('7');
  await page.getByRole('button', { name: 'Meet this tribe' }).click();
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByText('Replay and saved games').click();
  const saved = page.getByRole('list', { name: 'Saved games' });
  const first = saved.getByRole('listitem').filter({ hasText: 'Tribe 42' });
  await first.getByRole('button', { name: /^Delete/ }).click();
  await first.getByRole('button', { name: 'Keep' }).click();
  await expect(saved.getByRole('listitem')).toHaveCount(2);
  await first.getByRole('button', { name: /^Delete/ }).click();
  await first.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(saved.getByRole('listitem')).toHaveCount(1);
  await expect(saved).toContainText('Tribe 7');
  await page.reload();
  await expect(page.locator('.brand')).toContainText('A natural leader');
});

test('Given a game saved under older rules, when I come back to it, then it is exactly as I left it and I am told the rules changed', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'The eldest rules' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByRole('button', { name: 'End spring' }).click();
  await page.getByRole('button', { name: 'Carry on' }).click();
  // Make the stored game differ from what replaying its decisions gives, as a change of rules would.
  await page.evaluate(() => {
    const id = localStorage.getItem('mockracy.current')!;
    const save = JSON.parse(localStorage.getItem(`mockracy.save.${id}`)!);
    save.state.food = 4321;
    localStorage.setItem(`mockracy.save.${id}`, JSON.stringify(save));
  });
  await page.reload();
  await expect(page.locator('.stat').filter({ hasText: 'Food stored' }).locator('.stat-value')).toHaveText('4321');
  await expect(page.getByRole('status').filter({ hasText: 'The rules of the game have changed' })).toBeVisible();
  await shot(page, '16-rules-changed');
  await page.getByRole('button', { name: 'Understood' }).click();
  await page.getByRole('button', { name: 'End summer' }).click();
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'End autumn' })).toBeVisible();
  await expect(page.getByText('The rules of the game have changed')).toHaveCount(0);
  await page.getByText('Replay and saved games').click();
  await expect(page.locator('.replay-body')).toContainText('were made under earlier rules');
});

test('Given a tribe that wants something, when it asks and I do it, then I am told what was at stake and that the tribe was heard', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  const asks = page.getByLabel('The tribe asks', { exact: true });
  for (let i = 0; i < 12 && !(await asks.isVisible()); i++) {
    const choice = page.locator('.choice:not([disabled])').first();
    if (await choice.isVisible()) await choice.click();
    const carryOn = page.getByRole('button', { name: 'Carry on' });
    if (await carryOn.isVisible()) await carryOn.click();
    const end = page.locator('.end-turn');
    if (await end.isEnabled()) await end.click();
  }
  const choice = page.locator('.choice:not([disabled])').first();
  if (await choice.isVisible()) await choice.click();
  await expect(page.getByRole('dialog')).toContainText('What the people ask');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await expect(asks).toContainText('Storytelling nights');
  await expect(asks).toContainText('If you do it');
  await expect(asks).toContainText('4 seasons left');
  await page.getByRole('tab', { name: /Belief and custom/ }).click();
  await expect(page.locator('[data-policy="storytelling"]')).toContainText('The tribe asks');
  await shot(page, '14-tribe-asks');
  await asks.getByRole('button', { name: /^Enact for \d+ authority$/ }).click();
  await expect(asks).toHaveCount(0);
  await expect(page.locator('.report')).toContainText('People saw that they had been heard');
});

test('Given a village of several hundred, when I open it, then everyone is still shown and the goal is a town', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/village-large.json', 'utf8'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The village', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Growing into a town' })).toBeVisible();
  const people = await page.locator('.field .dot').count();
  expect(people).toBeGreaterThan(400);
  await expect(page.getByRole('img', { name: `${people} of 500 people` })).toBeVisible();
  await shot(page, '16-village-large');
  // The village can be governed like the tribe it was.
  await page.locator('.field .dot').first().click();
  await expect(page.locator('.person')).toBeVisible();
  await page.getByRole('button', { name: /^End (spring|summer|autumn|winter)$/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('Given a game that ended at 150 people under the old rules, when I open it, then it carries on as a village that must choose its government', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/finished-under-old-rules.json', 'utf8'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The tribe has become a village' })).toBeVisible();
  await expect(page.locator('.gov')).toHaveCount(3);
  await page.locator('[data-form="council"]').getByRole('button', { name: 'Govern this way' }).click();
  await expect(page.getByRole('heading', { name: 'The village', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^End (spring|summer|autumn|winter)$/ })).toBeEnabled();
  await shot(page, '17-carried-on');
});

test('Given a tribe that has just become a village, when I am asked how it is governed, then I see what each clan wants and my choice takes hold', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/village-choice.json', 'utf8'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The tribe has become a village' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What the tribe became' })).toBeVisible();
  // Three forms, one of them what most people look for, and every clan wanting one of them.
  await expect(page.locator('.gov')).toHaveCount(3);
  await expect(page.locator('.gov-welcome')).toHaveCount(1);
  await expect(page.locator('.gov-welcome')).toContainText('What most people look for');
  expect(await page.locator('.clan-chips li').count()).toBeGreaterThanOrEqual(4);
  for (const form of ['chief', 'council', 'giver']) await expect(page.locator(`[data-form="${form}"]`)).toContainText('Would lead first');
  await shot(page, '20-village-choice');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, '20-village-choice-narrow');
  await page.setViewportSize({ width: 1280, height: 720 });
  // Choosing against most people's wishes is allowed, and is told.
  const other = page.locator('.gov:not(.gov-welcome)').first();
  const name = await other.getByRole('heading').textContent();
  await other.getByRole('button', { name: 'Govern this way' }).click();
  await expect(page.locator('.brand')).toContainText(name!);
  await expect(page.getByLabel('Authority', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: /^End (spring|summer|autumn|winter)$/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await shot(page, '21-village-governed');
});

test('Given a village, when I look at its clans, then I see who they are and can pick one out among the people', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/village-large.json', 'utf8'));
  await page.goto('/');
  const clans = page.getByLabel('The clans', { exact: true });
  await expect(clans.getByRole('heading', { name: 'The clans' })).toBeVisible();
  const rows = clans.locator('tbody tr');
  expect(await rows.count()).toBeGreaterThanOrEqual(4);
  await expect(clans).toContainText('The leader’s clan');
  // The people are gathered under their clans.
  const first = await rows.first().getByRole('button').first().textContent();
  await expect(page.getByRole('region', { name: first! })).toBeVisible();
  // Picking a clan fades everyone else and says how it stands.
  await rows.first().getByRole('button').first().click();
  await expect(clans.locator('.clan-detail')).toContainText('What it holds against your government');
  await expect(clans.locator('.clan-detail')).toContainText('How it stands with the other clans');
  expect(await page.locator('.dot-faded').count()).toBeGreaterThan(100);
  await shot(page, '18-clans');
  // A person's card says whose kin they are.
  await page.locator('.dot:not(.dot-faded)').first().click();
  await expect(page.locator('.person')).toContainText(first!);
});

test('Given a village, when I shade it by wealth and open property, then I see who holds what and the choices a village has', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/village-large.json', 'utf8'));
  await page.goto('/');
  await page.getByLabel('Shade by').selectOption('wealth');
  await expect(page.locator('.legend')).toContainText('Twice the average or more');
  await expect(page.getByRole('button', { name: 'Rich and poor' }).first()).toBeVisible();
  await page.getByRole('tab', { name: /Sharing and property/ }).click();
  // One way of holding land and one of inheriting is always in force.
  await expect(page.getByRole('group', { name: 'Who holds the land' })).toContainText('In force');
  await expect(page.getByRole('group', { name: 'Who holds the land' }).locator('[data-policy]')).toHaveCount(3);
  await expect(page.getByRole('group', { name: 'Who inherits' })).toContainText('In force');
  await expect(page.getByRole('group', { name: 'Who inherits' }).locator('[data-policy]')).toHaveCount(4);
  await shot(page, '19-wealth');
  await page.locator('.field .dot-adult').first().click();
  await expect(page.locator('.person')).toContainText('Holds in goods and stored food');
});

test('Given a tribe, when I open property, then land and inheritance are not offered', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  await page.getByRole('tab', { name: /Sharing and property/ }).click();
  await expect(page.locator('[data-policy="communal_pot"]')).toBeVisible();
  await expect(page.locator('[data-policy="household_land"]')).toHaveCount(0);
  await expect(page.getByLabel('Shade by').locator('option[value="wealth"]')).toHaveCount(0);
});

test('Given a village where a clan has asked for something, when I look, then I see what the clan and the village each want and the ways of clans', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/clan-asks.json', 'utf8'));
  await page.goto('/');
  const asks = page.getByLabel('A clan asks', { exact: true });
  await expect(asks).toBeVisible();
  await expect(asks.getByRole('heading')).toContainText('kin ask');
  await expect(asks).toContainText('speaks for the clan');
  await expect(asks).toContainText('In the village as a whole');
  await expect(asks).toContainText('The clan’s grievance falls by 8');
  await expect(asks).toContainText('The clan’s grievance rises by 12');
  await shot(page, '22-clan-asks');
  // The ways of clans have a place of their own among the policies.
  await page.getByRole('tab', { name: /^Clans/ }).click();
  await expect(page.getByRole('group', { name: 'How descent is counted' })).toContainText('In force');
  await expect(page.getByRole('group', { name: 'Whom people may marry' }).locator('[data-policy]')).toHaveCount(3);
  await expect(page.locator('[data-policy="feast_of_clans"]')).toBeVisible();
  await shot(page, '23-clan-policies');
});

test('Given a tribe, when I look at the policies, then the ways of clans are not among them', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  await expect(page.getByRole('tab', { name: /^Belonging/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: /^Clans/ })).toHaveCount(0);
});

test('Given a village that keeps specialists, when I look, then I see who they are and what the village gets for them', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/village-crafts.json', 'utf8'));
  await page.goto('/');
  const crafts = page.getByLabel('Specialists', { exact: true });
  await expect(crafts).toContainText('The stores would carry');
  await expect(crafts).toContainText('toolmaker');
  await expect(crafts).toContainText('skill');
  await shot(page, '24-specialists');
  await crafts.getByRole('button').first().click();
  await expect(page.locator('.person')).toContainText(/Toolmaker|Potter|Healer|Trader/i);
  await page.getByRole('tab', { name: /^Crafts/ }).click();
  await expect(page.locator('[data-policy="full_time_crafters"]')).toContainText('In force');
});

test('Given a village, when I look at its neighbours and name one a friend, then each is shown by name and the change takes hold', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/village-new.json', 'utf8'));
  await page.goto('/');
  const panel = page.getByLabel('The neighbours', { exact: true });
  await expect(panel.getByRole('heading', { name: 'The neighbours' })).toBeVisible();
  const rows = panel.locator('.neighbour');
  expect(await rows.count()).toBeGreaterThanOrEqual(2);
  await expect(rows.first()).toContainText('against you, settling towards');
  await expect(rows.first()).toContainText(/people to your \d+/);
  await shot(page, '25-neighbours');
  // Whichever neighbour can be befriended is, and the panel says so afterwards.
  const friend = panel.getByRole('button', { name: 'Friend' }).and(page.locator(':enabled:not(.on)')).first();
  if (await friend.count()) {
    await friend.click();
    await expect(panel.locator('button.on', { hasText: 'Friend' })).toHaveCount(1);
    await expect(page.locator('.report')).toContainText('as friends');
  }
});

test('Given a tribe, when I look for the neighbours, then there is no panel for them', async ({ page }) => {
  await page.getByRole('article').filter({ hasText: 'A natural leader' }).getByRole('button', { name: 'Govern this way' }).click();
  await expect(page.getByRole('heading', { name: 'The tribe', exact: true })).toBeVisible();
  await expect(page.getByLabel('The neighbours', { exact: true })).toHaveCount(0);
});

test('Given a large village on a narrow screen, when I look, then clans, neighbours and specialists fit the width', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), readFileSync('tests/fixtures/village-crafts.json', 'utf8'));
  await page.goto('/');
  await expect(page.getByLabel('The neighbours', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Specialists', { exact: true })).toBeVisible();
  // Nothing is wider than the screen: the page does not scroll sideways.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await shot(page, '26-village-narrow');
});

test('Given a village that has become a town, when I look, then the game says so and offers a new one', async ({ page }) => {
  const { readFileSync } = await import('node:fs');
  const game = JSON.parse(readFileSync('docs/walkthroughs/village-council.json', 'utf8'));
  await page.evaluate((t) => localStorage.setItem('mockracy.playthrough', t), JSON.stringify(game));
  await page.goto('/');
  await expect(page.getByText(/has become a town/i).first()).toBeVisible({ timeout: 60000 });
});
