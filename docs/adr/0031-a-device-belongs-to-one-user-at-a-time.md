# A device belongs to one User at a time

A phone's Expo push token is held by at most one **User**: `push_tokens.token` is unique. Before this, a token could belong to every account ever signed in on the phone, so it got the **Daily Digest** once per account, and the account that had left kept pushing its list to whoever held the phone next.

Registering a token moves it to the caller. RLS forbids a User to update another User's row, so the move is `register_push_token`, a `security definer` function that only ever gives the token to `auth.uid()` and refuses a **Guest** (ADR 0007). An update policy letting the caller take another User's row was rejected: it would also let them read whose device it was and change any column. A trigger on insert that deletes the other Users' rows was rejected as harder to read than one function the app calls by name.

Signing out deletes this device's token while the session still holds, so RLS limits the delete to the leaving account's row. The delete is best effort: when it fails, sign-out goes on, and the unique token hands the device to the next account at its next registration. The web app has no token and sends no delete.

`unique (user_id, token)` and the direct insert grant stay, because app builds already in the stores upsert with `onConflict: 'user_id,token'`, which PostgREST refuses without a matching constraint. Their insert of a token another User holds now fails, and they report a failed registration rather than doubling the Digest.
