export async function friendships(admin: any) {
  const { data, error } = await admin.from('friendships').select('user_id, friend_id');
  if (error) throw error;
  return data;
}
