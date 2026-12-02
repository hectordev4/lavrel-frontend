import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { GoBack } from '../../../core/navigation/go-back';

/** A screen's top line: a plain back arrow, an optional small kicker, the title, and anything projected under it. */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="heading">
      <a
        class="icon-btn"
        [href]="backLink()"
        [attr.aria-label]="backLabel()"
        (click)="back($event)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </a>
      <div class="titles">
        @if (kicker()) {
          <span class="kicker">{{ kicker() }}</span>
        }
        <h1>{{ heading() }}</h1>
        <ng-content />
      </div>
    </div>
  `,
  styleUrl: './page-header.scss',
})
export class PageHeader {
  private readonly goBack = inject(GoBack);

  /** The parent page the arrow returns to (see GoBack). With `backTo="previous"`, where it goes when there's no page before. */
  readonly backLink = input.required<string>();
  /** `parent` (default): always the parent page. `previous`: the page you came from, for pages opened from several places. */
  readonly backTo = input<'parent' | 'previous'>('parent');
  readonly heading = input.required<string>();
  readonly backLabel = input('Back');
  readonly kicker = input('');

  /** A plain click goes back; a middle or modifier click still opens the parent the browser's way. */
  protected back(event: MouseEvent): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (this.backTo() === 'previous') this.goBack.back(this.backLink());
    else this.goBack.to(this.backLink());
  }
}
