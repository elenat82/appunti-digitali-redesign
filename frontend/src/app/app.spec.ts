import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { vi } from 'vitest';
import { signal, PLATFORM_ID } from '@angular/core';

import { App } from './app';
import { ContentRepositoryService } from './core/data-access/content-repository.service';
import { SearchService } from './features/search/services/search.service';
import {
  ProfileRepositoryService,
  ProfileState
} from './core/data-access/profile-repository.service';
import { provideRouter } from '@angular/router';
import { environment } from '../environments/environment';

describe('App', () => {
  const contentRepositoryMock = {
    getAreas: vi.fn(() =>
      of([
        {
          id: 'html',
          label: 'HTML',
          iconUrl: 'https://example.com/html.svg',
          weight: 0
        },
        {
          id: 'css',
          label: 'CSS',
          iconUrl: 'https://example.com/css.svg',
          weight: 1
        }
      ])
    ),
    getArticlesByArea: vi.fn(() => of([]))
  };

  const queryState = signal('');
  const resultsOpenState = signal(false);

  const searchMock = {
    query: queryState.asReadonly(),

    isResultsOpen:
      resultsOpenState.asReadonly(),

    setQuery: vi.fn((query: string) => {
      queryState.set(query);
    }),

    openResults: vi.fn(),

    closeResults: vi.fn(() => {
      resultsOpenState.set(false);
    }),

    updateArticles: vi.fn()
  };

  const profileState$ =
    new BehaviorSubject<ProfileState>({
      status: 'loading',
      profile: null
    });

  const profileRepositoryMock = {
    state$: profileState$.asObservable(),
    retry: vi.fn()
  };

  beforeEach(async () => {
    queryState.set('');
    resultsOpenState.set(false);
    profileState$.next({
      status: 'loading',
      profile: null
    });
    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        {
          provide: ContentRepositoryService,
          useValue: contentRepositoryMock
        },
        {
          provide: SearchService,
          useValue: searchMock
        },
        {
          provide: ProfileRepositoryService,
          useValue: profileRepositoryMock
        }
      ]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    expect(app).toBeTruthy();
  });

  it('should not show return to results without a search query', () => {
    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    const button: HTMLButtonElement | null =
      fixture.nativeElement.querySelector(
        '.return-to-results'
      );

    expect(button).toBeNull();
  });

  it('should show "Mostra risultati" when search results are closed', () => {
    queryState.set('Drupal');
    resultsOpenState.set(false);

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    const button: HTMLButtonElement | null =
      fixture.nativeElement.querySelector(
        '.return-to-results'
      );

    expect(button).not.toBeNull();
    expect(
      button?.textContent?.trim()
    ).toBe('Mostra risultati');
  });

  it('should reopen search results from the header', () => {
    queryState.set('Drupal');
    resultsOpenState.set(false);

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector(
        '.return-to-results'
      );

    button.click();

    expect(
      searchMock.openResults
    ).toHaveBeenCalledTimes(1);
  });

  it('should load articles for each thematic area', async () => {
    const fixture = TestBed.createComponent(App);

    await fixture.whenStable();

    expect(contentRepositoryMock.getArticlesByArea).toHaveBeenCalledTimes(2);
    expect(contentRepositoryMock.getArticlesByArea).toHaveBeenCalledWith('html');
    expect(contentRepositoryMock.getArticlesByArea).toHaveBeenCalledWith('css');
  });

  it('should update search data when all article areas are available', async () => {
    const fixture = TestBed.createComponent(App);

    await fixture.whenStable();

    expect(searchMock.updateArticles).toHaveBeenCalledTimes(1);
    expect(searchMock.updateArticles).toHaveBeenCalledWith([]);
  });

  it('espone uno skip link verso il contenuto principale', () => {
    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    const element: HTMLElement =
      fixture.nativeElement;

    const skipLink =
      element.querySelector<HTMLAnchorElement>(
        '.skip-link'
      );

    const main =
      element.querySelector<HTMLElement>(
        '#main-content'
      );

    expect(skipLink).toBeTruthy();
    expect(main).toBeTruthy();

    expect(
      skipLink?.getAttribute('href')
    ).toBe('#main-content');

    expect(
      skipLink?.textContent?.trim()
    ).toBe('Vai al contenuto principale');

    expect(
      main?.getAttribute('tabindex')
    ).toBe('-1');
  });

  it('rende inert il contenuto principale quando i risultati sono aperti', () => {
    resultsOpenState.set(true);

    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    const element: HTMLElement =
      fixture.nativeElement;

    const main =
      element.querySelector<HTMLElement>(
        '#main-content'
      );

    expect(
      main?.hasAttribute('inert')
    ).toBe(true);

    resultsOpenState.set(false);
    fixture.detectChanges();

    expect(
      main?.hasAttribute('inert')
    ).toBe(false);
  });

  it('non precarica gli articoli durante SSR', async () => {
    TestBed.resetTestingModule();

    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        {
          provide: PLATFORM_ID,
          useValue: 'server'
        },
        {
          provide:
            ContentRepositoryService,
          useValue:
            contentRepositoryMock
        },
        {
          provide: SearchService,
          useValue: searchMock
        },
        {
          provide: ProfileRepositoryService,
          useValue: profileRepositoryMock
        }
      ]
    }).compileComponents();

    const fixture =
      TestBed.createComponent(App);

    await fixture.whenStable();

    expect(
      contentRepositoryMock
        .getArticlesByArea
    ).not.toHaveBeenCalled();

    expect(
      searchMock.updateArticles
    ).not.toHaveBeenCalled();
  });

  it('mostra Torna su soltanto dopo 400 pixel di scroll', () => {
    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    const element =
      fixture.nativeElement as HTMLElement;

    const main =
      element.querySelector<HTMLElement>(
        '.app-main'
      )!;

    expect(
      element.querySelector('.scroll-to-top')
    ).toBeNull();

    main.scrollTop = 399;
    main.dispatchEvent(new Event('scroll'));

    fixture.detectChanges();

    expect(
      element.querySelector('.scroll-to-top')
    ).toBeNull();

    main.scrollTop = 400;
    main.dispatchEvent(new Event('scroll'));

    fixture.detectChanges();

    expect(
      element.querySelector('.scroll-to-top')
    ).toBeTruthy();

    main.scrollTop = 0;
    main.dispatchEvent(new Event('scroll'));

    fixture.detectChanges();

    expect(
      element.querySelector('.scroll-to-top')
    ).toBeNull();
  });

  it('nasconde Torna su quando i risultati della ricerca sono aperti', () => {
    const fixture = TestBed.createComponent(App);

    fixture.detectChanges();

    const element =
      fixture.nativeElement as HTMLElement;

    const main =
      element.querySelector<HTMLElement>(
        '.app-main'
      )!;

    main.scrollTop = 500;
    main.dispatchEvent(new Event('scroll'));

    fixture.detectChanges();

    expect(
      element.querySelector('.scroll-to-top')
    ).toBeTruthy();

    resultsOpenState.set(true);

    fixture.detectChanges();

    expect(
      element.querySelector('.scroll-to-top')
    ).toBeNull();

    resultsOpenState.set(false);

    fixture.detectChanges();

    expect(
      element.querySelector('.scroll-to-top')
    ).toBeTruthy();
  });

  it.each([
    { reducedMotion: false, behavior: 'smooth' },
    { reducedMotion: true, behavior: 'instant' }
  ])(
    'esegue Torna su con behavior $behavior',
    ({ reducedMotion, behavior }) => {
      vi.stubGlobal(
        'matchMedia',
        vi.fn((query: string) => ({
          matches:
            query === '(prefers-reduced-motion: reduce)'
              ? reducedMotion
              : false,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn()
        }))
      );

      try {
        const fixture =
          TestBed.createComponent(App);

        fixture.detectChanges();

        const element =
          fixture.nativeElement as HTMLElement;

        const main =
          element.querySelector<HTMLElement>(
            '.app-main'
          )!;

        const scrollToMock = vi.fn();

        Object.defineProperty(
          main,
          'scrollTo',
          {
            configurable: true,
            value: scrollToMock
          }
        );

        const focusSpy =
          vi.spyOn(main, 'focus');

        main.scrollTop = 500;
        main.dispatchEvent(new Event('scroll'));

        fixture.detectChanges();

        const button =
          element.querySelector<HTMLButtonElement>(
            '.scroll-to-top'
          )!;

        button.click();

        expect(scrollToMock)
          .toHaveBeenCalledWith({
            top: 0,
            behavior
          });

        expect(focusSpy)
          .toHaveBeenCalledWith({
            preventScroll: true
          });
      }
      finally {
        vi.unstubAllGlobals();
      }
    }
  );

  it.each([true, false])(
    'gestisce il messaggio per gli sviluppatori con production=%s',
    (production) => {
      const originalProduction =
        environment.production;

      environment.production = production;

      const consoleSpy =
        vi.spyOn(console, 'info')
          .mockImplementation(() => { });

      try {
        const fixture =
          TestBed.createComponent(App);

        fixture.detectChanges();

        const developerMessages = () =>
          consoleSpy.mock.calls.filter(
            ([message]) =>
              typeof message === 'string' &&
              message.startsWith('%cAppunti Digitali')
          );

        expect(developerMessages()).toHaveLength(0);

        const profile = {
          email: 'developer@example.com',
          github: '',
          linkedin: '',
          fullName: 'Developer',
          presentation: '',
          professionalRole: '',
          phone: '',
          cvUrl: '',
          pictureUrl: ''
        };

        profileState$.next({
          status: 'ready',
          profile
        });

        fixture.detectChanges();

        expect(developerMessages())
          .toHaveLength(production ? 1 : 0);

        // Simula l'arrivo della versione remota del profilo dopo quella in cache.
        profileState$.next({
          status: 'ready',
          profile: {
            ...profile,
            email: 'updated@example.com'
          }
        });

        fixture.detectChanges();

        expect(developerMessages())
          .toHaveLength(production ? 1 : 0);

        if (production) {
          expect(consoleSpy)
            .toHaveBeenCalledWith(
              expect.stringContaining(
                'https://github.com/elenat82/appunti-digitali-redesign'
              ),
              expect.any(String),
              '',
              expect.any(String),
              '',
              'developer@example.com'
            );
        }
      }
      finally {
        environment.production =
          originalProduction;

        consoleSpy.mockRestore();
      }
    }
  );

});
