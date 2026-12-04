// Required environment variables, read once at boot. Reaches Deno through `globalThis`
// rather than the `Deno` global, so Jest can load it and test it.

/** Reads one environment variable, `undefined` when it is not set. */
export type EnvReader = (name: string) => string | undefined;

type DenoRuntime = { Deno?: { env: { get: EnvReader } } };

const denoEnv: EnvReader = (name) => (globalThis as unknown as DenoRuntime).Deno?.env.get(name);

/** The value of `name`, read from Deno.env unless given another reader; throws an error naming the variable when it is missing or empty. */
export function requiredEnv(name: string, read: EnvReader = denoEnv): string {
  const value = read(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
}
