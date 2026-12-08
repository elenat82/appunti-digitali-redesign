
import {
  inject,
  Injectable
} from '@angular/core';
import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';
import {
  catchError,
  concat,
  defer,
  EMPTY,
  from,
  map,
  Observable,
  of,
  shareReplay,
  startWith,
  Subject,
  switchMap,
  tap
} from 'rxjs';

import { Profile } from '../models/profile.model';
import { ContentCacheService } from '../storage/content-cache.service';
import { ProfileService } from './profile.service';

export type ProfileState =
  | { status: 'loading'; profile: null }
  | { status: 'ready'; profile: Profile }
  | { status: 'not-found'; profile: null }
  | { status: 'error'; profile: null };

/**
 * Coordina il recupero del profilo pubblico tra IndexedDB e API Drupal.
 *
 * Il profilo viene condiviso tra i componenti dell'applicazione per evitare richieste HTTP
 * duplicate.
 *
 * Quando disponibile, la copia locale viene emessa prima del profilo aggiornato da Drupal.
 */
@Injectable({
  providedIn: 'root'
})
export class ProfileRepositoryService {
  private readonly profileService =
    inject(ProfileService);

  private readonly contentCache =
    inject(ContentCacheService);

  private readonly retry$ = new Subject<void>();

  /**
   * Stato condiviso del profilo pubblico.
   *
   * Il primo subscriber avvia il caricamento. I subscriber successivi ricevono l'ultimo
   * stato disponibile senza ripetere la richiesta.
   */
  readonly state$: Observable<ProfileState> =
    this.retry$.pipe(
      startWith(undefined),
      switchMap(() =>
        this.loadProfile().pipe(
          startWith<ProfileState>({
            status: 'loading',
            profile: null
          })
        )
      ),
      takeUntilDestroyed(),
      shareReplay({
        bufferSize: 1,
        refCount: false
      })
    );

  /**
   * Avvia un nuovo tentativo di recupero del profilo dopo un errore.
   */
  retry(): void {
    this.retry$.next();
  }

  /**
   * Recupera prima il profilo dalla cache locale e successivamente da Drupal.
   *
   * Un errore di IndexedDB non impedisce l'accesso al backend. Se Drupal non è
   * raggiungibile, l'eventuale copia locale rimane utilizzabile.
   */
  private loadProfile(): Observable<ProfileState> {
    return defer(() =>
      from(this.contentCache.getProfile())
    ).pipe(
      catchError(() => of(null)),
      switchMap((cachedProfile) => {
        const remoteProfile$ = defer(() =>
          this.profileService.getProfile()
        ).pipe(
          tap((profile) => {
            this.persistProfile(profile);
          }),
          map((profile): ProfileState =>
            profile !== null
              ? {
                status: 'ready',
                profile
              }
              : {
                status: 'not-found',
                profile: null
              }
          ),
          catchError(() =>
            cachedProfile !== null
              ? EMPTY
              : of<ProfileState>({
                status: 'error',
                profile: null
              })
          )
        );

        return cachedProfile !== null
          ? concat(
            of<ProfileState>({
              status: 'ready',
              profile: cachedProfile
            }),
            remoteProfile$
          )
          : remoteProfile$;
      })
    );
  }

  /**
   * Aggiorna la cache persistente senza ritardare la visualizzazione del profilo.
   *
   * Una risposta valida senza profilo invalida l'eventuale copia precedentemente salvata.
   */
  private persistProfile(
    profile: Profile | null
  ): void {
    void this.contentCache
      .setProfile(profile)
      .catch(() => undefined);
  }
}
