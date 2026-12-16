import { PostHog } from 'npm:posthog-node@6.10.0';
import { type Ctx, handle } from '../_proto-error-report/shared.ts';

const posthog = new PostHog(Deno.env.get('POSTHOG_KEY') ?? '', {
  host: Deno.env.get('POSTHOG_HOST') ?? 'https://eu.i.posthog.com',
  flushAt: 1,
  flushInterval: 0,
});

async function send(err: Error, ctx: Ctx) {
  await posthog.captureExceptionImmediate(err, {
    distinctId: ctx.distinctId,
    properties: ctx.properties,
  });
  return 'sent';
}

Deno.serve((req) => handle(req, 'proto-error-report-sdk', send));
