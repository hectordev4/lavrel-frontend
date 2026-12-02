import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { GoBack } from './go-back';

@Component({ template: '' })
class Blank {}

describe('GoBack', () => {
  let harness: RouterTestingHarness;
  let back: ReturnType<typeof vi.spyOn>;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'games/:slug', component: Blank },
          { path: 'assistant', component: Blank },
          { path: 'assistant/guide/:id', component: Blank },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  async function arrive(...urls: string[]): Promise<void> {
    for (const url of urls) await harness.navigateByUrl(url);
    back = vi.spyOn(TestBed.inject(Location), 'back');
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
  }

  it('steps back in history when the page before is the parent', async () => {
    await arrive('/games/cult-of-the-lamb', '/assistant/guide/1');
    TestBed.inject(GoBack).to('/games/cult-of-the-lamb');
    expect(back).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('ignores the query, the fragment and a trailing slash when comparing', async () => {
    await arrive('/games/cult-of-the-lamb?tab=all#top', '/assistant/guide/1');
    TestBed.inject(GoBack).to('/games/cult-of-the-lamb/');
    expect(back).toHaveBeenCalledOnce();
  });

  it('opens the parent in place of the page when it was the first one opened', async () => {
    await arrive('/assistant/guide/1');
    TestBed.inject(GoBack).to('/games/cult-of-the-lamb');
    expect(back).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/games/cult-of-the-lamb', { replaceUrl: true });
  });

  it('opens the parent in place of the page when you came from somewhere else', async () => {
    await arrive('/games/hades', '/assistant/guide/1');
    TestBed.inject(GoBack).to('/games/cult-of-the-lamb');
    expect(back).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/games/cult-of-the-lamb', { replaceUrl: true });
  });

  describe('back, for pages opened from several places', () => {
    it('steps back to whatever page came before', async () => {
      await arrive('/games/hades', '/assistant/guide/1');
      TestBed.inject(GoBack).back('/');
      expect(back).toHaveBeenCalledOnce();
      expect(navigate).not.toHaveBeenCalled();
    });

    it('opens the fallback in place of the page when it was the first one opened', async () => {
      await arrive('/assistant/guide/1');
      TestBed.inject(GoBack).back('/assistant');
      expect(back).not.toHaveBeenCalled();
      expect(navigate).toHaveBeenCalledWith('/assistant', { replaceUrl: true });
    });
  });

  it('leaves no copy of the page behind the parent', async () => {
    await arrive('/assistant', '/assistant/guide/1');
    navigate.mockRestore();
    TestBed.inject(GoBack).to('/games/cult-of-the-lamb');
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/games/cult-of-the-lamb');
    expect(TestBed.inject(Location).path()).toBe('/games/cult-of-the-lamb');
  });
});
