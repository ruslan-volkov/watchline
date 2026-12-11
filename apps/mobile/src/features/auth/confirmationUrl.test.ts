import { confirmationUrl } from './confirmationUrl';

/** The app config the running build was made from, as expo-constants reports it. */
const build: { expoConfig: { scheme?: string; hostUri?: string } } = { expoConfig: {} };

jest.mock('expo-constants', () => ({
  __esModule: true,
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
  default: {
    executionEnvironment: 'standalone',
    get expoConfig() {
      return build.expoConfig;
    },
  },
}));

describe('confirmationUrl', () => {
  it.each(['watchlinedev', 'watchlinestaging', 'watchline'])(
    'leads the confirmation link back into the running build, by its scheme (%s)',
    (scheme) => {
      build.expoConfig = { scheme };

      expect(confirmationUrl()).toBe(`${scheme}://confirm`);
    },
  );

  it('leaves out the development server a dev build loads its code from', () => {
    build.expoConfig = { scheme: 'watchlinedev', hostUri: '192.168.1.20:8081' };

    expect(confirmationUrl()).toBe('watchlinedev://confirm');
  });
});
