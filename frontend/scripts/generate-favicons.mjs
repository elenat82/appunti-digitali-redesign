import {
  mkdir,
  readdir,
  unlink,
  writeFile
} from 'node:fs/promises';

import {
  dirname,
  join
} from 'node:path';

import {
  fileURLToPath
} from 'node:url';

import {
  JSDOM
} from 'jsdom';

const SITE_BASE_URL =
  'https://www.appunti-digitali.it';

const DEFAULT_API_BASE_URL =
  'https://cms.appunti-digitali.it';

const FAVICON_API_BASE_URL =
  'https://a.favicon.im';

const frontendRoot =
  fileURLToPath(
    new URL(
      '..',
      import.meta.url
    )
  );

const faviconDirectory =
  join(
    frontendRoot,
    'public',
    'assets',
    'favicons'
  );

const generatedMapPath =
  join(
    frontendRoot,
    'src',
    'app',
    'core',
    'generated',
    'external-link-favicons.ts'
  );

const argumentsMap =
  new Map(
    process.argv
      .slice(2)
      .map((argument) => {
        const separatorIndex =
          argument.indexOf('=');

        if (separatorIndex === -1) {
          return [
            argument,
            'true'
          ];
        }

        return [
          argument.slice(
            0,
            separatorIndex
          ),
          argument.slice(
            separatorIndex + 1
          )
        ];
      })
  );

const apiBaseUrl =
  argumentsMap.get(
    '--api-base-url'
  ) ??
  DEFAULT_API_BASE_URL;

const refresh =
  argumentsMap.has(
    '--refresh'
  );

function normalizeHostname(
  hostname
) {
  return hostname
    .toLowerCase()
    .replace(/\.$/, '');
}

function isExternalUrl(
  value
) {
  try {
    const url =
      new URL(
        value,
        SITE_BASE_URL
      );

    if (
      url.protocol !== 'http:' &&
      url.protocol !== 'https:'
    ) {
      return false;
    }

    const hostname =
      normalizeHostname(
        url.hostname
      );

    const siteHostname =
      normalizeHostname(
        new URL(
          SITE_BASE_URL
        ).hostname
      );

    const baseSiteHostname =
      siteHostname.replace(
        /^www\./,
        ''
      );

    return (
      hostname !== baseSiteHostname &&
      hostname !== `www.${baseSiteHostname}` &&
      !hostname.endsWith(
        `.${baseSiteHostname}`
      )
    );
  }
  catch {
    return false;
  }
}

function getHostname(
  value
) {
  try {
    return normalizeHostname(
      new URL(
        value,
        SITE_BASE_URL
      ).hostname
    );
  }
  catch {
    return null;
  }
}

async function fetchJson(
  url
) {
  const response =
    await fetch(url);

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status} per ${url}`
    );
  }

  return response.json();
}

function collectUrlsFromBody(
  body
) {
  const document =
    new JSDOM(body)
      .window
      .document;

  return Array.from(
    document.querySelectorAll(
      'a[href]'
    )
  )
    .map(
      (link) =>
        link.getAttribute('href')
    )
    .filter(
      (url) =>
        typeof url === 'string'
    );
}

async function collectExternalHostnames() {
  const areas =
    await fetchJson(
      `${apiBaseUrl}/api/areas`
    );

  const hostnames =
    new Set();

  for (const area of areas) {
    const articles =
      await fetchJson(
        `${apiBaseUrl}/api/articles/${encodeURIComponent(area.id)}`
      );

    for (const article of articles) {
      const urls = [
        ...(
          article.externalLinks ?? []
        ).map(
          (link) =>
            link.url
        ),
        ...collectUrlsFromBody(
          article.body ?? ''
        )
      ];

      for (const url of urls) {
        if (
          !url ||
          !isExternalUrl(url)
        ) {
          continue;
        }

        const hostname =
          getHostname(url);

        if (hostname) {
          hostnames.add(
            hostname
          );
        }
      }
    }
  }

  return Array
    .from(hostnames)
    .sort();
}

function extensionForContentType(
  contentType
) {
  const normalized =
    contentType
      .split(';')[0]
      .trim()
      .toLowerCase();

  switch (normalized) {
    case 'image/png':
      return 'png';

    case 'image/svg+xml':
      return 'svg';

    case 'image/x-icon':
    case 'image/vnd.microsoft.icon':
      return 'ico';

    case 'image/jpeg':
      return 'jpg';

    case 'image/webp':
      return 'webp';

    case 'image/gif':
      return 'gif';

    default:
      return null;
  }
}

function safeFilename(
  hostname
) {
  return hostname.replace(
    /[^a-z0-9.-]/gi,
    '_'
  );
}

async function findCachedFavicon(
  hostname
) {
  const files =
    await readdir(
      faviconDirectory
    );

  const prefix =
    `${safeFilename(hostname)}.`;

  return (
    files.find(
      (file) =>
        file.startsWith(prefix)
    ) ??
    null
  );
}

async function downloadFavicon(
  hostname
) {
  const response =
    await fetch(
      `${FAVICON_API_BASE_URL}/${encodeURIComponent(hostname)}?larger=true&throw-error-on-404=true`
    );

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}`
    );
  }

  const extension =
    extensionForContentType(
      response.headers.get(
        'content-type'
      ) ?? ''
    );

  if (!extension) {
    throw new Error(
      'Formato immagine non supportato'
    );
  }

  const filename =
    `${safeFilename(hostname)}.${extension}`;

  const buffer =
    Buffer.from(
      await response.arrayBuffer()
    );

  await writeFile(
    join(
      faviconDirectory,
      filename
    ),
    buffer
  );

  return filename;
}

async function generate() {
  await mkdir(
    faviconDirectory,
    {
      recursive: true
    }
  );

  await mkdir(
    dirname(
      generatedMapPath
    ),
    {
      recursive: true
    }
  );

  const hostnames =
    await collectExternalHostnames();

  console.log(
    `Found ${hostnames.length} external domains.`
  );

  const faviconMap = {};
  const usedFiles =
    new Set();

  for (const hostname of hostnames) {
    try {
      let filename = null;

      if (!refresh) {
        filename =
          await findCachedFavicon(
            hostname
          );
      }

      if (!filename) {
        filename =
          await downloadFavicon(
            hostname
          );

        console.log(
          `Downloaded favicon: ${hostname}`
        );
      }

      usedFiles.add(
        filename
      );

      faviconMap[hostname] =
        `/assets/favicons/${filename}`;
    }
    catch (error) {
      console.warn(
        `Favicon unavailable for ${hostname}:`,
        error instanceof Error
          ? error.message
          : error
      );
    }
  }

  const existingFiles =
    await readdir(
      faviconDirectory
    );

  for (
    const file
    of existingFiles
  ) {
    if (
      usedFiles.has(file)
    ) {
      continue;
    }

    await unlink(
      join(
        faviconDirectory,
        file
      )
    );
  }

  const generatedSource = `/**
 * Mappa delle favicon self-hosted dei domini esterni.
 *
 * File generato automaticamente da scripts/generate-favicons.mjs.
 * Non modificare manualmente.
 */
export const EXTERNAL_LINK_FAVICONS:
  Readonly<Record<string, string>> =
${JSON.stringify(faviconMap, null, 2)};
`;

  await writeFile(
    generatedMapPath,
    generatedSource,
    'utf8'
  );

  console.log(
    `Generated favicon map with ${Object.keys(faviconMap).length} entries.`
  );
}

await generate();
