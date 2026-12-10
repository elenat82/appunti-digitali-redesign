import {
  Injectable
} from '@angular/core';

import {
  environment
} from '../../../environments/environment';

import {
  EXTERNAL_LINK_FAVICONS
} from '../../core/generated/external-link-favicons';

@Injectable({
  providedIn: 'root'
})
export class ExternalLinkFaviconService {

  /**
   * Restituisce la favicon self-hosted associata all'hostname dell'URL, quando disponibile.
   */
  getFaviconUrl(
    url: string
  ): string | null {
    const hostname =
      this.getExternalHostname(url);

    if (!hostname) {
      return null;
    }

    return (
      EXTERNAL_LINK_FAVICONS[
      hostname
      ] ??
      null
    );
  }

  /**
   * Aggiunge una favicon o un'icona di fallback ai link esterni presenti nel contenuto editoriale.
   */
  enhance(
    container: HTMLElement
  ): void {
    const links =
      container.querySelectorAll<HTMLAnchorElement>(
        'a[href]'
      );

    for (const link of links) {
      if (
        link.dataset[
        'externalLinkEnhanced'
        ] === 'true'
      ) {
        continue;
      }

      const href =
        link.getAttribute('href');

      if (!href) {
        continue;
      }

      const hostname =
        this.getExternalHostname(
          href
        );

      if (!hostname) {
        continue;
      }

      const faviconUrl =
        EXTERNAL_LINK_FAVICONS[
        hostname
        ] ??
        null;

      if (faviconUrl) {
        const image =
          container.ownerDocument
            .createElement('img');

        image.classList.add(
          'external-link-favicon'
        );

        image.src =
          faviconUrl;

        image.alt = '';
        image.width = 16;
        image.height = 16;

        link.prepend(image);
      }
      else {
        const fallback =
          container.ownerDocument
            .createElement('span');

        fallback.classList.add(
          'external-link-fallback-icon',
          'icon-app-link'
        );

        fallback.setAttribute(
          'aria-hidden',
          'true'
        );

        link.prepend(fallback);
      }

      link.dataset[
        'externalLinkEnhanced'
      ] = 'true';
    }
  }

  /**
   * Restituisce l'hostname soltanto quando l'URL identifica una risorsa HTTP(S) esterna ad Appunti Digitali.
   */
  private getExternalHostname(
    value: string
  ): string | null {
    try {
      const url =
        new URL(
          value,
          environment.siteBaseUrl
        );

      if (
        url.protocol !== 'http:' &&
        url.protocol !== 'https:'
      ) {
        return null;
      }

      const hostname =
        this.normalizeHostname(
          url.hostname
        );

      const siteHostname =
        this.normalizeHostname(
          new URL(
            environment.siteBaseUrl
          ).hostname
        );

      const baseSiteHostname =
        siteHostname.replace(
          /^www\./,
          ''
        );

      if (
        hostname === baseSiteHostname ||
        hostname ===
        `www.${baseSiteHostname}` ||
        hostname.endsWith(
          `.${baseSiteHostname}`
        )
      ) {
        return null;
      }

      return hostname;
    }
    catch {
      return null;
    }
  }

  private normalizeHostname(
    hostname: string
  ): string {
    return hostname
      .toLowerCase()
      .replace(/\.$/, '');
  }
}
