// Creates a second user straight through the API, with one series in progress, so a flow
// can play "the friend" without driving a second device. API_URL and ANON_KEY come from
// `maestro test -e`. Leaves friendName / friendId / friendToken / friendTitle in output.

function call(method, path, token, body) {
  const response = http.request(API_URL + path, {
    method: method,
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${token || ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${response.body}`);
  return json(response.body);
}

// A Username is unique (0053), and search returns the first 20 matches: a per-run suffix
// keeps the name free and earlier runs' friends out of the results.
const name = `lucie${Date.now() % 1000000}`;
// A Series the sync's fixtures know: the app can't write `media` itself (0023), so the
// friend tracks it the way the app does, by syncing it through sync-media first.
const title = 'Bureau 14';

const signup = call('POST', '/auth/v1/signup', null, {
  email: `${name}@test.local`,
  password: 'test-password-123',
});
const token = signup.access_token;
const id = signup.user.id;

call('PATCH', `/rest/v1/profiles?id=eq.${id}`, token, { username: name });
const synced = call('POST', '/functions/v1/sync-media', token, {
  ref: { mediaType: 'tv', tmdbId: 200002 },
  maxAgeHours: 24,
});
// Status only moves through the transition functions (0028), as in the app.
call('POST', '/rest/v1/rpc/set_status', token, {
  p_media_id: synced.mediaId,
  p_status: 'watching',
});

output.friendName = name;
output.friendId = id;
output.friendToken = token;
output.friendTitle = title;
