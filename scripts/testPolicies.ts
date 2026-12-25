import { execFile } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import {
  type MutantResult,
  mutantsOf,
  overlappingPolicies,
  type Policy,
  type PolicyMutant,
  policiesQuery,
  policyReport,
  testFileFails,
} from './policyMutants';

type Finished = { exitCode: number; output: string };
type TestFile = { name: string; source: string };

const projectDir = resolve(process.argv[2] ?? '.');
const testsDir = join(projectDir, 'supabase/tests/database');
const projectId = `watchline-policies-${process.pid}`;
const container = `supabase_db_${projectId}`;
const testsInContainer = '/tmp/policy-tests';
const template = 'policy_template';

function run(command: string, args: string[], env: NodeJS.ProcessEnv = {}): Promise<Finished> {
  return new Promise((done, fail) => {
    execFile(
      command,
      args,
      { env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const output = stdout + stderr;
        if (!error) done({ exitCode: 0, output });
        else if (typeof error.code === 'number') done({ exitCode: error.code, output });
        else fail(error);
      },
    );
  });
}

async function mustRun(...command: Parameters<typeof run>): Promise<string> {
  const { exitCode, output } = await run(...command);
  if (exitCode !== 0) throw new Error(`${command[0]} exited with ${exitCode}:\n${output}`);
  return output;
}

const psqlArgs = (user: string, database: string, args: string[]): string[] => [
  ...['exec', container, 'psql', '-U', user, '-d', database],
  ...['-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1', ...args],
];

const asAdmin = (...statements: string[]): Promise<string> =>
  mustRun(
    'docker',
    psqlArgs(
      'supabase_admin',
      'template1',
      statements.flatMap((sql) => ['-c', sql]),
    ),
  );

const asOwner = (database: string, sql: string): Promise<string> =>
  mustRun('docker', psqlArgs('postgres', database, ['-c', sql]));

function freePort(): Promise<number> {
  return new Promise((done, fail) => {
    const server = createServer();
    server.once('error', fail);
    server.listen(0, () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === 'object') done(address.port);
        else fail(new Error('No free port for the database.'));
      });
    });
  });
}

async function startDatabase(): Promise<void> {
  await mustRun('supabase', ['db', 'start', '--workdir', projectDir], {
    SUPABASE_PROJECT_ID: projectId,
    SUPABASE_DB_PORT: String(await freePort()),
  });
  await mustRun('docker', ['cp', '-q', testsDir, `${container}:${testsInContainer}`]);
  await asAdmin(
    'alter database postgres allow_connections false',
    "select pg_terminate_backend(pid) from pg_stat_activity where datname = 'postgres'",
    `create database ${template} template postgres owner postgres`,
  );
  await asOwner(template, 'create extension if not exists pgtap with schema extensions');
}

const stopDatabase = (): Promise<string> =>
  mustRun('supabase', ['stop', '--project-id', projectId, '--no-backup']);

async function withCopy<T>(name: string, use: (database: string) => Promise<T>): Promise<T> {
  await asAdmin(`create database ${name} template ${template} owner postgres`);
  try {
    return await use(name);
  } finally {
    await asAdmin(`drop database ${name} with (force)`);
  }
}

const runTestFile = (database: string, { name }: TestFile): Promise<Finished> =>
  run('docker', psqlArgs('postgres', database, ['-f', `${testsInContainer}/${name}`]));

async function inParallel<T, R>(items: T[], work: (item: T, index: number) => Promise<R>) {
  const results: R[] = [];
  const queue = items.entries();
  const worker = async () => {
    for (const [index, item] of queue) results[index] = await work(item, index);
  };
  await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, worker));
  return results;
}

async function requirePassingTests(files: TestFile[]): Promise<void> {
  await inParallel(files, (file, index) =>
    withCopy(`unchanged_${index}`, async (database) => {
      const finished = await runTestFile(database, file);
      if (testFileFails(finished)) {
        throw new Error(`${file.name} fails before any policy changes:\n${finished.output}`);
      }
    }),
  );
}

function likeliestFirst(files: TestFile[], table: string): TestFile[] {
  const mentions = (file: TestFile) => Number(file.source.includes(table));
  return [...files].sort((a, b) => mentions(b) - mentions(a));
}

const tryMutant = (files: TestFile[], mutant: PolicyMutant, index: number): Promise<MutantResult> =>
  withCopy(`mutant_${index}`, async (database) => {
    await asOwner(database, mutant.sql);
    for (const file of likeliestFirst(files, mutant.table)) {
      if (testFileFails(await runTestFile(database, file))) {
        return { id: mutant.id, noticedBy: file.name };
      }
    }
    return { id: mutant.id, noticedBy: undefined };
  });

async function main(): Promise<boolean> {
  const files = readdirSync(testsDir)
    .filter((name) => name.endsWith('.sql'))
    .map((name) => ({ name, source: readFileSync(join(testsDir, name), 'utf8') }));
  await startDatabase();
  await requirePassingTests(files);
  const policies: Policy[] = JSON.parse(await asOwner(template, policiesQuery));
  const results = await inParallel(mutantsOf(policies), (mutant, index) =>
    tryMutant(files, mutant, index),
  );
  const { passed, text } = policyReport({ policies, results, allowlist: overlappingPolicies });
  console.log(text);
  return passed;
}

process.once('SIGINT', () => {
  stopDatabase().finally(() => process.exit(130));
});

main()
  .finally(stopDatabase)
  .then(
    (passed) => {
      process.exitCode = passed ? 0 : 1;
    },
    (error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    },
  );
