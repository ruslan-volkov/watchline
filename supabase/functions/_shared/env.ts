export type EnvReader = (name: string) => string | undefined;

type DenoRuntime = { Deno?: { env: { get: EnvReader } } };

export const denoEnv: EnvReader = (name) =>
  (globalThis as unknown as DenoRuntime).Deno?.env.get(name);

export function requiredEnv(name: string, read: EnvReader = denoEnv): string {
  const value = read(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
}
