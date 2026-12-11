import { areaOf, redirectFor } from './guard';

describe('areaOf', () => {
  it.each([
    [[], 'root'],
    [['(auth)', 'sign-in'], 'auth'],
    [['(auth)', 'sign-up'], 'auth'],
    [['(auth)', 'confirm'], 'auth'],
    [['(auth)', 'onboarding'], 'onboarding'],
    [['(tabs)'], 'app'],
    [['(tabs)', 'library'], 'app'],
    [['media', '[id]'], 'app'],
    [['search'], 'app'],
  ])('places %j in %s', (segments, area) => {
    expect(areaOf(segments)).toBe(area);
  });
});

describe('redirectFor', () => {
  it.each([
    ['signIn', '/(auth)/sign-in'],
    ['onboarding', '/(auth)/onboarding'],
    ['app', '/(tabs)'],
    ['wait', null],
    ['error', null],
    ['stay', null],
  ] as const)('sends %s to %s', (destination, href) => {
    expect(redirectFor(destination)).toBe(href);
  });
});
