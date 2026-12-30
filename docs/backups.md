# Backups

`.github/workflows/backup.yml` copies production's data every night at 02:17 UTC to Cloudflare R2, encrypted, then restores it into an empty database to prove it works (ADR 0039). GitHub emails a failed run. It also pauses scheduled workflows after 60 days without activity in the repository, and emails then too.

In it: accounts (email, password hash), and everything in `public` and `private` except two short-lived counters. Not in it: avatar files, sessions, the sign-in log, Vault secrets, Edge Function secrets, and the dashboard's Auth settings.

## Set up once

**1. The key.** On your Mac, not in the repository:

```sh
brew install age
age-keygen -o ostensibly-backup-key.txt
```

It prints the public key (`age1…`). Put the file in your password manager and a second place offline, then delete it from the Mac. Without it, no backup can be read.

**2. The bucket.** In Cloudflare, R2 → subscribe (free below 10 GB; the checkout may ask for a card, and use above 10 GB is billed). Create a bucket named `ostensibly-backups` with **Specify jurisdiction → European Union**, which can't be changed later. Leave public access off. In its Settings:

- **Object lifecycle rules**: delete objects 29 days after upload. R2 removes them within a day of that, so within 30 days.
- **Bucket lock rules**: keep objects for 28 days, so a leaked token can't delete or overwrite them. A longer lock would hold back the deletion.

**3. The R2 token.** R2 → Manage API tokens → create one with **Object Read & Write**, on this bucket only.

**4. The Supabase token.** Create a new scoped token for production with the same permissions as the deploy workflow's (`docs/deployment.md`).

**5. GitHub.** Create the environment, limited to `master`, then fill it. `gh secret set` asks for the value:

```sh
gh api -X PUT repos/ruslan-volkov/watchline/environments/production-backup \
  -F 'deployment_branch_policy[protected_branches]=false' \
  -F 'deployment_branch_policy[custom_branch_policies]=true'
gh api -X POST repos/ruslan-volkov/watchline/environments/production-backup/deployment-branch-policies -f name=master

gh variable set SUPABASE_PROJECT_REF --env production-backup --body '<production ref>'
gh variable set R2_ACCOUNT_ID --env production-backup --body '<Cloudflare account id>'
gh variable set R2_BUCKET --env production-backup --body ostensibly-backups
gh variable set BACKUP_PUBLIC_KEY --env production-backup --body 'age1…'
gh secret set SUPABASE_ACCESS_TOKEN --env production-backup
gh secret set R2_ACCESS_KEY_ID --env production-backup
gh secret set R2_SECRET_ACCESS_KEY --env production-backup
```

**6. Try it.** `gh workflow run backup.yml`, then once by hand: download the file from the bucket and decrypt it with your key, as below. The nightly check never sees the private key, so only this proves the key is the right one.

## Restore

Into an **empty** project: `restore.sh` refuses a database that has accounts. When production still works and only some rows are wrong, restore into a local stack and copy those rows by hand.

1. Download the latest file from the bucket, and decrypt it:

   ```sh
   mkdir backup && age -d -i ostensibly-backup-key.txt <file>.tar.gz.age | tar -xz -C backup
   ```

2. Create a Supabase project in Paris. Set the Vault secrets the migrations read (`docs/deployment.md`). Check out the commit whose last migration is the last line of `backup/migrations.txt`, then `supabase link` and `supabase db push`.
3. Load the data. The address is the **session pooler**'s, in the project's Connect panel. `psql` comes with `brew install libpq`.

   ```sh
   DATABASE_URL='postgresql://…' scripts/backup/restore.sh backup
   ```

   When it fails, it changes nothing. `SHOW_ERRORS=true` prints why, with personal data.

4. **Delete again the accounts deleted since the backup.** If the old database still answers, they are the ids in the new `auth.users` that the old one lacks. If not, look for deletion requests in the contact mailbox; one made in the app since the backup can't be recovered from anywhere else.
5. Clear the photo addresses, whose files are gone: `update public.profiles set avatar_url = null;`
6. Set up the rest as for a new project (`docs/deployment.md`): Auth settings, function secrets, functions, the web's variables. The project's address is built into the mobile app, so it needs a new build.
7. Delete the decrypted copy. Everyone signs in again, with the same password.

## The scripts

- `scripts/backup/dump.sh <dir>` writes the linked project's data (`--local`: the local stack's), its migration versions and each table's row count. Of the private tables it leaves out `catalogue_requests`, which counts by IP address, and `scheduled_requests`: both are short-lived.
- `DATABASE_URL=… scripts/backup/restore.sh <dir>` replaces the tables' rows in one transaction and compares the counts. An error from Postgres quotes the row it failed on, so it stays hidden by default: the logs of this repository's workflows are public. Where `psql` isn't installed, `PSQL='docker exec -i <container> psql -U postgres'` replaces it.
