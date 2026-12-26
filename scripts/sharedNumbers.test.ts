import { sharedNumbers } from './sharedNumbers';

const shared = 'docs/adr/0006-what-the-mobile-and-web-apps-share.md';
const guests = 'docs/adr/0006-guests-try-watchline-through-anonymous-sign-ins.md';

describe('sharedNumbers', () => {
  it('names both files and moves the one master does not hold to the next free number', () => {
    expect(sharedNumbers({ paths: [guests, shared], onMaster: [shared] })).toEqual([
      {
        paths: [guests, shared],
        renames: [
          {
            from: guests,
            to: 'docs/adr/0007-guests-try-watchline-through-anonymous-sign-ins.md',
          },
        ],
      },
    ]);
  });

  it('skips a number master has taken since the branch started', () => {
    const paths = ['supabase/migrations/0063_a.sql', 'supabase/migrations/0063_b.sql'];
    const onMaster = ['supabase/migrations/0063_a.sql', 'supabase/migrations/0064_c.sql'];

    expect(sharedNumbers({ paths, onMaster })[0].renames).toEqual([
      { from: 'supabase/migrations/0063_b.sql', to: 'supabase/migrations/0065_b.sql' },
    ]);
  });

  it.each([
    ['holds both', [guests, shared]],
    ['holds neither', []],
  ])('names the files but picks no rename when master %s', (_, onMaster) => {
    expect(sharedNumbers({ paths: [guests, shared], onMaster })).toEqual([
      { paths: [guests, shared], renames: [] },
    ]);
  });

  it('lets an ADR and a migration hold the same number', () => {
    const paths = [shared, 'supabase/migrations/0006_avatars_storage.sql'];

    expect(sharedNumbers({ paths, onMaster: [] })).toEqual([]);
  });
});
