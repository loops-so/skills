---
name: loops-migrate
description: >
  Audit, plan, execute, and verify repository migrations from an existing email
  provider, SMTP delivery stack, code-based template renderer, hosted marketing
  platform, or lifecycle automation tool to Loops. Use when the user asks to
  migrate or move a codebase to Loops, replace an email provider with Loops,
  assess migration readiness, produce a Loops migration report card, convert a
  repository's existing templates to LMX as part of a migration, or move
  existing sends, contacts, events, campaigns, and lifecycle automation into
  Loops. Produce a read-only baseline proposal before changing anything, ask
  for explicit approval to perform the migration, execute approved work on an
  isolated branch, and finish with a verified report card and production
  follow-ups. Do not use for a single net-new Loops API call or a standalone
  new or converted email; use the Loops API or LMX skill instead.
metadata:
  version: 0.6.5
---

# Loops Migration

Migrate every active email flow to Loops, preserve behavior, and remove the source sending stack after verification. Allow a hybrid end state only when the user explicitly requests a partial migration.

## Load the migration playbook

For the read-only proposal, load `Efficient repository discovery`, `Inventory and classification`, `Migration decisions`, and `Proposal and final report-card contract` from `references/migration-playbook.md`. Read `references/pricing-and-savings.md` before calculating cost. After approval, also load `Repository implementation`, `Account provisioning`, and `Verification` before changing anything.

When the audit finds source contacts, lists, or suppressions, read `references/contacts-import.md`; when it finds a provider callback handler, read `references/webhook-event-map.md`. After approval, read `references/dns-coexistence.md` for the sending-domain follow-up.

After migration approval, also use these installed skills when available:

- `loops-api` for current API and SDK behavior
- `loops-lmx` for every LMX conversion or review
- `loops-cli` for terminal authentication and supported commands
- `loops-email-sending-best-practices` for consent, unsubscribe, deliverability, and domain follow-ups

Treat `https://app.loops.so/openapi.json` as the API source of truth. Fetch it once per run into temporary storage, record its `info.version` in the private baseline manifest, and reuse that copy for every relevant capability check. Do not download it again for individual fields or endpoints. If installed guidance conflicts with the live spec, follow the live spec and report the discrepancy.

## Choose the run mode

- Every migration starts with a read-only proposal. Do not change repository files or Loops account state in that turn.
- Stop after the proposal for audit-only requests. For implementation requests, wait until the user replies in a later turn with `migrate` or another unmistakable approval.
- If credentials or account-level prerequisites are unavailable, complete the repository work and generate a repository-native provisioning path. Put supported dashboard settings, approvals, and rollout steps in `follow-up`; reserve `unsupported` for a real product or API gap.

## Migration guardrails

- Treat scanner output as leads, not a complete audit. Verify real call sites and broaden discovery when coverage is missing or suspicious.
- Map every active flow to Loops and remove the source sender. If approved scope changes, re-propose and ask again.
- Verify every proposed transport against the live OpenAPI. Never invent a Loops SMTP relay or raw-send endpoint; replace unsupported framework delivery with a documented Loops transactional or event path, or report the genuine product gate.
- Resolve or create every referenced Loops resource; never invent IDs or use placeholders such as `themeId="default"`.
- Preserve customer copy and local, test, self-hosted, and missing-key behavior.
- After verification, commit the migration, then ask before pushing and opening a draft PR; recheck staged and unstaged changes after every fix.
- Keep every message short by default: one screen, decision first, progress updates in one line. Offer `Say details` for the full plan or log instead of printing it; never hide what will change or what needs separate approval.

## Phase 1: Audit and propose without mutations

1. Read the target repository instructions and inspect Git status, the current branch, and the base revision.
2. Run `scripts/scan-email-stack.mjs --root <target-repository>` once when Node.js is available. Retain its JSON in temporary storage, investigate warnings, and follow the playbook to verify and expand its candidates semantically.
3. Build one baseline manifest covering every active flow, its Loops destination, behavior, cleanup, defaults, product gates, account follow-up, and pricing evidence.
4. Produce the compact proposal from that manifest using the playbook contract.
5. End with this exact CTA: `Say migrate to move forward with the migration. No existing sending will be impacted until you merge the PR.` Stop and wait.

Keep a structured baseline manifest in temporary agent storage and reuse it through the final report. Do not add audit scratch files to the target repository unless the user asks for them.

## Phase 2: Migrate safely

1. Work from the audited revision on a dedicated migration branch using the target repository's branch convention. Never discard or overwrite pre-existing user changes. If Git metadata is read-only, leave the changes uncommitted in the target repository and say so in the report; never commit in a copy elsewhere or report a commit the target repository does not contain.
2. Validate the intended Loops team with `GET /v1/api-key` before creating account resources.
3. Prefer a central adapter migration when the source repository already centralizes email delivery. Replace framework-managed delivery with a Loops-compatible transport, adapter, or application-owned send path when necessary; do not leave active sends on the source provider by default.
4. Apply the playbook's migration decisions, repository implementation, and provisioning requirements. Use `loops-lmx` for every converted template.
5. Remove source-provider code, packages, variables, and dead templates only after their replacements are verified.

Creating isolated draft resources is in scope for an authorized full migration after the target team is verified. Do not publish templates, activate workflows, send previews or live email, rotate production secrets, change DNS, delete live provider resources, or cancel the old provider without explicit user authorization.

## Phase 3: Verify and hand off

1. Run the playbook's repository, behavior, resource, and completion checks against the baseline.
2. Produce the final report card from verified resources, diff results, residual searches, and recalculated pricing.
3. Leave no more than three grouped follow-ups for account setup, activation and rollout, or old-provider shutdown.
