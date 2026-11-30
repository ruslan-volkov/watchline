import type { OutputObjectDefinition } from '@ai-hero/sandcastle';

// Type-only import on purpose: Jest loads this file through the schemas'
// tests, and Sandcastle itself is an ES module Jest does not transform.

/** The validator type `Output.object({ schema })` accepts: a Standard Schema. */
export type Schema<T> = OutputObjectDefinition<T>['schema'];

/**
 * A Standard Schema from a plain parse function that throws on bad input, so a
 * structured-output shape needs no schema library. The thrown message goes
 * back to the agent when Sandcastle retries the output.
 */
export const standardSchema = <T>(parse: (value: unknown) => T): Schema<T> => ({
  '~standard': {
    version: 1,
    vendor: 'watchline-agent-workflows',
    validate: (value: unknown) => {
      try {
        return { value: parse(value) };
      } catch (error) {
        return {
          issues: [{ message: error instanceof Error ? error.message : String(error) }],
        };
      }
    },
  },
});
