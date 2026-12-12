# Decisions made in review threads are recorded on the ticket

`agent-review.yml` has no memory: it shares no session, transcript or file with the run that built the pull request, and reads only the diff, the coding standards and the ticket the pull request closes, never the pull request's description or conversation, so a builder that argued itself into a shortcut cannot argue the reviewer into it too. That also means it cannot see a product decision a person gave in reply to one of its comments, and a second review would ask the same question again. So when `agent-address-comments.yml` carries out such a decision, it also adds it to the ticket's body, under `## Decisions from review`, as one sentence a reviewer can check the code against, with the pull request's number. The ticket is already the spec, so the decision becomes part of the spec, and the review stays blind to everything else said in the conversation.

Only product decisions go there, meaning what the app does for a user. A code-level choice is settled by the commit that makes it, and a trade-off between two rules belongs in `CODING_STANDARDS.md` or an ADR, which a person writes.

## Considered Options

- **Let the review read the resolved threads**: no ticket edits, but the reviewer would read the builder's side of the argument as well, which is what its lack of memory is meant to prevent.
- **Accept that a re-review may ask again**: nothing to maintain, but every re-review of a pull request with a decision in it would come back with the same question.
