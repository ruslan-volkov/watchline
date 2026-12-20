import { type AppEnv, cleanException, type ErrorReportContext } from '@watchline/client';
import type { CaptureResult, PostHogConfig } from 'posthog-js';

const APP_ENVS: readonly string[] = ['development', 'staging', 'production'] satisfies AppEnv[];

const EU_HOST = 'https://eu.i.posthog.com';

export interface AnalyticsEnv {
  DEV: boolean;
  VITE_POSTHOG_KEY?: string;
  VITE_APP_ENV?: string;
}

export function appEnvFrom(value: string | undefined, dev: boolean): AppEnv | null {
  if (dev) return 'development';
  return value && APP_ENVS.includes(value) ? (value as AppEnv) : null;
}

const isAddressKey = (key: string) => /(url|referrer)$/i.test(key);

function withoutQuery(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return value;
  }
  return `${url.origin}${url.pathname}`;
}

function scrub<T extends Record<string, unknown> | undefined>(properties: T): T {
  if (!properties) return properties;
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [
      key,
      isAddressKey(key) ? withoutQuery(value) : value,
    ]),
  ) as T;
}

export function withoutPersonalData<E extends Omit<CaptureResult, 'event'> & { event: string }>(
  event: E,
): E {
  return {
    ...event,
    properties: scrub(event.properties),
    ...(event.$set ? { $set: scrub(event.$set) } : {}),
    ...(event.$set_once ? { $set_once: scrub(event.$set_once) } : {}),
  };
}

export interface ErrorReportSource {
  analyticsOn(): boolean;
  errorReportContext(): ErrorReportContext | null;
}

type SentEvent = Omit<CaptureResult, 'event'> & { event: string };

export function beforeSend(source: ErrorReportSource) {
  return (event: SentEvent | null): SentEvent | null => {
    if (!event) return null;
    if (event.event === '$exception') {
      const context = source.errorReportContext();
      if (!context) return null;
      const { uuid, event: name, timestamp, properties } = event;
      return {
        uuid,
        event: name,
        ...(timestamp ? { timestamp } : {}),
        properties: cleanException(properties, context),
      };
    }
    return source.analyticsOn() ? withoutPersonalData(event) : null;
  };
}

export function postHogConfig(env: AnalyticsEnv): {
  key: string;
  appEnv: AppEnv;
  options: Partial<PostHogConfig>;
} | null {
  const key = env.VITE_POSTHOG_KEY;
  const appEnv = appEnvFrom(env.VITE_APP_ENV, env.DEV);
  if (!key || !appEnv) return null;
  return {
    key,
    appEnv,
    options: {
      api_host: EU_HOST,
      autocapture: false,
      rageclick: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_dead_clicks: false,
      capture_heatmaps: false,
      capture_exceptions: appEnv !== 'development' && {
        capture_unhandled_errors: true,
        capture_unhandled_rejections: true,
        capture_console_errors: false,
      },
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_product_tours: true,
      disable_conversations: true,
      disable_web_experiments: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      save_referrer: false,
      mask_personal_data_properties: true,
      person_profiles: 'identified_only',
    },
  };
}
