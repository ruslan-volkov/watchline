# A Username shows once the database holds it

A profile change shows at once and is rolled back if the database refuses it (`updateProfile` in `packages/client/src/auth/authSession.ts`). A **Username** is the exception: it shows only once the database has stored it. Since migration 0053 a Username is unique regardless of case, so the database can refuse one because another **User** holds it. And the navigation guard leaves onboarding as soon as the profile has a Username, so showing it at once would take the new User off the onboarding screen before « Ce pseudo est déjà pris » could appear there. The rest of the same change still shows at once.

## Considered Options

- **Show the Username at once, like every other field, and roll it back on a conflict**: the guard would already have left onboarding, so the conflict would show on a screen that has no Username field.
- **Ask the database whether the Username is free before saving it**: a second request, and another User can still take the Username between the check and the save, so the conflict still has to be handled.

## Consequences

- Edit Profile closes only once the save succeeds, so the profile screen it returns to already shows the new Username.
