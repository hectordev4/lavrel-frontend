import { Location } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';

/**
 * A screen's back arrow. It steps back in history when the page before it in the app is its parent, so the
 * phone's back and the arrow agree. Otherwise (a shared link, a reload, arriving from elsewhere) it opens the
 * parent in place of this page: pushing it would leave this page behind it, and back from the parent would
 * bring you here again (game → AI guide → game → AI guide…).
 */
@Injectable({ providedIn: 'root' })
export class GoBack {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  to(parent: string): void {
    const previous = this.router.lastSuccessfulNavigation()?.previousNavigation?.finalUrl;
    if (previous && pathOf(this.router.serializeUrl(previous)) === pathOf(parent)) {
      this.location.back();
    } else {
      void this.router.navigateByUrl(parent, { replaceUrl: true });
    }
  }
}

/** The address without its query, fragment or trailing slash: /games/x?tab=a and /games/x are the same page. */
function pathOf(url: string): string {
  return url.split(/[?#]/)[0].replace(/(.)\/+$/, '$1');
}
