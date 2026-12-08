
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import {
  ProfileRepositoryService,
  ProfileState
} from '../../../core/data-access/profile-repository.service';
import { LoadingIndicator } from '../../../shared/components/loading-indicator/loading-indicator';
import { EmailActions } from '../../../shared/components/email-actions/email-actions';

/**
 * Modale contenente il profilo pubblico, i contatti
 * e il curriculum dell'autrice del sito.
 */
@Component({
  selector: 'app-about-me-dialog',
  imports: [LoadingIndicator, EmailActions],
  templateUrl: './about-me-dialog.html',
  styleUrl: './about-me-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AboutMeDialog {
  private readonly profileRepository =
    inject(ProfileRepositoryService);

  private readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  private opener: HTMLButtonElement | null = null;

  protected readonly isOpen = signal(false);

  protected readonly accessibilityStatus = signal('');

  /**
   * Stato del profilo condiviso con il footer.
   * L'apertura della modale non avvia una nuova richiesta al backend.
   */
  protected readonly profileState = toSignal(
    this.profileRepository.state$,
    {
      initialValue: {
        status: 'loading',
        profile: null
      } satisfies ProfileState
    }
  );

  /**
   * Apre la modale e memorizza il pulsante sul quale ripristinare il focus alla chiusura.
   */
  open(opener: HTMLButtonElement): void {
    const dialog = this.dialog().nativeElement;

    if (dialog.open) {
      return;
    }

    this.opener = opener;
    this.accessibilityStatus.set('');

    dialog.showModal();
    this.isOpen.set(true);
  }

  /**
   * Chiude la modale.
   */
  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /**
   * Aggiorna lo stato della modale e ripristina il focus sul pulsante di apertura,
   * anche in caso di chiusura tramite Escape.
   */
  protected onClose(): void {
    this.isOpen.set(false);

    if (this.opener?.isConnected) {
      this.opener.focus();
    }

    this.opener = null;
  }

  /**
   * Richiede al repository condiviso un nuovo tentativo di caricamento dopo un errore.
   */
  protected retryProfile(): void {
    this.accessibilityStatus.set(
      'Ricaricamento del profilo...'
    );

    this.profileRepository.retry();
  }
}
