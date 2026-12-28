# Mobile e2e runs take one of two slots

Several sessions run the mobile e2e suite and the screenshot captures on the same Mac, from different worktrees. They shared one simulator, one Supabase stack and one pair of fake Radarr and Sonarr ports, so two runs at once broke each other (#520).

Now a run takes one of two machine-wide slots, and a third run waits. Each slot has its own simulator, its own Supabase stack, generated from `supabase/config.toml` with another `project_id` and other ports, and its own fake Radarr and Sonarr.

- **A slot is an `flock` on a file, not the file's existence.** macOS drops the lock when the process holding it ends, however it ends, so there is no stale lock to clean.
- **The slot's own children do not inherit the lock.** A run killed with `kill -9` leaves children behind, and they would keep the slot taken. The next run in the slot stops them instead: each child runs in its own process group, and the slot records the group with its start time, so a reused process ID is not mistaken for it.
- **The database is recreated only when something it is built from changes**, compared by a fingerprint of the migrations, the seed, the roles, the config, the e-mail templates and the CLI version. Most runs reuse the stack.
- **Builds are serial, and so are Maestro driver startups.** Two builds at once overload the machine. Two drivers starting at once failed in both tries, for a reason not known. The startup lock is let go once the driver listens on its port, so the flows themselves overlap.
- **Only flows lost with Maestro's driver run again.** The driver sometimes dies mid-suite, and Maestro then fails every flow left (mobile-dev-inc/maestro#3538, open). It happened with one run at a time too. The script reads Maestro's report and reruns the flows that failed because the driver was unreachable, up to three attempts. A flow that fails for any other reason fails the run. Remove this when Maestro fixes the bug.
- **The slot simulators never offer to save a password.** iOS showed the dialog after every sign-up, sometimes so late that it covered a later screen and failed the flow. The slot writes the simulator's `allowPasswordAutoFill` setting once and restarts it.

## Considered Options

- **One shared stack with separate simulators**: lighter, but worktrees can hold different migrations and Edge Functions, so a run could test another branch's backend.
- **One run at a time, behind a single lock**: no second stack or simulator, but every session waits for every other.
- **More than two slots**: each costs about 1 GB for its stack plus a simulator, and the load average already passed 400 with two.
