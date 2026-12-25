export async function recommendation(admin: any, id: string) {
  const { data: rec } = await admin
    .from('recommendations')
    .select('id')
    .eq('id', id)
    .maybeSingle();
  return rec;
}
