import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';
import { Component, signal } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';

import { SearchService } from '../../features/search/services/search.service';
import { Header } from './header';
import {
  ProfileRepositoryService,
  ProfileState
} from '../../core/data-access/profile-repository.service';
import {
  AboutMeDialog
} from '../../features/profile/about-me-dialog/about-me-dialog';

@Component({
  template: ''
})
class TestPage { }

describe('Header', () => {
  let fixture: ComponentFixture<Header>;
  let router: Router;

  const queryState = signal('');
  const resultsOpenState = signal(false);

  const searchMock = {
    query: queryState.asReadonly(),
    isResultsOpen:
      resultsOpenState.asReadonly(),

    setQuery: vi.fn((query: string) => {
      queryState.set(query);
    }),

    openResults: vi.fn(() => {
      resultsOpenState.set(true);
    })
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
      imports: [Header],
      providers: [
        provideRouter([
          {
            path: '**',
            component: TestPage
          }
        ]),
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

    router = TestBed.inject(Router);

    fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(
      fixture.componentInstance
    ).toBeTruthy();
  });

  it('shows the application title and search bar', () => {
    const element: HTMLElement =
      fixture.nativeElement;

    const homeLink =
      element.querySelector<HTMLAnchorElement>(
        '.app-title'
      );

    expect(homeLink?.textContent).toContain(
      'Appunti Digitali'
    );

    expect(
      homeLink?.getAttribute('href')
    ).toBe('/');

    expect(
      element.querySelector('app-search-bar')
    ).toBeTruthy();
  });

  it('hides the results action when the query is empty', () => {
    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelector(
        '.return-to-results'
      )
    ).toBeNull();
  });

  it('shows "Mostra risultati" when a query exists and results are closed', () => {
    queryState.set('Drupal');
    resultsOpenState.set(false);

    fixture.detectChanges();

    const element: HTMLElement =
      fixture.nativeElement;

    const button =
      element.querySelector<HTMLButtonElement>(
        '.return-to-results'
      );

    expect(button).toBeTruthy();

    expect(
      button?.textContent?.trim()
    ).toBe('Mostra risultati');
  });

  it('shows "Torna ai risultati" when the current URL identifies a search occurrence', async () => {
    queryState.set('Drupal');
    resultsOpenState.set(false);

    await router.navigateByUrl(
      '/html/articolo-html'
      + '?source=body'
      + '&index=0'
      + '&start=0'
      + '&end=6'
    );

    fixture.detectChanges();
    const element: HTMLElement =
      fixture.nativeElement;

    const button =
      element.querySelector<HTMLButtonElement>(
        '.return-to-results'
      );

    expect(button).toBeTruthy();

    expect(
      button?.textContent?.trim()
    ).toBe('Torna ai risultati');
  });

  it('hides the results action when results are already open', () => {
    queryState.set('Drupal');
    resultsOpenState.set(true);

    fixture.detectChanges();

    const element: HTMLElement =
      fixture.nativeElement;

    expect(
      element.querySelector(
        '.return-to-results'
      )
    ).toBeNull();
  });

  it('opens the search results and focuses the search input', () => {
    queryState.set('Drupal');
    resultsOpenState.set(false);

    fixture.detectChanges();

    const element: HTMLElement =
      fixture.nativeElement;

    const button =
      element.querySelector<HTMLButtonElement>(
        '.return-to-results'
      );

    const searchInput =
      element.querySelector<HTMLInputElement>(
        '#global-search'
      );

    button?.focus();

    expect(document.activeElement).toBe(
      button
    );

    button?.click();

    expect(
      searchMock.openResults
    ).toHaveBeenCalledOnce();

    expect(document.activeElement).toBe(
      searchInput
    );
  });

  it('mostra il pulsante About me associato alla modale del profilo', () => {
    const element: HTMLElement =
      fixture.nativeElement;

    const button =
      element.querySelector<HTMLButtonElement>(
        '.about-me-button'
      );

    const dialog =
      element.querySelector<HTMLDialogElement>(
        '#about-me-dialog'
      );

    expect(button).toBeTruthy();

    expect(button?.textContent?.trim())
      .toBe('About me');

    expect(button?.getAttribute('type'))
      .toBe('button');

    expect(button?.getAttribute('aria-haspopup'))
      .toBe('dialog');

    expect(button?.getAttribute('aria-controls'))
      .toBe(dialog?.id);

    expect(dialog).toBeTruthy();

    expect(dialog?.open).toBe(false);
  });

  it('apre la modale About me quando viene premuto il pulsante', () => {
    const element: HTMLElement =
      fixture.nativeElement;

    const button =
      element.querySelector<HTMLButtonElement>(
        '.about-me-button'
      )!;

    const dialog =
      fixture.debugElement.query(
        By.directive(AboutMeDialog)
      ).componentInstance as AboutMeDialog;

    const openSpy = vi.spyOn(dialog, 'open')
      .mockImplementation(() => undefined);

    button.click();

    expect(openSpy)
      .toHaveBeenCalledOnce();

    expect(openSpy)
      .toHaveBeenCalledWith(button);
  });

});
