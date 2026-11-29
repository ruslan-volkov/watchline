// The seeded friend tries every API route to the app user's Rating notes: the entry rows,
// the notes table, and the notes embedded in the entries. Activity must come through and
// the note must not. Needs the output of seed-friend.js, `-e API_URL / ANON_KEY`, and
// NOTE, the text the app user saved.

function get(path) {
  const response = http.request(API_URL + path, {
    method: 'GET',
    headers: { apikey: ANON_KEY, Authorization: 'Bearer ' + output.friendToken },
  });
  if (!response.ok) throw new Error('GET ' + path + ' -> ' + response.status + ' ' + response.body);
  return response.body;
}

const others = 'user_id=neq.' + output.friendId;

// The friendship is accepted and Activity is visible, so the friend does see the entry.
const entries = get('/rest/v1/watch_entries?' + others + '&select=*');
if (json(entries).length === 0) throw new Error("the friend can't see the app user's Activity");
if (entries.indexOf(NOTE) !== -1) throw new Error('the note leaks through watch_entries');

const notes = get('/rest/v1/watch_entry_notes?select=*');
if (json(notes).length !== 0) throw new Error('the friend can read watch_entry_notes: ' + notes);

const embedded = get('/rest/v1/watch_entries?' + others + '&select=id,watch_entry_notes(notes)');
if (embedded.indexOf(NOTE) !== -1) throw new Error('the note leaks through the embed');
