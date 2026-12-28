import {
  type Copied,
  copyKinds,
  type Holder,
  isWithin,
  type SourceFile,
  withoutCovered,
} from './copyKinds';
import { isChecked as isCode } from './exports';

export type { Holder } from './copyKinds';
export type Allowed = { name: string; files: string[]; reason: string };
export type NewCopy = Pick<Copied, 'kind' | 'size'> & { copies: Holder[]; original: Holder };

const notOurs = [/^\.claude\//, /^scripts\/fixtures\//, /^packages\/domain\/src\/db\.ts$/];

export const isChecked = (path: string) =>
  isCode(path) && !notOurs.some((pattern) => pattern.test(path));

export const copiedCode = (files: SourceFile[]): Copied[] =>
  withoutCovered(Object.values(copyKinds).flatMap(({ copiedIn }) => copiedIn(files)));

const sharedPlace = /^packages\/|\/_shared\/|\/(?:fake[A-Z][^/]*|[^/]+(?:Fakes|Testing))\.tsx?$/;

const reach = ({ path }: Holder) =>
  (/\.(?:test|e2e)\.[jt]sx?$/.test(path) ? 2 : 0) + (sharedPlace.test(path) ? 0 : 1);

const entryFor = ({ holders }: Copied, allowed: Allowed[]) =>
  allowed.find(({ name, files }) =>
    holders.some((holder) => holder.name === name && files.includes(holder.path)),
  );

const namedOnce = (found: NewCopy[]): NewCopy[] =>
  found.flatMap((one) => {
    const copies = one.copies.filter(
      (copy) => !found.some((other) => other.copies.some((larger) => isWithin(copy, larger))),
    );
    return copies.length > 0 ? [{ ...one, copies }] : [];
  });

export function newCopies(
  copied: Copied[],
  allowed: Allowed[],
  onMaster: (path: string) => string | null,
): NewCopy[] {
  const found = copied.flatMap((group) => {
    const known = entryFor(group, allowed)?.files ?? [];
    const extra = group.holders.filter(({ path }) => !known.includes(path));
    if (extra.length === 0) return [];
    const wasThere = ({ path }: Holder) => {
      const content = onMaster(path);
      return content !== null && copyKinds[group.kind].isIn({ path, content }, group);
    };
    const inOrder = [...group.holders].sort((a, b) => reach(a) - reach(b));
    const original =
      inOrder.find(({ path }) => known.includes(path)) ?? inOrder.find(wasThere) ?? inOrder[0];
    const copies = extra.filter(({ path }) => path !== original.path);
    return [{ kind: group.kind, size: group.size, original, copies }];
  });
  return namedOnce(found);
}

export function withoutGoneCopies(copied: Copied[], allowed: Allowed[]): Allowed[] {
  return allowed.flatMap((entry) => {
    const group = copied.find((candidate) => entryFor(candidate, [entry]));
    const files = entry.files.filter((file) => group?.holders.some(({ path }) => path === file));
    return files.length > 1 ? [{ ...entry, files }] : [];
  });
}
