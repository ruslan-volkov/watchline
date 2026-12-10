# Delete Account removes the avatar first and records nothing

**Delete Account** runs in the `delete-account` Edge Function. Deleting the `auth.users` row cascades to everything in Postgres, but files in the `avatars` bucket don't cascade. So the function removes the avatar files first and deletes the User second. If the files can't be removed, the account stays and the User can try again. The opposite order could leave a photo that nothing points to and that no one can delete. The cost is that when the second step fails, the surviving profile points at an avatar that's already gone.

After the account is gone, the app signs out without tracking `signed_out`. Nothing more is recorded about an account that was erased for good.
