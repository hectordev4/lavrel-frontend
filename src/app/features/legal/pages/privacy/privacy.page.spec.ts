import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { AuthStore } from '../../../../core/auth/auth.store';
import { GoBack } from '../../../../core/navigation/go-back';
import { fakeAuthProvider } from '../../../../../testing/auth-testing';
import { memberUser, testProviders, unverifiedUser } from '../../../../../testing/test-env';
import { PRIVACY_POLICY, PRIVACY_SECTIONS } from '../../privacy-policy';
import { PrivacyPage } from './privacy.page';

describe('PrivacyPage', () => {
  function render(user: ReturnType<typeof memberUser> | null = null) {
    TestBed.configureTestingModule({
      providers: [...testProviders(fakeAuthProvider), provideRouter([])],
    });
    TestBed.inject(AuthStore).set(user);
    const fixture = TestBed.createComponent(PrivacyPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('has every section of its index, with the id its links use', () => {
    const el = render();
    const index = [...el.querySelectorAll('.toc button')].map((b) => b.textContent!.trim());
    expect(index).toEqual(PRIVACY_SECTIONS.map((s) => s.label));
    for (const { id } of PRIVACY_SECTIONS) expect(el.querySelector(`section#${id}`)).not.toBeNull();
  });

  it('states the policy’s date, contact, deletion deadline and minimum age', () => {
    const el = render();
    expect(el.querySelector('.updated')!.textContent).toContain('Last updated 4 December 2026');
    const mail = el.querySelector('#delete-account a[href^="mailto:"]') as HTMLAnchorElement;
    expect(mail.getAttribute('href')).toBe(`mailto:${PRIVACY_POLICY.contact}`);
    expect(el.querySelector('#delete-account')!.textContent).toContain(
      `within ${PRIVACY_POLICY.deletionDays} days`,
    );
    expect(el.querySelector('#rights')!.textContent).toContain(
      `for people ${PRIVACY_POLICY.minimumAge} and over`,
    );
  });

  it('tells how to delete the account, what goes with it and what stays', () => {
    const text = render().querySelector('#delete-account')!.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Choose Delete account and type DELETE.');
    expect(text).toContain('your data in Lavrel and your sign-in');
    expect(text).toContain('Saved AI guides stay');
    expect(text).toContain('Profile → Platforms → Unlink Steam');
  });

  it('links to Profile from the delete section only for a signed-in member', () => {
    expect(render().querySelector('#delete-account a[href="/profile"]')).toBeNull();
    TestBed.resetTestingModule();
    expect(render(unverifiedUser()).querySelector('#delete-account a[href="/profile"]')).toBeNull();
    TestBed.resetTestingModule();
    expect(
      render(memberUser()).querySelector('#delete-account a[href="/profile"]')!.textContent,
    ).toContain('Go to Profile');
  });

  it('scrolls to a section from the index without changing the address', () => {
    const el = render();
    const target = el.querySelector('#delete-account') as HTMLElement;
    const scroll = vi.fn();
    target.scrollIntoView = scroll;
    const indexEntry = [...el.querySelectorAll('.toc button')].find(
      (b) => b.textContent!.trim() === 'Delete your account',
    ) as HTMLButtonElement;
    // jump() finds the section in the document, so the page has to be in it.
    document.body.appendChild(el);
    indexEntry.click();
    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    el.remove();
  });

  it('opens on the section its address names, once the page has rendered', async () => {
    TestBed.configureTestingModule({
      providers: [
        ...testProviders(fakeAuthProvider),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { fragment: 'delete-account' } } },
      ],
    });
    // jsdom has no scrollIntoView.
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const fixture = TestBed.createComponent(PrivacyPage);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(scroll).toHaveBeenCalledOnce();
    expect((scroll.mock.contexts[0] as Element).id).toBe('delete-account');
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    fixture.nativeElement.remove();
  });

  it('goes back to the page you came from, or Lavrel’s entry when opened directly', () => {
    const el = render();
    const back = vi.spyOn(TestBed.inject(GoBack), 'back').mockImplementation(() => undefined);
    (el.querySelector('app-page-header a') as HTMLAnchorElement).click();
    expect(back).toHaveBeenCalledWith('/');
  });
});
