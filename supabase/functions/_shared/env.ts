// Required environment variables, read once at boot. Kept free of Deno APIs so Jest can
// test it: each edge function passes its reader, `(name) => Deno.env.get(name)`.

/** Reads one environment variable, `undefined` when it is not set. */
export type EnvReader = (name: string) => string | undefined;

/** The value of `name`; throws an error naming the variable when it is missing or empty. */
export function requiredEnv(name: string, read: EnvReader): string {
  const value = read(name);
  if (!value) throw new Error(`${name} is not set`);
  return value;
}
