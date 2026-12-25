import { log } from 'node:console';
import process from 'node:process';

const { warn } = console;
const encoder = new TextEncoder();

export function print(error: unknown) {
  log(error);
  warn(error);
  globalThis.console.error(error);
  console['error'](error);
  [error].forEach(console.error);
  Deno.stderr.writeSync(encoder.encode(String(error)));
  process.stdout.write(String(error));
}
