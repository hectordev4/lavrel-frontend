import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthSession } from '../../../../core/auth/auth-session';
import { installDialogStandIn } from '../../../../../testing/dialog';
import { MyAccount } from '../../data-access/my-account';
import { AccountEnd } from './account-end';

describe('AccountEnd', () => {
  let signOut: ReturnType<typeof vi.fn>;
  let deleteAccount: ReturnType<typeof vi.fn>;

  function render() {
    installDialogStandIn();
    signOut = vi.fn().mockResolvedValue(undefined);
    deleteAccount = vi.fn().mockResolvedValue(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthSession, useValue: { signOut } },
        { provide: MyAccount, useValue: { deleteAccount } },
      ],
    });
    const fixture = TestBed.createComponent(AccountEnd);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function confirmWith(el: HTMLElement, fixture: { detectChanges(): void }, text: string): void {
    (el.querySelector('.link-btn.danger') as HTMLButtonElement).click();
    fixture.detectChanges();
    (el.querySelector('form input') as HTMLInputElement).value = text;
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
  }

  it('opens Privacy and your data above Sign out, styled like it', () => {
    const { el } = render();
    const buttons = [...el.querySelectorAll('section.end > .btn')];
    expect(buttons.map((b) => b.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      'Privacy and your dataWhat’s kept and how to delete it',
      'Sign out',
    ]);
    expect(buttons[0].classList).toContain('btn-secondary');
    expect(buttons[0].getAttribute('href')).toBe('/privacy');
  });

  it('signs out', () => {
    const { el } = render();
    (el.querySelector('section.end button.btn') as HTMLButtonElement).click();
    expect(signOut).toHaveBeenCalledOnce();
  });

  it('links the delete sheet to what gets deleted', () => {
    const { el, fixture } = render();
    (el.querySelector('.link-btn.danger') as HTMLButtonElement).click();
    fixture.detectChanges();
    const link = [...el.querySelectorAll('.note a')].find(
      (a) => a.textContent === 'What gets deleted',
    )!;
    expect(link.getAttribute('href')).toBe('/privacy#delete-account');
  });

  it('deletes only after DELETE is typed in capitals', async () => {
    const { el, fixture } = render();
    confirmWith(el, fixture, 'delete');
    fixture.detectChanges();
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Type DELETE in capitals');

    confirmWith(el, fixture, 'DELETE');
    await fixture.whenStable();
    expect(deleteAccount).toHaveBeenCalledOnce();
  });

  it('shows why a deletion failed', async () => {
    const { el, fixture } = render();
    deleteAccount.mockResolvedValue('Something went wrong. Please try again.');
    confirmWith(el, fixture, 'DELETE');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Something went wrong');
  });
});
