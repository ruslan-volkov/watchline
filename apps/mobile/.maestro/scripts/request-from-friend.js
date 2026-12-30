function rpc(name, body) {
  const response = http.request(`${API_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${output.friendToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${name} -> ${response.status} ${response.body}`);
  return json(response.body);
}

const found = rpc('search_profiles', { q: output.username });
if (found.length !== 1) throw new Error(`expected one ${output.username}, found ${found.length}`);

const sent = rpc('send_friend_request', { p_friend_id: found[0].id });
if (sent[0].outcome !== 'sent') throw new Error(`the request was ${sent[0].outcome}, not sent`);
