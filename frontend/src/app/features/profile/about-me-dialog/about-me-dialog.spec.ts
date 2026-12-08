
import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { BehaviorSubject } from 'rxjs';
import { vi } from 'vitest';

import { Profile } from '../../../core/models/profile.model';
import {
  ProfileRepositoryService,
  ProfileState
} from '../../../core/data-access/profile-repository.service';
import { EmailActions } from '../../../shared/components/email-actions/email-actions';

import { AboutMeDialog } from './about-me-dialog';

describe('AboutMeDialog', () => {
  let fixture: ComponentFixture<AboutMeDialog>;

  let profileState$: BehaviorSubject<ProfileState>;

  let dialog: HTMLDialogElement;
  let opener: HTMLButtonElement;

  const retryMock = vi.fn();

  const mockProfile: Profile = {
    email: 'elena@example.com',
    github: 'https://github.com/example',
    linkedin: 'https://www.linkedin.com/in/example/',
    fullName: 'Elena Trudini',
    presentation: '<p>Presentazione</p>',
    professionalRole: 'FrontEnd Developer',
    phone: '123456789',
    cvUrl: 'https://example.com/cv.pdf',
    pictureUrl: 'https://example.com/picture.png'
  };

  /**
   * Simula l'apertura nativa del dialog
   * nell'ambiente di test.
   */
  const showModalMock = vi.fn(() => {
    dialog.setAttribute('open', '');
  });

  /**
   * Simula la chiusura nativa del dialog
   * e la conseguente emissione dell'evento close.
   */
  const closeMock = vi.fn(() => {
    dialog.removeAttribute('open');

    dialog.dispatchEvent(
      new Event('close')
    );
  });

  /**
   * Apre la modale utilizzando il pulsante
   * predisposto per il ripristino del focus.
   */
  function openDialog(): void {
    opener.focus();

    fixture.componentInstance.open(opener);

    fixture.detectChanges();
  }

  beforeEach(async () => {
    vi.clearAllMocks();

    profileState$ =
      new BehaviorSubject<ProfileState>({
        status: 'loading',
        profile: null
      });

    await TestBed.configureTestingModule({
      imports: [AboutMeDialog],
      providers: [
        {
          provide: ProfileRepositoryService,
          useValue: {
            state$: profileState$.asObservable(),
            retry: retryMock
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(
      AboutMeDialog
    );

    fixture.detectChanges();

    dialog = fixture.nativeElement.querySelector(
      'dialog'
    );

    Object.defineProperties(dialog, {
      showModal: {
        configurable: true,
        value: showModalMock
      },
      close: {
        configurable: true,
        value: closeMock
      }
    });

    opener = document.createElement('button');
    opener.type = 'button';
    opener.textContent = 'About me';

    document.body.appendChild(opener);
  });

  afterEach(() => {
    profileState$.complete();

    opener.remove();
  });

  it('should create', () => {
    expect(
      fixture.componentInstance
    ).toBeTruthy();

    expect(dialog.open).toBe(false);

    // Il contenuto del profilo non deve essere
    // presente nel DOM quando la modale è chiusa.
    expect(
      dialog.querySelector('.profile')
    ).toBeNull();
  });

  it('espone un titolo accessibile e un pulsante di chiusura', () => {
    const title =
      dialog.querySelector<HTMLHeadingElement>(
        '#about-me-title'
      );

    const closeButton =
      dialog.querySelector<HTMLButtonElement>(
        '.dialog-close'
      );

    expect(title?.textContent?.trim())
      .toBe('About me');

    expect(
      dialog.getAttribute('aria-labelledby')
    ).toBe('about-me-title');

    expect(
      closeButton?.getAttribute('aria-label')
    ).toBe('Chiudi About me');

    expect(
      closeButton?.hasAttribute('autofocus')
    ).toBe(true);
  });

  it('apre la modale e renderizza la sezione del profilo', () => {
    openDialog();

    expect(showModalMock)
      .toHaveBeenCalledOnce();

    expect(dialog.open).toBe(true);

    expect(
      dialog.querySelector('.profile')
    ).toBeTruthy();

    expect(retryMock)
      .not.toHaveBeenCalled();
  });

  it('non tenta di aprire nuovamente una modale già aperta', () => {
    openDialog();
    openDialog();

    expect(showModalMock)
      .toHaveBeenCalledOnce();
  });

  it('mostra il loader durante il caricamento del profilo', () => {
    openDialog();

    const section =
      dialog.querySelector('.profile');

    expect(
      section?.getAttribute('aria-busy')
    ).toBe('true');

    expect(
      section?.querySelector(
        'app-loading-indicator'
      )
    ).toBeTruthy();
  });

  it('mostra il profilo pubblico quando disponibile', () => {
    profileState$.next({
      status: 'ready',
      profile: mockProfile
    });

    openDialog();

    const section =
      dialog.querySelector('.profile');

    expect(section?.textContent)
      .toContain(mockProfile.fullName);

    expect(section?.textContent)
      .toContain(mockProfile.professionalRole);

    expect(
      section
        ?.querySelector('.profile-presentation')
        ?.innerHTML
    ).toBe(mockProfile.presentation);

    const picture =
      section?.querySelector<HTMLImageElement>(
        '.profile-picture'
      );

    expect(picture?.getAttribute('src'))
      .toBe(mockProfile.pictureUrl);

    expect(picture?.getAttribute('alt'))
      .toBe(mockProfile.fullName);

    const emailActionsDebugElement =
      fixture.debugElement.query(
        By.directive(EmailActions)
      );

    expect(emailActionsDebugElement)
      .toBeTruthy();

    const emailActions =
      emailActionsDebugElement
        .componentInstance as EmailActions;

    expect(emailActions.email())
      .toBe(mockProfile.email);

    const links = Array.from(
      section?.querySelectorAll('a') ?? []
    ).map(
      link => link.getAttribute('href')
    );

    expect(links).toContain(
      'tel:' + mockProfile.phone
    );

    expect(links).toContain(
      mockProfile.linkedin
    );

    expect(links).toContain(
      mockProfile.github
    );

    expect(
      section
        ?.querySelector('.profile-cv')
        ?.getAttribute('href')
    ).toBe(mockProfile.cvUrl);

    expect(
      section?.getAttribute('aria-busy')
    ).toBe('false');

    expect(
      section?.querySelector(
        'app-loading-indicator'
      )
    ).toBeNull();
  });

  it('mostra lo stato not-found senza pulsante di retry', () => {
    profileState$.next({
      status: 'not-found',
      profile: null
    });

    openDialog();

    const section =
      dialog.querySelector('.profile');

    expect(section?.textContent)
      .toContain('Profilo non disponibile.');

    expect(
      section?.querySelector('.profile-retry')
    ).toBeNull();

    expect(
      section?.getAttribute('aria-busy')
    ).toBe('false');
  });

  it('mostra il messaggio di errore e il pulsante di retry', () => {
    profileState$.next({
      status: 'error',
      profile: null
    });

    openDialog();

    const section =
      dialog.querySelector('.profile');

    const status =
      section?.querySelector('[role="status"]');

    expect(status?.textContent)
      .toContain(
        'Impossibile caricare i contatti.'
      );

    expect(
      section?.querySelector('.profile-retry')
    ).toBeTruthy();
  });

  it('delega il retry al repository e aggiorna la visualizzazione del profilo', () => {
    profileState$.next({
      status: 'error',
      profile: null
    });

    openDialog();

    const retryButton =
      dialog.querySelector<HTMLButtonElement>(
        '.profile-retry'
      );

    expect(retryButton).toBeTruthy();

    retryButton?.click();

    fixture.detectChanges();

    expect(retryMock)
      .toHaveBeenCalledOnce();

    const liveRegion =
      dialog.querySelector(
        '[aria-live="polite"]'
      );

    expect(liveRegion?.textContent?.trim())
      .toBe('Ricaricamento del profilo...');

    // Il repository comunica che il nuovo
    // caricamento è in corso.
    profileState$.next({
      status: 'loading',
      profile: null
    });

    fixture.detectChanges();

    expect(
      dialog.querySelector(
        'app-loading-indicator'
      )
    ).toBeTruthy();

    // Il repository restituisce il profilo.
    profileState$.next({
      status: 'ready',
      profile: mockProfile
    });

    fixture.detectChanges();

    expect(dialog.textContent)
      .toContain(mockProfile.fullName);

    expect(
      dialog.querySelector(
        'app-loading-indicator'
      )
    ).toBeNull();

    expect(
      dialog.querySelector('.profile-retry')
    ).toBeNull();
  });

  it('aggiorna il profilo quando il repository emette nuovi dati', () => {
    profileState$.next({
      status: 'ready',
      profile: mockProfile
    });

    openDialog();

    const updatedProfile: Profile = {
      ...mockProfile,
      professionalRole: 'Drupal Developer',
      presentation: '<p>Nuova presentazione</p>',
      email: 'updated@example.com'
    };

    profileState$.next({
      status: 'ready',
      profile: updatedProfile
    });

    fixture.detectChanges();

    expect(dialog.textContent)
      .toContain(updatedProfile.professionalRole);

    expect(
      dialog
        .querySelector('.profile-presentation')
        ?.innerHTML
    ).toBe(updatedProfile.presentation);

    const emailActions =
      fixture.debugElement.query(
        By.directive(EmailActions)
      ).componentInstance as EmailActions;

    expect(emailActions.email())
      .toBe(updatedProfile.email);
  });

  it('chiude la modale tramite il pulsante e ripristina il focus', () => {
    openDialog();

    const closeButton =
      dialog.querySelector<HTMLButtonElement>(
        '.dialog-close'
      );

    closeButton?.focus();
    closeButton?.click();

    fixture.detectChanges();

    expect(closeMock)
      .toHaveBeenCalledOnce();

    expect(dialog.open).toBe(false);

    expect(
      dialog.querySelector('.profile')
    ).toBeNull();

    expect(document.activeElement)
      .toBe(opener);
  });

  it('gestisce la chiusura nativa della modale e ripristina il focus', () => {
    openDialog();

    // Simula una chiusura gestita dal browser,
    // ad esempio in seguito alla pressione di Escape.
    dialog.removeAttribute('open');

    dialog.dispatchEvent(
      new Event('close')
    );

    fixture.detectChanges();

    expect(dialog.open).toBe(false);

    expect(
      dialog.querySelector('.profile')
    ).toBeNull();

    expect(document.activeElement)
      .toBe(opener);

    expect(closeMock)
      .not.toHaveBeenCalled();
  });

  it('riutilizza il profilo disponibile alle successive aperture senza richiedere un retry', () => {
    profileState$.next({
      status: 'ready',
      profile: mockProfile
    });

    openDialog();

    expect(dialog.textContent)
      .toContain(mockProfile.fullName);

    dialog.close();

    fixture.detectChanges();

    expect(
      dialog.querySelector('.profile')
    ).toBeNull();

    const updatedProfile: Profile = {
      ...mockProfile,
      professionalRole: 'Drupal Developer'
    };

    // Il repository può aggiornare i dati
    // anche mentre la modale è chiusa.
    profileState$.next({
      status: 'ready',
      profile: updatedProfile
    });

    fixture.detectChanges();

    expect(
      dialog.querySelector('.profile')
    ).toBeNull();

    openDialog();

    expect(dialog.textContent)
      .toContain(updatedProfile.professionalRole);

    expect(showModalMock)
      .toHaveBeenCalledTimes(2);

    expect(retryMock)
      .not.toHaveBeenCalled();
  });
});
