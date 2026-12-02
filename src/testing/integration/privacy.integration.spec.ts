import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IntegrationApp, startApp } from './integration-app';

/**
 * Integration: the privacy page across the real routes. Anyone can open it, signed in or not; its back arrow
 * returns wherever you came from; and /privacy#delete-account, the address Google Play links to, opens on its own.
 */
describe('Integration · Privacy', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('opens from Welcome without an account, asks the API nothing, and goes back to Welcome', async () => {
    const app = await startApp({ user: null });
    await app.visit('/');
    expect(app.url).toBe('/welcome');

    await app.click('Privacy');
    expect(app.url).toBe('/privacy');
    expect(app.el.querySelector('h1')!.textContent).toBe('Privacy');
    expect(app.text()).toContain('Nobody sees your profile until you make it public.');
    expect(app.has('Go to Profile')).toBe(false);
    expect(app.backend.requests).toEqual([]);

    await app.click('Back');
    expect(app.url).toBe('/welcome');
  });

  it('opens from Profile for a member, links back to Profile from the delete section, and the arrow returns there', async () => {
    const app = await startApp();
    await app.visit('/home');
    await app.visit('/profile');
    await app.click('Privacy and your data');
    expect(app.url).toBe('/privacy');
    expect(app.has('Go to Profile')).toBe(true);

    await app.click('Back');
    expect(app.url).toBe('/profile');
    await app.back();
    expect(app.url).toBe('/home');
  });

  it('opens on the delete section from the address Google Play links to, and back from there can’t return to it', async () => {
    const app = await startApp({ user: null });
    await app.visit('/privacy#delete-account');
    expect(app.url).toBe('/privacy#delete-account');
    expect(app.el.querySelector('#delete-account h2')!.textContent).toBe('Delete your account');

    await app.click('Back');
    expect(app.url).toBe('/welcome');
    await app.back();
    expect(app.url).toBe('/welcome');
  });
});
