# Loops setup checklist

Load this for the proposal and again for verification. Endpoint details are in the `loops-api` skill; do not restate them in the repository.

## Defaults

Apply these without asking unless the repository or user says otherwise:

- **Sender**: one sending domain, following the domain guidance in `loops-email-sending-best-practices` (it prefers a subdomain such as `mail.`). `no-reply` or the product's system address for transactional email, `hello` or a person's name for lifecycle email.
- **Consent**: a newsletter or marketing opt-in maps to membership of that mailing list, not to `subscribed`. Send `subscribed: false` only for an explicit opt-out of all email. Otherwise leave `subscribed` out, so new users get lifecycle email (new Loops contacts are subscribed by default, and workflow emails skip unsubscribed contacts). Say this in the proposal; if the user's audience requires opt-in consent for lifecycle email, add that flag first.
- **Identity**: `userId` from the app's stable user ID, plus email. Keep email changes on the same `userId`.
- **Properties**: only the fields a planned email or segment uses (for example `plan`). Use built-in `firstName` and `lastName` where they fit.
- **Mailing list**: one list only when the app has an explicit newsletter or marketing opt-in.
- **First transactional email**: the clearest existing product flow (password reset, invite, email verification). If the app has none, propose one and leave it as a follow-up.
- **Welcome workflow**: event `signup` from user creation, one immediate welcome email, as a draft.
- **Activation-gated reminders**: a contact property written when the user activates (for example `projectCreatedAt`), and in the workflow a timer, then an audience filter on that property set to All following nodes, then the email. No reminder scheduler in the app.
- **Webhook**: only when the app keeps a consent or bounce flag on its user records, in any store.

## Needs separate approval

Name the exact action and wait for a yes before each:

- installing a package (in build mode, the official Loops SDK is part of the requested change)
- sending the first event (use the user's own address; it creates a contact and registers the event name)
- sending a test email or preview (only to the user's own address)
- publishing a transactional email or activating a workflow
- importing existing users as contacts (consent rules: never mark anyone subscribed who did not consent)

## Sending domain

1. In Loops domain settings, add the domain and copy the exact records.
2. The user adds them at their DNS host. If the domain already sends mail elsewhere, merge SPF into the existing record (one SPF record per host, under 10 lookups) and leave other DKIM records and `_dmarc` in place. Never change the root `MX`.
3. Get the domain records page link from Loops domain settings (`https://app.loops.so/sending-domain/<id>/domain-records`) and poll the same URL with `.json` appended instead of asking the user whether DNS is done. It returns `verified` (DMARC excluded), `providerStatus` (`mx`, `dkim`), and `records`, each with `group`, `type`, `name`, `expectedValue`, `currentValue`, and `status` (`CorrectValue`, `WrongValue`, or `NotFound`). Report each record that is not `CorrectValue`.
4. Without a signed-in Loops session the response is the last saved check, which Loops refreshes in the background. Poll every few minutes; if it stays stale after a DNS change, ask the user to reload the records page in Loops, which re-checks. Create or publish email content only once `verified` is `true`.

## Verification

- Repository: the project's own lint, typecheck, and tests pass; the key is read only from the environment; the env example lists `LOOPS_API_KEY=` with no value; no key value appears in the diff or history; no local or test base URL is left in code.
- Behavior: a stubbed-request test shows user creation upserts the contact, profile updates send only changed fields, the transactional call site passes the expected `{data.*}` variables and idempotency key, and missing configuration fails clearly.
- Account: `GET /v1/api-key` matches the intended team; the domain's `domain-records.json` shows `verified: true`; created resources read back as drafts; Guardian reports no errors on each email.
- After the user approves them: the first event appears in Loops, the test email arrives at the user's address with `dkim=pass`, and the welcome workflow is activated.

## Proposal template

Each field is one line. Put anything longer behind `details`.

```markdown
### <project> · Loops setup proposal
<stack> · no email provider found · key <set | not set yet>

**Will change:** <client module>, contact sync in <signup> and <profile>, <first transactional> email, <webhook if needed>, env example.
**Will create as drafts:** <properties> · <transactional> · welcome workflow.
**Consent:** <how opt-ins map, and that `subscribed` is left out unless someone opts out of all email>.
**Needs a separate yes:** <package install> · first event · test send to you · publish and activate.
**You do:** add `LOOPS_API_KEY` to the environment · sending-domain DNS · <mailing list in dashboard>.

Say details for the full plan.
Say set up to add Loops to this app. Nothing changes in your repo or Loops account until you do.
```

## Report template

Each field is one line, at most 12 lines in total. Flag unexpected account state in one `Check:` line.

```markdown
### <project> · Loops setup
`<Ready for review | Blocked>` · branch `<branch>` · commit `<sha>` · <tests result>

**Wired:** <modules and call sites in one line>.
**Created as drafts:** <resources>.
**Needs a separate yes:** <remaining approvals>.
**Check:** <unexpected state, if any>.
**Next:** 1. <domain> 2. <config> 3. <publish and activate>.

Say details for the verification log.
```
