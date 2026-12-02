import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { GoBack } from '../../../../core/navigation/go-back';
import { installDialogStandIn } from '../../../../../testing/dialog';
import { testProviders } from '../../../../../testing/test-env';
import { GuidePage } from './guide.page';

const settle = () => new Promise((resolve) => setTimeout(resolve));

async function render(query: Record<string, string>) {
  installDialogStandIn();
  TestBed.configureTestingModule({
    providers: testProviders({
      provide: ActivatedRoute,
      useValue: {
        snapshot: {
          paramMap: convertToParamMap({ gameId: '7', achievementId: '42' }),
          queryParamMap: convertToParamMap(query),
        },
      },
    }),
  });
  const fixture = TestBed.createComponent(GuidePage);
  fixture.detectChanges();
  TestBed.inject(HttpTestingController)
    .expectOne('/api/currentuser/assistant/usage')
    .flush({ usedToday: 2, dailyLimit: 20 });
  await settle();
  fixture.detectChanges();
  return fixture;
}

describe('GuidePage', () => {
  it('asks about spoilers first, then shows the answer and the follow-up line', async () => {
    const fixture = await render({
      name: 'Night Owl Run',
      game: 'Rogue Harbor',
      slug: 'rogue-harbor',
    });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Spoilers or no spoilers?');
    expect(el.querySelector('textarea')).toBeNull();

    ([...el.querySelectorAll('.option')][0] as HTMLButtonElement).click();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.params.get('spoilers') === 'false')
      .flush({
        status: 'READY',
        text: 'Try the **east** door.',
        grounded: true,
        sources: [],
        saved: true,
        createdAt: null,
      });
    await settle();
    fixture.detectChanges();

    expect(el.querySelector('app-guide-answer strong')!.textContent).toBe('east');
    expect(el.textContent).toContain('Is there anything else I can help with?');
    expect(el.querySelector('textarea')).not.toBeNull();
    expect(el.textContent).toContain('18 of 20 new answers left today');
  });

  it('keeps a hidden achievement’s name out of the title until spoilers are chosen', async () => {
    const fixture = await render({ name: 'Behind the Waterfall', hidden: '1' });
    expect(fixture.nativeElement.querySelector('h1').textContent).toBe('Hidden achievement');
  });

  it('returns to the game from the arrow and from “Not now”, or to the AI tab without a game', async () => {
    const fixture = await render({
      name: 'Behind the Waterfall',
      hidden: '1',
      slug: 'cult-of-the-lamb',
    });
    const to = vi.spyOn(TestBed.inject(GoBack), 'to').mockImplementation(() => undefined);
    const el = fixture.nativeElement as HTMLElement;

    (el.querySelector('app-page-header a') as HTMLAnchorElement).click();
    expect(to).toHaveBeenLastCalledWith('/games/cult-of-the-lamb');

    ([...el.querySelectorAll('.option')][0] as HTMLButtonElement).click();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.params.get('spoilers') === 'false')
      .flush({ status: 'SPOILER_CONSENT_REQUIRED', text: null, sources: [] });
    await settle();
    fixture.detectChanges();
    const notNow = [...el.querySelectorAll('.consent button')].find(
      (b) => b.textContent!.trim() === 'Not now',
    ) as HTMLButtonElement;
    notNow.click();
    expect(to).toHaveBeenCalledTimes(2);
    expect(to).toHaveBeenLastCalledWith('/games/cult-of-the-lamb');

    TestBed.resetTestingModule();
    const noGame = await render({ name: 'Night Owl Run' });
    const toAi = vi.spyOn(TestBed.inject(GoBack), 'to').mockImplementation(() => undefined);
    (noGame.nativeElement.querySelector('app-page-header a') as HTMLAnchorElement).click();
    expect(toAi).toHaveBeenCalledWith('/assistant');
  });

  it('allows 500 characters and puts a failed follow-up back in the box', async () => {
    const fixture = await render({ name: 'Night Owl Run', game: 'Rogue Harbor' });
    const el = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    ([...el.querySelectorAll('.option')][0] as HTMLButtonElement).click();
    http
      .expectOne((r) => r.url.endsWith('/guide'))
      .flush({
        status: 'READY',
        text: 'Steps',
        grounded: true,
        sources: [],
        saved: true,
        createdAt: null,
      });
    await settle();
    fixture.detectChanges();

    const box = el.querySelector('textarea')!;
    expect(box.getAttribute('maxlength')).toBe('500');
    box.value = 'Is it missable?';
    box.dispatchEvent(new Event('input'));
    el.querySelector('form.reply')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(box.value).toBe('');

    http
      .expectOne((r) => r.url.endsWith('/questions'))
      .flush(null, { status: 0, statusText: 'Unknown Error' });
    await settle();
    fixture.detectChanges();
    expect(box.value).toBe('Is it missable?');
    expect(el.querySelector('.question')).toBeNull();
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
  });
});
