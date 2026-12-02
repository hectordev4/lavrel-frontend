import { DatePipe, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthStore } from '../../../../core/auth/auth.store';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { PRIVACY_POLICY, PRIVACY_SECTIONS } from '../../privacy-policy';

/**
 * What Lavrel keeps about people, who helps run it, and how to delete it all. Open to everyone: it's also the
 * privacy policy and the account-deletion page Google Play links to. Its back arrow returns wherever you came from.
 */
@Component({
  selector: 'app-privacy-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageHeader, RouterLink, DatePipe],
  templateUrl: './privacy.page.html',
  styleUrl: './privacy.page.scss',
})
export class PrivacyPage {
  private readonly document = inject(DOCUMENT);

  protected readonly policy = PRIVACY_POLICY;
  protected readonly sections = PRIVACY_SECTIONS;
  /** Signed in with a verified e-mail: the delete section links straight to Profile. */
  protected readonly member = inject(AuthStore).isVerified;

  constructor() {
    // /privacy#delete-account (the address Google Play links to) opens on that section. The router's own anchor
    // scrolling runs before this lazily loaded page has rendered, so the page does it once it has.
    const fragment = inject(ActivatedRoute).snapshot.fragment;
    afterNextRender(() => {
      if (fragment) this.document.getElementById(fragment)?.scrollIntoView({ block: 'start' });
    });
  }

  /** The index scrolls within the page, without adding a history entry back would have to step through. */
  protected jump(id: string): void {
    this.document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
