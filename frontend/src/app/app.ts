import {
  isPlatformBrowser
} from '@angular/common';
import { Component, computed, effect, inject, PLATFORM_ID, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  catchError,
  distinctUntilChanged,
  from,
  map,
  mergeMap,
  of,
  scan,
  shareReplay,
  switchMap
} from 'rxjs';
import { RouterOutlet } from '@angular/router';

import { ContentRepositoryService } from './core/data-access/content-repository.service';
import { Article } from './core/models/article.model';
import { SearchService } from './features/search/services/search.service';
import { SearchResults } from './features/search/components/search-results/search-results';
import { Sidebar } from './shared/components/sidebar/sidebar';
import { Header } from './layout/header/header';
import { Footer } from './layout/footer/footer';
import { CodePenConsentPrompt } from './features/article/components/codepen-consent-prompt/codepen-consent-prompt';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    SearchResults,
    Sidebar,
    Header,
    Footer,
    CodePenConsentPrompt
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  private readonly contentRepository = inject(ContentRepositoryService);
  private readonly search = inject(SearchService);
  private readonly platformId = inject(PLATFORM_ID);
  protected readonly isSearchResultsOpen = this.search.isResultsOpen;

  private readonly areas$ = this.contentRepository.getAreas().pipe(
    shareReplay({ bufferSize: 1, refCount: true })
  );

  private readonly areasLoaded = toSignal(
    this.areas$.pipe(
      map(() => true)
    ),
    { initialValue: false }
  );

  /**
   * Espone soltanto gli identificativi delle aree.
   *
   * Una modifica a label, icona, peso o ordine non deve causare un nuovo caricamento degli articoli se l'insieme delle aree è rimasto invariato.
   */
  private readonly areaIds$ = this.areas$.pipe(
    map((areas) => areas.map((area) => area.id)),
    distinctUntilChanged((previous, current) => {
      if (previous.length !== current.length) {
        return false;
      }

      const currentIds = new Set(current);

      return previous.every((areaId) => currentIds.has(areaId));
    })
  );

  private readonly articlesByArea$ = this.areaIds$.pipe(
    switchMap((areaIds) => {
      if (
        !isPlatformBrowser(
          this.platformId
        )
      ) {
        return of(
          {} as Record<string, Article[]>
        );
      }

      return from(areaIds).pipe(
        mergeMap((areaId) =>
          this.contentRepository
            .getArticlesByArea(areaId)
            .pipe(
              map((articles) => ({
                areaId,
                articles
              })),
              catchError(() =>
                of({
                  areaId,
                  articles: [] as Article[]
                })
              )
            )
        ),
        scan(
          (articlesByArea, result) => ({
            ...articlesByArea,
            [result.areaId]:
              result.articles
          }),
          {} as Record<string, Article[]>
        )
      );
    }),
    shareReplay({
      bufferSize: 1,
      refCount: true
    })
  );

  protected readonly areas = toSignal(
    this.areas$,
    { initialValue: [] }
  );

  protected readonly articlesByArea = toSignal(
    this.articlesByArea$,
    { initialValue: {} as Record<string, Article[]> }
  );

  protected readonly articles = computed(() =>
    this.areas().flatMap(
      (area) => this.articlesByArea()[area.id] ?? []
    )
  );

  private readonly updateSearchIndex = effect(() => {
    if (!this.areasLoaded()) {
      return;
    }

    const areas = this.areas();
    const articlesByArea = this.articlesByArea();

    const allAreasLoaded = areas.every((area) =>
      Object.prototype.hasOwnProperty.call(
        articlesByArea,
        area.id
      )
    );

    if (!allAreasLoaded) {
      return;
    }

    this.search.updateArticles(this.articles());
  });

  private readonly scrollToTopThreshold = 400;

  protected readonly showScrollToTop =
    signal(false);

  /**
 * Aggiorna la visibilità del pulsante Torna su in base alla posizione del contenuto principale.
 */
  protected onMainScroll(
    container: HTMLElement
  ): void {
    this.showScrollToTop.set(
      container.scrollTop >=
      this.scrollToTopThreshold
    );
  }

  /**
   * Riporta il contenuto principale all'inizio, rispettando le preferenze di movimento
   * dell'utente.
   */
  protected scrollToTop(
    container: HTMLElement
  ): void {
    const prefersReducedMotion =
      container.ownerDocument.defaultView
        ?.matchMedia?.(
          '(prefers-reduced-motion: reduce)'
        ).matches ?? true;

    container.focus({
      preventScroll: true
    });

    container.scrollTo({
      top: 0,
      behavior: prefersReducedMotion
        ? 'instant'
        : 'smooth'
    });
  }

}
