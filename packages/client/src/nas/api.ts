import * as Effect from 'effect/Effect';
import * as Schema from 'effect/Schema';
import type { ArrService } from './arrConfig';
import { ArrError, arrRequest, type Target } from './arrHttp';

export { ArrError, type ArrErrorKind, type Target } from './arrHttp';

const SystemStatus = Schema.Struct({
  appName: Schema.optionalKey(Schema.String),
  version: Schema.optionalKey(Schema.String),
});

/** Checks the address and key, and that the address really is `service`. */
export const testConnection = (service: ArrService, target: Target): Promise<string> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const { appName = '', version = '' } = yield* arrRequest(
        target,
        '/system/status',
        SystemStatus,
      );
      if (appName.toLowerCase() !== service) {
        return yield* Effect.fail(new ArrError('wrong-app', appName || '?'));
      }
      return version;
    }),
  );

const QualityProfile = Schema.Struct({ id: Schema.Number, name: Schema.String });

export type QualityProfile = typeof QualityProfile.Type;

export const fetchQualityProfiles = (target: Target): Promise<QualityProfile[]> =>
  Effect.runPromise(
    arrRequest(target, '/qualityprofile', Schema.mutable(Schema.Array(QualityProfile))),
  );

const RootFolder = Schema.Struct({ path: Schema.String });

export type RootFolder = typeof RootFolder.Type;

export const fetchRootFolders = (target: Target): Promise<RootFolder[]> =>
  Effect.runPromise(arrRequest(target, '/rootfolder', Schema.mutable(Schema.Array(RootFolder))));
