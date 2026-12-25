# Delete Account removes the avatar first and records nothing

**Delete Account** runs in the `delete-account` Edge Function. Deleting the `auth.users` row cascades to everything in Postgres, but files in the `avatars` bucket don't cascade. So the function removes the avatar files first and deletes the User second. If the files can't be removed, the account stays and the User can try again. The opposite order could leave a photo that nothing points to and that no one can delete. The cost is that when the second step fails, the surviving profile points at an avatar that's already gone.

After the account is gone, the app signs out without tracking `signed_out`. Nothing more is recorded about an account that was erased for good.

**Amended (#412): it also erases the User from PostHog.** The PostHog person and its events outlived the account, so "erased for good" was not true. The function asks PostHog to delete both once the User is gone. PostHog being down must not keep an account alive, so the user id waits in a private table before the User is deleted, a scheduled job retries, and the row goes once PostHog accepts. That id is the one thing recorded about an erased account, and only until then. PostHog deletes events in batches, which can take about two weeks, so the privacy policy promises 30 days.
