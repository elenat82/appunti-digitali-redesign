import 'fake-indexeddb/auto';

import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Area } from '../models/area.model';
import { Article } from '../models/article.model';
import { ContentCacheService } from './content-cache.service';
import { Profile } from '../models/profile.model';

const DATABASE_NAME = 'appunti-digitali';

/**
 * Elimina il database utilizzato dai test per garantire che ogni test
 * inizi con una cache vuota.
 */
function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DATABASE_NAME);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(request.error);
    };

    request.onblocked = () => {
      reject(new Error('Impossibile eliminare il database di test.'));
    };
  });
}

function createVersion1Database(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      DATABASE_NAME,
      1
    );

    request.onupgradeneeded = () => {
      const database = request.result;

      database.createObjectStore('areas');
      database.createObjectStore('articles');
    };

    request.onsuccess = () => {
      const database = request.result;

      const transaction = database.transaction(
        ['areas', 'articles'],
        'readwrite'
      );

      transaction
        .objectStore('areas')
        .put(
          [
            {
              id: 'html',
              label: 'HTML',
              iconUrl: '/html.svg',
              weight: 0
            }
          ],
          'areas'
        );

      transaction
        .objectStore('articles')
        .put(
          [
            {
              id: 1,
              title: 'Articolo legacy',
              path: '/appunti/html/articolo-legacy',
              area: 'html',
              body: '<p>Legacy</p>',
              externalLinks: [],
              weight: 0
            }
          ],
          'html'
        );

      transaction.oncomplete = () => {
        database.close();
        resolve();
      };

      transaction.onerror = () => {
        database.close();
        reject(transaction.error);
      };
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

function createVersion2Database(
  areas: Area[],
  articles: Article[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      DATABASE_NAME,
      2
    );

    request.onupgradeneeded = () => {
      const database = request.result;

      database.createObjectStore('areas');
      database.createObjectStore('articles');
    };

    request.onsuccess = () => {
      const database = request.result;

      const transaction = database.transaction(
        ['areas', 'articles'],
        'readwrite'
      );

      transaction
        .objectStore('areas')
        .put(areas, 'areas');

      transaction
        .objectStore('articles')
        .put(articles, 'html');

      transaction.oncomplete = () => {
        database.close();
        resolve();
      };

      transaction.onerror = () => {
        database.close();
        reject(transaction.error);
      };

      transaction.onabort = () => {
        database.close();
        reject(transaction.error);
      };
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

describe('ContentCacheService', () => {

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

  beforeEach(async () => {
    TestBed.resetTestingModule();
    await deleteDatabase();
  });

  it('salva e recupera le aree', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'browser',
        },
      ],
    });

    const service = TestBed.inject(ContentCacheService);

    const areas: Area[] = [
      {
        id: 'html',
        label: 'HTML',
        iconUrl: 'https://example.com/html.svg',
        weight: 0,
      },
      {
        id: 'css',
        label: 'CSS',
        iconUrl: 'https://example.com/css.svg',
        weight: 1,
      },
    ];

    await service.setAreas(areas);

    expect(await service.getAreas()).toEqual(areas);
  });

  it('restituisce null quando la cache richiesta non esiste', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'browser',
        },
      ],
    });

    const service = TestBed.inject(ContentCacheService);

    expect(await service.getAreas()).toBeNull();
    expect(await service.getArticles('html')).toBeNull();
    expect(await service.getProfile()).toBeNull();
  });

  it('mantiene separati gli articoli delle diverse aree', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'browser',
        },
      ],
    });

    const service = TestBed.inject(ContentCacheService);

    const htmlArticles: Article[] = [
      {
        id: 1,
        title: 'HTML',
        path: 'html/html',
        area: 'html',
        body: '<p>HTML</p>',
        description: 'Descrizione SEO di prova.',
        externalLinks: [],
        weight: 0,
      },
    ];

    const cssArticles: Article[] = [
      {
        id: 2,
        title: 'CSS',
        path: 'css/css',
        area: 'css',
        body: '<p>CSS</p>',
        description: 'Descrizione SEO di prova.',
        externalLinks: [],
        weight: 0,
      },
    ];

    await service.setArticles('html', htmlArticles);
    await service.setArticles('css', cssArticles);

    expect(await service.getArticles('html')).toEqual(htmlArticles);
    expect(await service.getArticles('css')).toEqual(cssArticles);
  });

  it('non accede a IndexedDB durante il rendering server-side', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'server',
        },
      ],
    });

    const service = TestBed.inject(ContentCacheService);
    const openSpy = vi.spyOn(indexedDB, 'open');

    expect(await service.getAreas()).toBeNull();
    expect(await service.getArticles('html')).toBeNull();
    expect(await service.getProfile()).toBeNull();

    await expect(service.setAreas([])).resolves.toBeUndefined();
    await expect(service.setArticles('html', [])).resolves.toBeUndefined();
    await expect(service.setProfile(mockProfile)).resolves.toBeUndefined();

    expect(openSpy).not.toHaveBeenCalled();
  });

  it('invalida gli articoli salvati con la versione precedente del database', async () => {
    await createVersion1Database();

    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'browser'
        }
      ]
    });

    const service = TestBed.inject(
      ContentCacheService
    );

    expect(
      await service.getAreas()
    ).toEqual([
      {
        id: 'html',
        label: 'HTML',
        iconUrl: '/html.svg',
        weight: 0
      }
    ]);

    expect(
      await service.getArticles('html')
    ).toBeNull();

    expect(await service.getProfile()).toBeNull();

    await service.setProfile(mockProfile);

    expect(await service.getProfile()).toEqual(mockProfile);
  });

  it('salva e recupera il profilo pubblico', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'browser'
        }
      ]
    });

    const service = TestBed.inject(ContentCacheService);

    await service.setProfile(mockProfile);

    expect(await service.getProfile()).toEqual(mockProfile);
  });

  it('sostituisce il profilo precedentemente memorizzato', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'browser'
        }
      ]
    });

    const service = TestBed.inject(ContentCacheService);

    const updatedProfile: Profile = {
      ...mockProfile,
      professionalRole: 'Drupal Developer',
      presentation: '<p>Nuova presentazione</p>'
    };

    await service.setProfile(mockProfile);
    await service.setProfile(updatedProfile);

    expect(await service.getProfile()).toEqual(updatedProfile);
  });

  it('invalida il profilo memorizzato quando non è più disponibile', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'browser'
        }
      ]
    });

    const service = TestBed.inject(ContentCacheService);

    await service.setProfile(mockProfile);

    expect(await service.getProfile()).toEqual(mockProfile);

    await service.setProfile(null);

    expect(await service.getProfile()).toBeNull();
  });


  it('aggiunge lo store del profilo senza invalidare aree e articoli della versione 2', async () => {
    const areas: Area[] = [
      {
        id: 'html',
        label: 'HTML',
        iconUrl: '/html.svg',
        weight: 0
      }
    ];

    const articles: Article[] = [
      {
        id: 1,
        title: 'Introduzione a HTML',
        path: '/appunti/html/introduzione',
        area: 'html',
        body: '<p>Introduzione</p>',
        description: 'Descrizione SEO di prova.',
        externalLinks: [],
        weight: 0
      }
    ];

    await createVersion2Database(
      areas,
      articles
    );

    TestBed.configureTestingModule({
      providers: [
        {
          provide: PLATFORM_ID,
          useValue: 'browser'
        }
      ]
    });

    const service = TestBed.inject(
      ContentCacheService
    );

    // L'apertura del database attiva la migrazione
    // dalla versione 2 alla versione 3.
    expect(await service.getAreas()).toEqual(areas);

    // Gli articoli della versione 2 devono essere
    // preservati perché il loro schema non è cambiato.
    expect(
      await service.getArticles('html')
    ).toEqual(articles);

    // Il nuovo store deve essere inizialmente vuoto.
    expect(await service.getProfile()).toBeNull();

    // Il nuovo store deve essere utilizzabile.
    await service.setProfile(mockProfile);

    expect(
      await service.getProfile()
    ).toEqual(mockProfile);

    // Il salvataggio del profilo non deve alterare
    // gli altri object store.
    expect(await service.getAreas()).toEqual(areas);

    expect(
      await service.getArticles('html')
    ).toEqual(articles);
  });

});
