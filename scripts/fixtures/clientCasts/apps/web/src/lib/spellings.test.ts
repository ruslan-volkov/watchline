const direct = fake as Client;
const generic = fake as unknown as SupabaseClient<Database>;
const qualified = fake as unknown as supabaseJs.SupabaseClient<Database, 'public'>;
const angled = <Client>fake;
const angledGeneric = <SupabaseClient<Database>>(<unknown>fake);
const imported = fake as unknown as import('@watchline/client').Client;
const derived = fake as unknown as ReturnType<typeof createClient>;
const declared: Client = fake as never;
const props = { client: fake as never, admin: { rpc } as never };

const persisted = queries as unknown as PersistedClient;
const queryClient = fake as QueryClient;
const row = data as unknown as Row;
const other = { profile: fake as never, client: createClient(config) };
const nothing = fake as never;
