const response = http.request(`${API_URL}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: output.email, password: output.password }),
});
const reply = json(response.body);
const outcome = response.ok
  ? 'accepted'
  : reply.error_code === 'invalid_credentials'
    ? 'refused'
    : `${response.status} ${response.body}`;
if (outcome !== EXPECTED) throw new Error(`sign-in: expected ${EXPECTED}, got ${outcome}`);
