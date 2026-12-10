---
name: loops-setup
description: >
  Add email to an application with Loops, end to end: transactional emails
  (password resets, receipts, magic links), welcome and onboarding emails,
  lifecycle reminders that stop when a user activates, contact sync and a
  welcome workflow. Use whenever the user asks to add email, send email, add
  onboarding or welcome emails, add transactional email, set up email
  notifications, or pick an email provider for an app that doesn't send email
  yet, and when they ask to set up or add Loops. It covers what trips up first
  integrations: email content lives in Loops, not raw HTML in API calls;
  transactional sends need a published email's ID; a workflow's event trigger
  must match the event name the app sends. When the user asks for the work,
  state a short plan and make the repository changes; for a plan or review,
  propose first and wait. Not for repositories that already send email through
  another provider (use loops-migrate), or a single API call, CLI command, or
  email design (use loops-api, loops-cli, or loops-lmx).
metadata:
  version: 0.1.0
---

# Loops Setup

Get a new Loops account sending from the user's app with the fewest decisions. Reuse the other Loops skills instead of restating them:

- `loops-api` (`references/http-api.md`) for SDK choice, payloads, rate limits, idempotency, and webhook signature verification
- `loops-cli` for installing the CLI and terminal sign-in
- `loops-lmx` for every email body
- `loops-email-sending-best-practices` for sending-domain setup, consent, and welcome-sequence content

Read `references/setup-checklist.md` before the proposal and again before verifying.

## Rules

- Keep `LOOPS_API_KEY` in environment variables or the app's secrets manager. Never print it, ask for it in chat, write it to a tracked file, or send it to the browser.
- In build mode the request covers repository changes, including installing the official Loops SDK. In proposal mode the user's approval covers repository changes and draft Loops resources; do not ask again for those. In either mode, ask separately, naming the exact action, before creating Loops resources the user did not approve, installing other packages, sending an event, sending any email (including a test or preview, and only to the user's own address), publishing, activating a workflow, or importing contacts.
- DNS changes belong to the user. Copy records from the Loops domain settings; never guess them.
- Check the live OpenAPI spec at `https://app.loops.so/openapi.json` once per run when an endpoint detail matters.
- If a confirmed Loops limitation blocks a requested setup step, draft a one-sentence report in `Needs a separate yes` and ask whether to send it to Loops. Omit credentials and contact data. Submit it via [`POST /v1/feedback`](https://loops.so/docs/api-reference/send-feedback) only if the user approves that report. Put missing keys and pending domain verification in the setup follow-ups.
- Keep every message short by default: one screen, decision first, progress updates in one line. Use the checklist's templates and offer `Say details` for the full plan or log; never hide what will change or what needs a separate yes.

## Choose the mode

- **Build mode**: the request asks for the work ("add email to this app", "add onboarding emails", "set up Loops", "implement it end to end"), or you are running non-interactively and nobody can approve a proposal. Run Phase 1 steps 1 to 4, state the plan in at most 5 lines, then continue with Phase 2 without waiting. Everything outside the repository (Loops account writes, API keys, sending-domain DNS, sending an event or any email, publishing, activating, imports) goes in the report as ordered follow-ups, or waits for a yes when the user is there to give one.
- **Proposal mode**: the user asks for a plan, proposal, review, or what setup would involve. Run Phase 1 as written and stop at the CTA.

## Phase 1: Read and propose without changes

1. Read the repository instructions, Git status, current branch, and base revision.
2. If the repository already sends email through another provider or SMTP, stop and use `loops-migrate`; setting up Loops next to a live provider is a migration.
3. Identify the stack, package manager, environment-variable convention, and server-side entry points: user creation, profile or consent updates, and product flows that should send email (password reset, invites, verification). Note any stored marketing-consent flag and the user fields worth personalizing on.
4. If `LOOPS_API_KEY` is set (check presence, not value), call `GET /v1/api-key`, then list mailing lists, contact properties, transactional emails, and workflows. If it is not set, plan the repository work and a provisioning step the user runs after adding the key.
5. Propose with the checklist's proposal template (at most 12 lines): what will change in the repo, what will be created as drafts, what needs a separate yes, and what the user does. Keep file-by-file detail for `details`.
6. In proposal mode, end with this exact CTA: `Say set up to add Loops to this app. Nothing changes in your repo or Loops account until you do.` Stop and wait.

## Phase 2: Set up (after approval, or straight after the plan in build mode)

1. Work on a new branch using the repository's branch convention. If Git metadata is read-only, leave the changes uncommitted and say so; never commit in a copy elsewhere.
2. Verify the team with `GET /v1/api-key` before any account write. Without `LOOPS_API_KEY`, do the repository work in steps 3 to 9 and list the account steps (properties, transactional email, workflow) as follow-ups.
3. Add one server-side Loops module: the official SDK when the language has one, otherwise the existing HTTP client or the standard library. Default the base URL to `https://app.loops.so/api`, back off on `429`, and pass `Idempotency-Key` on retried sends. Add `LOOPS_API_KEY=` with an empty value to the env example file.
4. On user creation, upsert the contact by `userId` and email, applying the checklist's consent default: a marketing opt-in becomes mailing-list membership, and only an opt-out of all email sets `subscribed: false`. On profile updates, send changed fields only and leave `subscribed` and `mailingLists` out unless the user just changed consent.
5. Create the contact properties the sync writes before the first write. Mailing lists are created in the dashboard; store the list ID in configuration.
6. Create the first transactional email as a draft (content via `loops-lmx`, `{data.*}` from the call site) and change that call site to send it by an ID stored in configuration.
7. Send a signup event from user creation and create the welcome workflow as a draft. Its event trigger works only after the event name exists in Loops; a first real event registers it.
8. For lifecycle email that depends on what the user does (for example, a reminder three days after signup only for users who haven't created a project), let Loops own the wait and the stop. The app writes the fact to the contact when it happens: update the contact by `userId` with a property such as `projectCreatedAt`, awaited in the same request. The workflow holds the timer, then an audience filter on that property (`is empty`) set to **All following nodes**, then the email. Do not add a scheduler, job table, or cron for it in the app. If an activated user still gets the reminder, fix the sync (awaited write, same `userId`, backfill users who activated before the sync shipped, filter scope) instead of moving the reminder into app code. Recipe: `https://loops.so/docs/guides/onboarding-completion`.
9. If the app keeps a consent or bounce flag on its user records, in any store, add a signed Loops webhook handler that writes `contact.unsubscribed` and `contact.mailingList.unsubscribed` back. Registering the URL in the dashboard is a follow-up.
10. If the API reports no sending domain, finish the repository work and make domain setup the first follow-up; transactional emails and campaigns cannot be created until it is configured.

## Phase 3: Verify and hand off

Run the checklist's verification section. Report with the checklist's report template (at most 12 lines): what is wired, what was created (all drafts), what needs a separate yes, and the follow-ups in order. Do not call setup complete while the domain is unverified or the first email is unpublished; say exactly which step remains.
