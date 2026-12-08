
import { TestBed } from '@angular/core/testing';
import {
  filter,
  firstValueFrom,
  of,
  Subject,
  take,
  throwError,
  toArray
} from 'rxjs';
import { vi } from 'vitest';

import { Profile } from '../models/profile.model';
import { ContentCacheService } from '../storage/content-cache.service';
import { ProfileService } from './profile.service';
import {
  ProfileRepositoryService
} from './profile-repository.service';

describe('ProfileRepositoryService', () => {
  const profileServiceMock = {
    getProfile: vi.fn()
  };

  const contentCacheMock = {
    getProfile: vi.fn(),
    setProfile: vi.fn()
  };

  const cachedProfile: Profile = {
    email: 'elena@example.com',
    github: 'https://github.com/example',
    linkedin: 'https://www.linkedin.com/in/example/',
    fullName: 'Elena Trudini',
    presentation: '<p>Presentazione precedente</p>',
    professionalRole: 'FrontEnd Developer',
    phone: '123456789',
    cvUrl: 'https://example.com/cv.pdf',
    pictureUrl: 'https://example.com/picture.png'
  };

  const remoteProfile: Profile = {
    ...cachedProfile,
    presentation: '<p>Presentazione aggiornata</p>'
  };

  beforeEach(() => {
    vi.resetAllMocks();

    contentCacheMock.getProfile
      .mockResolvedValue(null);

    contentCacheMock.setProfile
      .mockResolvedValue(undefined);

    profileServiceMock.getProfile
      .mockReturnValue(of(remoteProfile));

    TestBed.configureTestingModule({
      providers: [
        ProfileRepositoryService,
        {
          provide: ProfileService,
          useValue: profileServiceMock
        },
        {
          provide: ContentCacheService,
          useValue: contentCacheMock
        }
      ]
    });
  });

  it('non carica il profilo prima della prima sottoscrizione', () => {
    TestBed.inject(ProfileRepositoryService);

    expect(
      contentCacheMock.getProfile
    ).not.toHaveBeenCalled();

    expect(
      profileServiceMock.getProfile
    ).not.toHaveBeenCalled();
  });

  it('recupera e memorizza il profilo quando la cache è vuota', async () => {
    const service = TestBed.inject(
      ProfileRepositoryService
    );

    const result = await firstValueFrom(
      service.state$.pipe(
        take(2),
        toArray()
      )
    );

    expect(result).toEqual([
      {
        status: 'loading',
        profile: null
      },
      {
        status: 'ready',
        profile: remoteProfile
      }
    ]);

    expect(
      contentCacheMock.setProfile
    ).toHaveBeenCalledWith(remoteProfile);
  });

  it('emette prima il profilo in cache e poi quello aggiornato', async () => {
    contentCacheMock.getProfile
      .mockResolvedValue(cachedProfile);

    const service = TestBed.inject(
      ProfileRepositoryService
    );

    const result = await firstValueFrom(
      service.state$.pipe(
        take(3),
        toArray()
      )
    );

    expect(result).toEqual([
      {
        status: 'loading',
        profile: null
      },
      {
        status: 'ready',
        profile: cachedProfile
      },
      {
        status: 'ready',
        profile: remoteProfile
      }
    ]);

    expect(
      contentCacheMock.setProfile
    ).toHaveBeenCalledWith(remoteProfile);
  });

  it('condivide il profilo tra subscriber contemporanei e successivi', async () => {
    const service = TestBed.inject(
      ProfileRepositoryService
    );

    const first = firstValueFrom(
      service.state$.pipe(
        filter(state => state.status === 'ready')
      )
    );

    const second = firstValueFrom(
      service.state$.pipe(
        filter(state => state.status === 'ready')
      )
    );

    const results = await Promise.all([
      first,
      second
    ]);

    const third = await firstValueFrom(
      service.state$
    );

    expect(results).toEqual([
      {
        status: 'ready',
        profile: remoteProfile
      },
      {
        status: 'ready',
        profile: remoteProfile
      }
    ]);

    expect(third).toEqual({
      status: 'ready',
      profile: remoteProfile
    });

    expect(
      profileServiceMock.getProfile
    ).toHaveBeenCalledOnce();

    expect(
      contentCacheMock.getProfile
    ).toHaveBeenCalledOnce();
  });

  it('mantiene il profilo in cache se Drupal non è raggiungibile', async () => {
    contentCacheMock.getProfile
      .mockResolvedValue(cachedProfile);

    const response$ =
      new Subject<Profile | null>();

    profileServiceMock.getProfile
      .mockReturnValue(response$);

    const service = TestBed.inject(
      ProfileRepositoryService
    );

    await firstValueFrom(
      service.state$.pipe(
        filter(state => state.status === 'ready')
      )
    );

    response$.error(
      new Error('API unavailable')
    );

    expect(
      await firstValueFrom(service.state$)
    ).toEqual({
      status: 'ready',
      profile: cachedProfile
    });

    expect(
      contentCacheMock.setProfile
    ).not.toHaveBeenCalled();
  });

  it('recupera il profilo da Drupal se IndexedDB non è disponibile', async () => {
    contentCacheMock.getProfile
      .mockRejectedValue(
        new Error('IndexedDB unavailable')
      );

    contentCacheMock.setProfile
      .mockRejectedValue(
        new Error('IndexedDB unavailable')
      );

    const service = TestBed.inject(
      ProfileRepositoryService
    );

    const result = await firstValueFrom(
      service.state$.pipe(
        filter(state => state.status !== 'loading')
      )
    );

    expect(result).toEqual({
      status: 'ready',
      profile: remoteProfile
    });
  });

  it('invalida la cache quando Drupal non restituisce più un profilo pubblico', async () => {
    contentCacheMock.getProfile
      .mockResolvedValue(cachedProfile);

    profileServiceMock.getProfile
      .mockReturnValue(of(null));

    const service = TestBed.inject(
      ProfileRepositoryService
    );

    const result = await firstValueFrom(
      service.state$.pipe(
        take(3),
        toArray()
      )
    );

    expect(result).toEqual([
      {
        status: 'loading',
        profile: null
      },
      {
        status: 'ready',
        profile: cachedProfile
      },
      {
        status: 'not-found',
        profile: null
      }
    ]);

    expect(
      contentCacheMock.setProfile
    ).toHaveBeenCalledWith(null);
  });

  it('emette lo stato error quando non sono disponibili né la cache né Drupal', async () => {
    profileServiceMock.getProfile
      .mockReturnValue(
        throwError(() =>
          new Error('API unavailable')
        )
      );

    const service = TestBed.inject(
      ProfileRepositoryService
    );

    const result = await firstValueFrom(
      service.state$.pipe(
        filter(state => state.status !== 'loading')
      )
    );

    expect(result).toEqual({
      status: 'error',
      profile: null
    });

    expect(
      contentCacheMock.setProfile
    ).not.toHaveBeenCalled();
  });

  it('consente di ripetere il caricamento dopo un errore', async () => {
    profileServiceMock.getProfile
      .mockReturnValueOnce(
        throwError(() =>
          new Error('API unavailable')
        )
      );

    const service = TestBed.inject(
      ProfileRepositoryService
    );

    const errorState = await firstValueFrom(
      service.state$.pipe(
        filter(state => state.status === 'error')
      )
    );

    expect(errorState.status).toBe('error');

    service.retry();

    const result = await firstValueFrom(
      service.state$.pipe(
        take(2),
        toArray()
      )
    );

    expect(result).toEqual([
      {
        status: 'loading',
        profile: null
      },
      {
        status: 'ready',
        profile: remoteProfile
      }
    ]);

    expect(
      profileServiceMock.getProfile
    ).toHaveBeenCalledTimes(2);

    expect(
      contentCacheMock.setProfile
    ).toHaveBeenCalledWith(remoteProfile);
  });
});
