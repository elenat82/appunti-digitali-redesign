import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  ParamMap,
  Router
} from '@angular/router';
import {
  of,
  ReplaySubject,
  throwError
} from 'rxjs';
import { vi } from 'vitest';

import { Article } from '../../../core/models/article.model';
import { ContentRepositoryService } from '../../../core/data-access/content-repository.service';
import { ArticlePage } from './article-page';
import { signal } from '@angular/core';
import { SearchService } from '../../search/services/search.service';
import {
  getSearchableBodyElements
} from '../../search/utils/article-search-dom';
import {
  SearchResultGroup
} from '../../search/models/search-result.model';
import { CodePenEmbedService } from '../services/codepen-embed.service';

describe('ArticlePage', () => {
  let fixture: ComponentFixture<ArticlePage>;
  let routeParamMap: ReplaySubject<ParamMap>;
  let routeQueryParamMap: ReplaySubject<ParamMap>;

  const contentRepositoryMock = {
    getArticlesByArea: vi.fn()
  };

  const resultGroupsState =
    signal<SearchResultGroup[]>([]);

  const searchMock = {
    resultGroups:
      resultGroupsState.asReadonly()
  };

  const routerMock = {
    navigateByUrl: vi.fn(
      () => Promise.resolve(true)
    )
  };

  const article: Article = {
    id: 1,
    title: 'Articolo HTML di prova',
    path: '/appunti/html/articolo-html-di-prova',
    area: 'html',
    body: '<p>Contenuto dell\'articolo.</p>',
    description: 'Descrizione SEO dell\'articolo.',
    externalLinks: [
      {
        title: 'MDN',
        url: 'https://developer.mozilla.org'
      }
    ],
    weight: 0
  };

  const externalLinksArticle: Article = {
    ...article,
    body: `
    <p>
      Consulta
      <a href="https://developer.mozilla.org">
        MDN
      </a>
      e
      <a href="https://agilemanifesto.org">
        Agile Manifesto
      </a>.
    </p>
  `
  };

  const codePenConsentStatus =
    signal<
      'unknown' |
      'granted' |
      'denied'
    >('unknown');

  const codePenEmbedMock = {
    enhance: vi.fn(() => {
      codePenConsentStatus();
    })
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    codePenConsentStatus.set(
      'unknown'
    );

    routeParamMap = new ReplaySubject<ParamMap>(1);
    routeQueryParamMap = new ReplaySubject<ParamMap>(1);

    resultGroupsState.set([]);

    const emptyQueryParamMap =
      convertToParamMap({});

    await TestBed.configureTestingModule({
      imports: [ArticlePage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: routeParamMap.asObservable(),
            queryParamMap: routeQueryParamMap.asObservable(),
            snapshot: {
              queryParamMap: emptyQueryParamMap
            }
          }
        },
        {
          provide: Router,
          useValue: routerMock
        },
        {
          provide: ContentRepositoryService,
          useValue: contentRepositoryMock
        },
        {
          provide: SearchService,
          useValue: searchMock
        },
        {
          provide: CodePenEmbedService,
          useValue: codePenEmbedMock
        }
      ]
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function createComponent(
    area: string | null = 'html',
    slug: string | null =
      'articolo-html-di-prova',
    queryParams:
      Record<string, string> = {}
  ): void {
    const params: Record<string, string> = {};

    if (area !== null) {
      params['area'] = area;
    }

    if (slug !== null) {
      params['slug'] = slug;
    }

    routeParamMap.next(
      convertToParamMap(params)
    );

    routeQueryParamMap.next(
      convertToParamMap(queryParams)
    );


    fixture = TestBed.createComponent(ArticlePage);
    fixture.detectChanges();
  }

  it('should create', () => {
    contentRepositoryMock.getArticlesByArea.mockReturnValue(
      of([article])
    );

    createComponent();

    expect(fixture.componentInstance).toBeTruthy();

    expect(document.title).toBe(
      'Articolo HTML di prova | Appunti Digitali'
    );

    expect(
      document
        .querySelector<HTMLMetaElement>(
          'meta[name="description"]'
        )
        ?.content
    ).toBe(
      'Descrizione SEO dell\'articolo.'
    );

    expect(
      document
        .head
        .querySelector<HTMLLinkElement>(
          'link[rel="canonical"]'
        )
        ?.href
    ).toBe(
      'https://www.appunti-digitali.it/appunti/html/articolo-html-di-prova'
    );

    expect(
      document
        .head
        .querySelector<HTMLMetaElement>(
          'meta[property="og:type"]'
        )
        ?.content
    ).toBe('article');

    expect(
      document
        .head
        .querySelector<HTMLMetaElement>(
          'meta[property="og:title"]'
        )
        ?.content
    ).toBe(
      'Articolo HTML di prova | Appunti Digitali'
    );

    expect(
      document
        .head
        .querySelector<HTMLMetaElement>(
          'meta[property="og:url"]'
        )
        ?.content
    ).toBe(
      'https://www.appunti-digitali.it/appunti/html/articolo-html-di-prova'
    );


  });

  it('mostra l\'articolo corrispondente alla route', () => {
    contentRepositoryMock.getArticlesByArea.mockReturnValue(
      of([article])
    );

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      contentRepositoryMock.getArticlesByArea
    ).toHaveBeenCalledWith('html');

    expect(
      element.querySelector('h1')?.textContent
    ).toContain('Articolo HTML di prova');

    expect(
      element.querySelector('.article-body')?.textContent
    ).toContain('Contenuto dell\'articolo.');
  });

  it('prepara gli embed CodePen dopo il rendering dell\'articolo', async () => {
    const codePenArticle: Article = {
      ...article,
      body: `
        <p>Prima del CodePen.</p>

        <div
          class="codepen-demo"
          data-prefill
        >
          <pre data-lang="html">
            &lt;button&gt;Test&lt;/button&gt;
          </pre>
        </div>
      `
    };

    contentRepositoryMock
      .getArticlesByArea
      .mockReturnValue(
        of([codePenArticle])
      );

    createComponent();

    await fixture.whenStable();

    const element: HTMLElement =
      fixture.nativeElement;

    const renderedBody =
      element.querySelector<HTMLElement>(
        '.article-body'
      );

    expect(renderedBody).toBeTruthy();

    expect(
      codePenEmbedMock.enhance
    ).toHaveBeenCalledWith(
      renderedBody,
      codePenArticle.body,
      codePenArticle.area
    );
  });

  it('riesegue l\'enhancement CodePen quando viene concesso il consenso', async () => {
    const codePenArticle: Article = {
      ...article,
      body: `
      <p>Prima del CodePen.</p>

      <div
        class="codepen-demo"
        data-prefill
      >
        <pre data-lang="html">
          &lt;button&gt;Test&lt;/button&gt;
        </pre>
      </div>
    `
    };

    contentRepositoryMock
      .getArticlesByArea
      .mockReturnValue(
        of([codePenArticle])
      );

    createComponent();

    await fixture.whenStable();

    const callsBeforeConsent =
      codePenEmbedMock
        .enhance
        .mock
        .calls
        .length;

    expect(
      callsBeforeConsent
    ).toBeGreaterThan(0);

    codePenConsentStatus.set(
      'granted'
    );

    fixture.detectChanges();

    await fixture.whenStable();

    expect(
      codePenEmbedMock
        .enhance
        .mock
        .calls
        .length
    ).toBeGreaterThan(
      callsBeforeConsent
    );
  });

  it('mostra i link di approfondimento', () => {
    contentRepositoryMock.getArticlesByArea.mockReturnValue(
      of([article])
    );

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(element.textContent).toContain(
      'Approfondimenti'
    );

    const link: HTMLAnchorElement | null =
      element.querySelector('.article-resources a');

    expect(link?.textContent).toContain('MDN');

    expect(link?.href).toBe(
      'https://developer.mozilla.org/'
    );

    const newTabHint =
      link?.querySelector<HTMLElement>(
        '.visually-hidden'
      );

    expect(newTabHint).toBeTruthy();

    expect(
      newTabHint?.textContent?.trim()
    ).toBe(
      '(si apre in una nuova scheda)'
    );

    expect(link?.target).toBe('_blank');

    expect(link?.rel).toBe(
      'noopener noreferrer'
    );
  });

  it('preserva il testo ricercabile dopo il syntax highlighting', async () => {
    const codeArticle: Article = {
      ...article,
      body: `
      <pre>
        <code class="language-php">$configuration = [];</code>
      </pre>
    `
    };

    contentRepositoryMock.getArticlesByArea.mockReturnValue(
      of([codeArticle])
    );

    createComponent();

    await fixture.whenStable();
    fixture.detectChanges();

    const body: HTMLElement | null =
      fixture.nativeElement.querySelector(
        '.article-body'
      );

    expect(body).toBeTruthy();

    const code = body?.querySelector<HTMLElement>(
      'code.language-php'
    );

    expect(code).toBeTruthy();

    expect(
      code?.querySelector('.token')
    ).toBeTruthy();

    expect(code?.textContent).toBe(
      '$configuration = [];'
    );

    const toolbar =
      fixture.nativeElement.querySelector(
        '.code-toolbar .toolbar'
      );

    expect(toolbar?.textContent).toContain('PHP');
    expect(toolbar?.textContent).toContain('Copia');

    expect(
      toolbar?.querySelector(
        '.copy-to-clipboard-button'
      )
    ).toBeTruthy();

    const searchableElements =
      body
        ? getSearchableBodyElements(body)
        : [];

    expect(searchableElements).toHaveLength(1);

    expect(
      searchableElements[0].textContent
    ).toContain('$configuration = [];');
  });

  it('non mostra gli approfondimenti quando non ci sono link esterni', () => {
    contentRepositoryMock.getArticlesByArea.mockReturnValue(
      of([
        {
          ...article,
          externalLinks: []
        }
      ])
    );

    createComponent();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(element.textContent).not.toContain(
      'Approfondimenti'
    );
  });

  it('mostra articolo non trovato quando il path non corrisponde', () => {
    contentRepositoryMock.getArticlesByArea.mockReturnValue(
      of([article])
    );

    createComponent(
      'html',
      'articolo-inesistente'
    );

    expect(
      fixture.nativeElement.textContent
    ).toContain('Articolo non trovato');

    expect(
      document.head.querySelector(
        'meta[property="og:type"]'
      )
    ).toBeNull();

    expect(
      document.head.querySelector(
        'meta[property="og:title"]'
      )
    ).toBeNull();

    expect(
      document.head.querySelector(
        'meta[property="og:url"]'
      )
    ).toBeNull();
  });

  it('mostra articolo non trovato quando manca un parametro della route', () => {
    createComponent('html', null);

    expect(
      fixture.nativeElement.textContent
    ).toContain('Articolo non trovato');

    expect(
      contentRepositoryMock.getArticlesByArea
    ).not.toHaveBeenCalled();
  });

  it('mostra un errore quando il caricamento degli articoli fallisce', () => {
    contentRepositoryMock.getArticlesByArea.mockReturnValue(
      throwError(() => new Error('Errore API'))
    );

    createComponent();

    expect(
      fixture.nativeElement.textContent
    ).toContain(
      'Impossibile caricare l\'articolo'
    );
  });

  it.each([
    {
      source: 'body',
      index: 0,
      segmentType: 'paragraph',
      match: 'Drupal',
      startOffset: 0,
      selector: '.article-body p'
    },
    {
      source: 'title',
      index: undefined,
      segmentType: 'title',
      match: 'HTML',
      startOffset: 9,
      selector: '.article-main > h1'
    },
    {
      source: 'external-link',
      index: 0,
      segmentType: 'external-link',
      match: 'MDN',
      startOffset: 0,
      selector: '.article-resources li > a'
    }
  ] as const)(
    'esegue scroll e focus per un risultato di tipo $source',
    async ({
      source,
      index,
      segmentType,
      match,
      startOffset,
      selector
    }) => {
      const searchArticle: Article = {
        ...article,
        body: '<p>Drupal utilizza i servizi.</p>'
      };

      contentRepositoryMock
        .getArticlesByArea
        .mockReturnValue(
          of([searchArticle])
        );

      resultGroupsState.set([
        {
          articleId: 1,
          articleTitle:
            'Articolo HTML di prova',
          articlePath:
            '/appunti/html/articolo-html-di-prova',
          areaId: 'html',
          occurrences: [
            {
              articleId: 1,
              segmentId: 'article-1-segment-test',
              startOffset,
              endOffset: startOffset + match.length,
              segmentType,
              locator: {
                source,
                index
              },
              snippet: {
                beforeMatch: '',
                match,
                afterMatch: '',
                isStartTruncated: false,
                isEndTruncated: false
              }
            }
          ]
        }
      ]);

      const rangeTexts: string[] = [];

      const nativeCreateRange =
        document.createRange.bind(
          document
        );

      vi.spyOn(
        document,
        'createRange'
      ).mockImplementation(() => {

        const range =
          nativeCreateRange();

        Object.defineProperty(
          range,
          'getBoundingClientRect',
          {
            configurable: true,
            value: vi.fn(() => {
              rangeTexts.push(range.toString());

              return {
                top: 300,
                height: 20
              } as DOMRect;
            })
          }
        );

        return range;
      });

      const scrollContainer =
        document.createElement('main');

      scrollContainer.classList.add('app-main');

      scrollContainer.scrollTop = 40;

      Object.defineProperty(
        scrollContainer,
        'clientHeight',
        {
          configurable: true,
          value: 400
        }
      );

      vi.spyOn(
        scrollContainer,
        'getBoundingClientRect'
      ).mockReturnValue(
        {
          top: 100,
          height: 400
        } as DOMRect
      );

      const scrollToMock = vi.fn();

      Object.defineProperty(
        scrollContainer,
        'scrollTo',
        {
          configurable: true,
          value: scrollToMock
        }
      );

      const nativeClosest =
        Element.prototype.closest;

      vi.spyOn(
        Element.prototype,
        'closest'
      ).mockImplementation(function (
        this: Element,
        selectors: string
      ) {
        if (selectors === '.app-main') {
          return scrollContainer;
        }

        return nativeClosest.call(
          this,
          selectors
        );
      });

      createComponent(
        'html',
        'articolo-html-di-prova',
        {
          source,
          ...(index !== undefined
            ? { index: String(index) }
            : {}),
          start: String(startOffset),
          end: String(startOffset + match.length)
        }
      );

      await fixture.whenStable();
      fixture.detectChanges();

      const element: HTMLElement =
        fixture.nativeElement;

      const target =
        element.querySelector<HTMLElement>(
          selector
        );

      expect(scrollToMock)
        .toHaveBeenCalledWith({
          top: 50,
          behavior: 'auto'
        });

      expect(scrollContainer.scrollTop)
        .toBe(40);

      expect(rangeTexts).toContain(match);

      expect(target).toBeTruthy();

      expect(document.activeElement)
        .toBe(target);

      if (source === 'external-link') {
        expect(target?.hasAttribute('tabindex'))
          .toBe(false);
      } else {
        expect(target?.getAttribute('tabindex'))
          .toBe('-1');
      }
    });

  it('mostra subito l\'articolo in cache e lo aggiorna quando arriva la versione remota', () => {
    const cachedArticle: Article = {
      ...article,
      title: 'Articolo cached',
      body: '<p>Contenuto cached.</p>',
      description: 'Descrizione cached.'
    };

    const remoteArticle: Article = {
      ...article,
      title: 'Articolo aggiornato',
      body: '<p>Contenuto aggiornato.</p>',
      description: 'Descrizione aggiornata.'
    };

    const articles$ =
      new ReplaySubject<Article[]>(1);

    contentRepositoryMock
      .getArticlesByArea
      .mockReturnValue(
        articles$.asObservable()
      );

    articles$.next([
      cachedArticle
    ]);

    createComponent();

    expect(
      fixture.nativeElement
        .querySelector('h1')
        ?.textContent
    ).toContain(
      'Articolo cached'
    );

    expect(
      fixture.nativeElement
        .querySelector('.article-body')
        ?.textContent
    ).toContain(
      'Contenuto cached.'
    );

    expect(document.title).toBe(
      'Articolo cached | Appunti Digitali'
    );

    articles$.next([
      remoteArticle
    ]);

    fixture.detectChanges();

    expect(
      fixture.nativeElement
        .querySelector('h1')
        ?.textContent
    ).toContain(
      'Articolo aggiornato'
    );

    expect(
      fixture.nativeElement
        .querySelector('.article-body')
        ?.textContent
    ).toContain(
      'Contenuto aggiornato.'
    );

    expect(document.title).toBe(
      'Articolo aggiornato | Appunti Digitali'
    );
  });

  it('aggiorna la URL quando l\'articolo remoto mantiene lo stesso id ma cambia path', () => {
    const cachedArticle: Article = {
      ...article,
      title: 'Introduzione',
      path:
        '/appunti/angular/introduzione',
      area: 'angular'
    };

    const remoteArticle: Article = {
      ...cachedArticle,
      title:
        'Concetti fondamentali comuni a tutte le versioni di Angular',
      path:
        '/appunti/angular/concetti-fondamentali-comuni-a-tutte-le-versioni-di-angular'
    };

    const articles$ =
      new ReplaySubject<Article[]>(1);

    contentRepositoryMock
      .getArticlesByArea
      .mockReturnValue(
        articles$.asObservable()
      );

    articles$.next([
      cachedArticle
    ]);

    createComponent(
      'angular',
      'introduzione'
    );

    expect(
      fixture.nativeElement
        .querySelector('h1')
        ?.textContent
    ).toContain('Introduzione');

    articles$.next([
      remoteArticle
    ]);

    fixture.detectChanges();

    expect(
      routerMock.navigateByUrl
    ).toHaveBeenCalledWith(
      '/appunti/angular/concetti-fondamentali-comuni-a-tutte-le-versioni-di-angular',
      {
        replaceUrl: true
      }
    );

    expect(
      fixture.nativeElement
        .querySelector('h1')
        ?.textContent
    ).toContain(
      'Concetti fondamentali comuni a tutte le versioni di Angular'
    );
  });

  it('aggiunge la favicon ai link esterni del body quando disponibile', async () => {
    contentRepositoryMock
      .getArticlesByArea
      .mockReturnValue(
        of([
          externalLinksArticle
        ])
      );

    createComponent();

    await fixture.whenStable();

    const element =
      fixture.nativeElement as HTMLElement;

    const link =
      element.querySelector<HTMLAnchorElement>(
        '.article-body a[href="https://developer.mozilla.org"]'
      );

    const favicon =
      link?.querySelector<HTMLImageElement>(
        '.external-link-favicon'
      );

    expect(favicon).toBeTruthy();

    expect(favicon?.alt).toBe('');
  });

  it('usa il fallback quando il link esterno non ha favicon', async () => {
    contentRepositoryMock
      .getArticlesByArea
      .mockReturnValue(
        of([
          externalLinksArticle
        ])
      );

    createComponent();

    await fixture.whenStable();

    const element =
      fixture.nativeElement as HTMLElement;

    const link =
      element.querySelector<HTMLAnchorElement>(
        '.article-body a[href="https://agilemanifesto.org"]'
      );

    const fallback = link?.querySelector(
      '.external-link-fallback-icon.icon-app-link'
    );

    expect(fallback).toBeTruthy();

    expect(
      fallback?.getAttribute('aria-hidden')
    ).toBe('true');

    expect(
      fallback?.textContent
    ).toBe('');

    expect(
      link?.textContent?.trim()
    ).toBe('Agile Manifesto');
  });

  it('riporta lo scroll all\'inizio soltanto quando cambia articolo senza ricerca', () => {
    const secondArticle: Article = {
      ...article,
      id: 2,
      title: 'Secondo articolo HTML',
      path: '/appunti/html/secondo-articolo',
      body: '<p>Contenuto del secondo articolo.</p>'
    };

    const articles$ =
      new ReplaySubject<Article[]>(1);

    contentRepositoryMock
      .getArticlesByArea
      .mockReturnValue(
        articles$.asObservable()
      );

    articles$.next([
      article,
      secondArticle
    ]);

    const scrollContainer =
      document.createElement('main');

    scrollContainer.classList.add('app-main');
    scrollContainer.scrollTop = 500;

    const nativeClosest =
      Element.prototype.closest;

    vi.spyOn(
      Element.prototype,
      'closest'
    ).mockImplementation(function (
      this: Element,
      selectors: string
    ) {
      if (selectors === '.app-main') {
        return scrollContainer;
      }

      return nativeClosest.call(
        this,
        selectors
      );
    });

    // Apertura del primo articolo.
    createComponent();

    expect(
      scrollContainer.scrollTop
    ).toBe(0);

    // L'utente scorre il primo articolo.
    scrollContainer.scrollTop = 800;

    // Navigazione verso il secondo articolo.
    routeParamMap.next(
      convertToParamMap({
        area: 'html',
        slug: 'secondo-articolo'
      })
    );

    fixture.detectChanges();

    expect(
      scrollContainer.scrollTop
    ).toBe(0);

    // L'utente scorre il secondo articolo.
    scrollContainer.scrollTop = 350;

    // Arriva una versione aggiornata
    // dello stesso articolo.
    articles$.next([
      article,
      {
        ...secondArticle,
        body: '<p>Contenuto aggiornato.</p>'
      }
    ]);

    fixture.detectChanges();

    expect(
      scrollContainer.scrollTop
    ).toBe(350);

    expect(
      fixture.nativeElement
        .querySelector('.article-body')
        ?.textContent
    ).toContain('Contenuto aggiornato.');
  });

});
