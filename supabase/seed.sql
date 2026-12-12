-- The database reaches the API gateway over the compose network, so this address does
-- not depend on which host ports config.toml happens to use.
select vault.create_secret('http://kong:8000', 'project_url',
  'Base URL pg_net posts to; set per environment, never committed for production');

select vault.create_secret(encode(gen_random_bytes(32), 'hex'), 'digest_cron_secret',
  'Must match the CRON_SECRET of the function being served locally');

-- Through alter_job, not an UPDATE: cron.job is not writable by this role, and the
-- direct write fails while `supabase db reset` still exits 0.
select cron.alter_job(
  (select jobid from cron.job where jobname = 'watchline-daily-digest'),
  active := false
);
