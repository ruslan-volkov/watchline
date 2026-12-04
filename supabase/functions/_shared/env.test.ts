import { requiredEnv } from './env';

/** A runtime environment holding only `vars`, read the way Deno.env.get reads. */
function environment(vars: Record<string, string>) {
  return (name: string): string | undefined => vars[name];
}

describe('requiredEnv', () => {
  it('returns the value of a variable that is set', () => {
    const read = environment({ SUPABASE_URL: 'http://localhost:54321' });

    expect(requiredEnv('SUPABASE_URL', read)).toBe('http://localhost:54321');
  });

  it('throws an error naming a variable that is not set', () => {
    const read = environment({ SUPABASE_URL: 'http://localhost:54321' });

    expect(() => requiredEnv('SUPABASE_SERVICE_ROLE_KEY', read)).toThrow(
      'SUPABASE_SERVICE_ROLE_KEY is not set',
    );
  });

  it('throws an error naming a variable that is set but empty', () => {
    const read = environment({ SUPABASE_ANON_KEY: '' });

    expect(() => requiredEnv('SUPABASE_ANON_KEY', read)).toThrow('SUPABASE_ANON_KEY is not set');
  });
});

describe('requiredEnv without a reader', () => {
  const runtime = globalThis as { Deno?: unknown };

  afterEach(() => {
    delete runtime.Deno;
  });

  it('reads the variable from Deno.env', () => {
    runtime.Deno = { env: { get: environment({ SUPABASE_URL: 'http://localhost:54321' }) } };

    expect(requiredEnv('SUPABASE_URL')).toBe('http://localhost:54321');
  });
});
