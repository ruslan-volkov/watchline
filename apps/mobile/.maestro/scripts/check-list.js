function call(method, path, token, body) {
  const response = http.request(API_URL + path, {
    method: method,
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${response.body}`);
  return json(response.body);
}

const token = call('POST', '/auth/v1/token?grant_type=password', ANON_KEY, {
  email: output.email,
  password: output.password,
}).access_token;
const entries = call('GET', '/rest/v1/watch_entries?select=id', token).length;
const marks = call('GET', '/rest/v1/episode_progress?select=entry_id', token).length;
const stored = `${entries} entries, ${marks} marks`;
if (stored !== EXPECTED) throw new Error(`expected ${EXPECTED}, the server holds ${stored}`);
