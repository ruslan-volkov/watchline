# Production is backed up nightly to Cloudflare R2

Supabase's free plan keeps no backup, so one bad migration or a lost project would lose every **User**'s list. A GitHub Actions job now copies production's data every night to a Cloudflare R2 bucket held in the European Union, where each copy is deleted within 30 days. It costs nothing below R2's free 10 GB. Setup and restore are in `docs/backups.md`.

- **Encrypted before it leaves the runner**, with a public key. The private key is kept offline by the maintainer, so neither GitHub nor Cloudflare can read a backup, and losing the key loses them all.
- **Data only.** The migrations rebuild the schema, permissions and scheduled jobs. The backup lists the migrations it was taken with.
- **Less than everything.** Sessions, tokens and the sign-in log stay out: they would bring live sessions back, and keep the email address of someone who used **Delete Account**. Avatar files stay out too: people can add their photo again.
- **Restored every night** into an empty database on the runner, which compares the row counts. A backup nobody has restored is a guess.
- **Its own GitHub environment**, `production-backup`, limited to `master`. The `production` environment asks for an approval, which a nightly job can't wait for. The cost is a second place holding a token that can reach production's database.

A deleted account stays in the backups until they expire, so whoever restores one deletes again the accounts deleted since.

## Considered Options

- **Supabase Pro**: daily backups kept 7 days with nothing to maintain, but it is paid.
- **GitHub artifacts**: no new company, but the repository is public, and so are its artifacts.
- **A job on the developer's Mac**: no third party, but it only runs when the Mac is awake, and the copy sits on the same desk as the key.
