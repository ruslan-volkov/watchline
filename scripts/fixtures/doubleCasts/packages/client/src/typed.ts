export async function reads(client: Client) {
  const { data, error } = await client.from('media').select('title').single();
  if (error) throw error;
  const kinds = ['movie', 'tv'] as const;
  const crumb = data as Record<string, unknown>;
  const nothing: never[] = [];
  // biome-ignore lint/plugin/no-double-cast: the library types this answer wrongly
  const excused = data as unknown as MediaRow;
  return { data, kinds, crumb, nothing, excused };
}
