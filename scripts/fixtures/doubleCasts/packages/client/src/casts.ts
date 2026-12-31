export async function reads(client: Client) {
  const { data, error } = await client.from('media').select('titel').single();
  if (error) throw error;
  const media = data;
  return [
    data as unknown as MediaRow,
    (data ?? []) as unknown as MediaRow[],
    (data as unknown) as MediaRow,
    data as object as MediaRow,
    media.seasons as unknown as SeasonRow[],
    <MediaRow>(<unknown>data),
    <MediaRow>(data as unknown),
    data as never,
    data as never[],
    <never>data,
  ];
}
