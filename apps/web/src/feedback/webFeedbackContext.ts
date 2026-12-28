import type { AppEnv, FeedbackContext } from '@watchline/client';

export interface WebBuild {
  release: string;
  appEnv: AppEnv;
}

const SHORT_RELEASE_LENGTH = 12;

const BROWSERS_MOST_SPECIFIC_FIRST: readonly [name: string, version: RegExp][] = [
  ['Edge', /Edg(?:e|A|iOS)?\/(\d+)/],
  ['Opera', /OPR\/(\d+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
  ['Safari', /Version\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari\//],
];

function browserOf(userAgent: string): { os: string; osVersion: string } {
  for (const [name, version] of BROWSERS_MOST_SPECIFIC_FIRST) {
    const major = version.exec(userAgent)?.[1];
    if (major) return { os: name, osVersion: major };
  }
  return { os: 'unknown', osVersion: 'unknown' };
}

function routeTemplate(route: string | null): string | null {
  return route === null ? null : route.replace(/\$([^/]+)/g, ':$1');
}

export function webFeedbackContext({
  build,
  userAgent,
  route,
}: {
  build: WebBuild;
  userAgent: string;
  route: string | null;
}): FeedbackContext {
  return {
    app: 'web',
    appVersion: build.release.slice(0, SHORT_RELEASE_LENGTH),
    ...browserOf(userAgent),
    screen: routeTemplate(route),
    appEnv: build.appEnv,
  };
}
