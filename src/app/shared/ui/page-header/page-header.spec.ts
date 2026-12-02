import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GoBack } from '../../../core/navigation/go-back';
import { PageHeader } from './page-header';

@Component({
  imports: [PageHeader],
  template: `<app-page-header
    heading="Find players"
    backLink="/search"
    [backLabel]="label"
    [kicker]="kicker"
  >
    <span class="extra">Under the title</span>
  </app-page-header>`,
})
class Host {
  label = 'Back to search';
  kicker = '';
}

describe('PageHeader', () => {
  let to: ReturnType<typeof vi.fn>;

  function render(setup: (host: Host) => void = () => undefined) {
    to = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: GoBack, useValue: { to } }] });
    const fixture = TestBed.createComponent(Host);
    setup(fixture.componentInstance);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { el, arrow: el.querySelector('a.icon-btn') as HTMLAnchorElement };
  }

  it('shows the title, the projected content and an arrow named for where it goes', () => {
    const { el, arrow } = render();
    expect(el.querySelector('h1')!.textContent).toBe('Find players');
    expect(el.querySelector('.extra')).not.toBeNull();
    expect(arrow.getAttribute('href')).toBe('/search');
    expect(arrow.getAttribute('aria-label')).toBe('Back to search');
  });

  it('shows the kicker only when there is one', () => {
    expect(render().el.querySelector('.kicker')).toBeNull();
    TestBed.resetTestingModule();
    const { el } = render((host) => (host.kicker = 'AI chat'));
    expect(el.querySelector('.kicker')!.textContent).toBe('AI chat');
  });

  it('goes back to its parent on a click, instead of following the link', () => {
    const { arrow } = render();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    arrow.dispatchEvent(click);
    expect(to).toHaveBeenCalledWith('/search');
    expect(click.defaultPrevented).toBe(true);
  });

  it('with backTo="previous", returns to the page you came from, the link being only the fallback', () => {
    const back = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: GoBack, useValue: { to: vi.fn(), back } }],
    });
    const fixture = TestBed.createComponent(PageHeader);
    fixture.componentRef.setInput('heading', 'Privacy');
    fixture.componentRef.setInput('backLink', '/');
    fixture.componentRef.setInput('backTo', 'previous');
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('a.icon-btn') as HTMLAnchorElement).dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
    );
    expect(back).toHaveBeenCalledWith('/');
  });

  it('lets a modifier or middle click open the parent the browser’s way', () => {
    const { arrow } = render();
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
      // Stops jsdom from "following" the link; the component must not have prevented it itself.
      arrow.addEventListener('click', (e) => e.preventDefault(), { once: true });
      arrow.dispatchEvent(click);
    }
    expect(to).not.toHaveBeenCalled();
  });
});
