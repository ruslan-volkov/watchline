export type {
  CompositeTypes,
  Database,
  Enums,
  Json,
  Tables,
  TablesInsert,
  TablesUpdate,
} from '@watchline/domain';
export { allowedAnalyticsEvent } from './analytics/allowlist';
export type { Surface, MarkMode, EventProps, AnalyticsEvent, Track } from './analytics/events';
export { AuthProvider, useAuth } from './auth/AuthContext';
export { signIn, signUp, type SignUpOptions } from './auth/api';
export { signInFromLink } from './auth/confirmationLink';
export { createCatalogueFunctionProvider } from './catalogue/catalogueFunction';
export type { MediaProvider } from './catalogue/mediaProvider';
export { oneCataloguePerLanguage } from './catalogue/oneCataloguePerLanguage';
export { createMediaProvider } from './catalogue/provider';
export {
  ClientProvider,
  useClient,
  useAnalytics,
  useSession,
  useLanguage,
  useNow,
  type SignedInUser,
} from './clientContext';
export { createClient, type Client, type SessionStorage } from './createClient';
export {
  sendAuthFailure,
  type AuthFailureReport,
  type ReportAuthFailure,
} from './errorReports/authFailure';
export {
  sharedIdentityId,
  cleanException,
  type AppEnv,
  type ErrorReportIdentity,
  type ErrorReportContext,
  type Breadcrumb,
  type ErrorReportProperties,
} from './errorReports/errorReport';
export type { ReportedException, StackFrame } from './errorReports/exceptionList';
export type { FeedbackContext } from './feedback/api';
export type { FeedbackDraft } from './feedback/feedbackDrafts';
export {
  useFeedbackForm,
  type FeedbackSession,
  type FeedbackReply,
  type FeedbackErrors,
  type FeedbackStatus,
  type FeedbackFailure,
  type FeedbackForm,
} from './feedback/useFeedbackForm';
export type {
  FriendProfile,
  FriendshipRow,
  FriendshipWithProfiles,
  FriendRequestOutcome,
  SentFriendRequest,
} from './friends/api';
export {
  type ReportDraft,
  type ReportErrors,
  type ReportFailure,
  type ReportForm,
  type ReportStatus,
  useReportForm,
} from './report/useReportForm';
export { friendKeys } from './friends/friendKeys';
export { useBlockedUsers } from './friends/useBlockedUsers';
export { useFriendEntries } from './friends/useFriendEntries';
export { useFriendMutations } from './friends/useFriendMutations';
export {
  useFriends,
  type AcceptedFriend,
  type FriendRelation,
  type FriendLink,
} from './friends/useFriends';
export { useUserSearch } from './friends/useUserSearch';
export {
  resetCatalogueText,
  useResetCatalogueTextOnLanguageChange,
} from './language/resetCatalogueText';
export { MediaSyncError } from './media/syncMedia';
export { useMediaDetails } from './media/useMediaDetails';
export { useMediaSearch, useTrending } from './media/useMediaSearch';
export { useSimilarMedia } from './media/useSimilarMedia';
export {
  testConnection,
  fetchQualityProfiles,
  fetchRootFolders,
  type QualityProfile,
  type RootFolder,
} from './nas/api';
export {
  type ArrService,
  SERVICES,
  type ArrSettings,
  type ArrConfig,
  type NasSettings,
  type NasConfig,
} from './nas/arrConfig';
export { type ArrErrorKind, ArrError } from './nas/arrError';
export type { Target } from './nas/arrRequest';
export { type DownloadProblem, DownloadError } from './nas/downloadError';
export { nasKeys } from './nas/nasKeys';
export type { RequestResult } from './nas/radarr';
export type { SeriesScope } from './nas/sonarr';
export {
  useDownloads,
  type DownloadScope,
  type ProfileChoice,
  type ChooseProfile,
  type DownloadOutcome,
} from './nas/useDownloads';
export { useNasSettings } from './nas/useNasSettings';
export { useNasWebhook } from './nas/useNasWebhook';
export { AddedButNotMarked } from './recommendations/addToWatchlist';
export { recommendationKeys } from './recommendations/recommendationKeys';
export { useRecommendationMutations } from './recommendations/useRecommendationMutations';
export { useRecommendations } from './recommendations/useRecommendations';
export type { MarkRow, EntryChange } from './watch/api';
export {
  useMarkFlow,
  type MarkTap,
  type MarkResult,
  type MarkFlowSource,
  type MarkFlow,
} from './watch/markFlow';
export { raisesGlobalAlert } from './watch/mutationFailures';
export { useEntryMutations } from './watch/useEntryMutations';
export { useMarkEpisodes, type MarkVars, type UnmarkVars } from './watch/useMarkEpisodes';
export { useMedia } from './watch/useMedia';
export { useNowWatching } from './watch/useNowWatching';
export { useProgressForEntries } from './watch/useProgressForEntries';
export { useRemoveWithUndo, type HeldRemove } from './watch/useRemoveWithUndo';
export { useEntryOutlook, type EntryOutlook } from './watch/useEntryOutlook';
export { useSeasonProgress } from './watch/useSeasonProgress';
export { useSeriesMarks } from './watch/useSeriesMarks';
export { useTimelineItems } from './watch/useTimelineItems';
export { useToday } from './watch/useToday';
export { useTrack } from './watch/useTrack';
export { useWatchEntries } from './watch/useWatchEntries';
export { watchKeys } from './watch/watchKeys';
