import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { achievement, gameDetails } from '../fixtures';
import { IntegrationApp, startApp } from './integration-app';

const game = '/games/rogue-harbor';

function withGame(app: { gamePages: unknown[] }): void {
  (app as import('./fake-backend').FakeBackend).gamePages = [
    {
      details: gameDetails(),
      achievements: [
        achievement(1, { name: 'Night Owl Run' }),
        achievement(2, { name: 'Behind the Waterfall', hidden: true }),
      ],
    },
  ];
}

/**
 * Integration: back arrows and the phone's back agree. An arrow steps back when the page before is its parent,
 * and otherwise opens the parent in place of the page, so back never bounces between two pages
 * (game → AI guide → game → AI guide…).
 */
describe('Integration · Back', () => {
  let app: IntegrationApp;

  beforeEach(async () => {
    app = await startApp({ backend: withGame });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('returns from an achievement’s guide to the game, and the phone’s back then leaves the game', async () => {
    await app.visit('/assistant');
    await app.visit(game);
    await app.scrollThrough();
    await app.click('AI guide for Night Owl Run');
    expect(app.url).toMatch(/^\/assistant\/guide\/7\/1\?/);

    await app.click('Back');
    expect(app.url).toBe(game);
    await app.back();
    expect(app.url).toBe('/assistant');
  });

  it('“Not now” on a hidden achievement’s guide works the same way', async () => {
    await app.visit('/assistant');
    await app.visit(game);
    await app.scrollThrough();
    await app.click('AI guide for this hidden achievement');
    await app.click('No spoilers');
    expect(app.text()).toContain('even its name is a secret');
    await app.click('Not now');
    expect(app.url).toBe(game);
    await app.back();
    expect(app.url).toBe('/assistant');
  });

  it('opens the game in place of a guide reached from a link, so back can’t return to it', async () => {
    await app.visit('/assistant');
    await app.visit(
      '/assistant/guide/7/1?name=Night%20Owl%20Run&game=Rogue%20Harbor&slug=rogue-harbor',
    );
    await app.click('Back');
    expect(app.url).toBe(game);
    await app.back();
    expect(app.url).toBe('/assistant');
  });

  it('returns from a game’s chat to the AI tab without leaving the chat behind it', async () => {
    await app.visit(game);
    await app.visit('/assistant');
    await app.visit('/assistant/chat/7?game=Rogue%20Harbor');
    await app.click('Back');
    expect(app.url).toBe('/assistant');
    await app.back();
    expect(app.url).toBe(game);
  });
});
