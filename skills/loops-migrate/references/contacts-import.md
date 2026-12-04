# Contacts and consent import

Load this when the source holds contacts, lists, unsubscribes, or suppressions. A wrong mapping emails people who opted out.

Importing writes live contacts and can trigger contact-added or list-subscribed workflows and webhooks. Plan and dry-run it in the migration, but run the write only with separate explicit approval, before any such workflow is activated.

## Consent rules

1. Export subscription state and suppressions with the contacts. Never import a list without them.
2. Mark a contact subscribed only when the source or the application records marketing consent. Everyone else is imported with `subscribed: false` or left out; transactional email still reaches contacts who are not subscribed.
3. A global opt-out, hard bounce, complaint, or manual suppression becomes `subscribed: false`. Never send `subscribed: true` during an import.
4. Send `mailingLists: { "<id>": true }` only for a list the contact is opted into at the source and has not opted out of in Loops. A list-level opt-out becomes `"<id>": false`, not global `subscribed: false`. A `true` value re-subscribes a contact to that list.
5. For a contact that already exists in Loops, read it with `GET /v1/contacts/find` first and never loosen its consent: keep `subscribed: false` and list opt-outs.
6. Do not collapse temporary failures into opt-outs, and do not turn a product notification preference into global suppression.
7. Match on `userId` when the application has one, otherwise on email.
8. Read source data with a read-only key the user supplies. Print counts, never keys or contact rows.

## Find the source data

Check the source's current API reference or export feature for each item; do not rely on remembered endpoints.

| Need | What to look for |
| --- | --- |
| Contacts | A contacts, members, or people list or export |
| Consent | Per-contact subscription status, opt-in status, and when it was given |
| List membership | Lists, groups, topics, or unsubscribe groups, including per-list opt-outs |
| Suppressions | Bounce, complaint, invalid-address, and manual suppression lists, with their scope (global, per stream, per group) |
| Custom fields | Fields or tags used for personalization or targeting |

When contacts live only in the application database, consent comes from the application's own records.

## Write path

- Dry run: write a CSV and counts (`total`, `subscribed`, `not subscribed`, `suppressed`, per list) and stop for approval.
- Dashboard CSV import: contacts are subscribed unless `Subscribed` is `false`, so set it on every row that is not opted in. Empty cells do not overwrite existing data.
- API: `PUT /v1/contacts/update` upserts. Stay under 10 requests per second and back off on `429`.
- Create custom properties (`POST /v1/contacts/properties`) and mailing lists first; resolve list IDs with `GET /v1/lists`.

## Suppressed transactional recipients

There is no documented endpoint to add an address to the Loops suppression list, and `subscribed: false` does not stop transactional email. If the source blocked transactional mail to an address, keep that block in the application's send path as part of the migration PR. Mark it `unsupported` only if the application cannot enforce it.

## Opt-outs during the swap

People can opt out at the source after the import, and links in already-sent email still point at the source. Re-export opt-outs and suppressions when the migration PR merges and again before the source is shut down, and apply them to Loops. Keep the source's unsubscribe handling working until then.

## Verify

- Imported counts match the dry run.
- Every source opt-out and suppression shows `subscribed: false` or the list opt-out in Loops; check all of them by API when the list is small, otherwise a random sample of at least 20.
