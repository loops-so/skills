# Loops migration playbook

## Contents

1. [Efficient repository discovery](#efficient-repository-discovery)
2. [Inventory and classification](#inventory-and-classification)
3. [Migration decisions](#migration-decisions)
4. [Repository implementation](#repository-implementation)
5. [Account provisioning](#account-provisioning)
6. [Report-card contract](#proposal-and-final-report-card-contract)
7. [Verification](#verification)

## Efficient repository discovery

### Establish the base

Capture:

- repository root
- repository instructions
- base branch and commit
- current worktree status
- package managers and languages
- relevant workspace/package boundaries
- validation commands

If the worktree is dirty, identify pre-existing files and exclude their unrelated changes from migration counts. Never clean or reset them.

### Scan in batches

If Node.js is available, begin with the bundled scanner:

```bash
node <loops-migrate-skill>/scripts/scan-email-stack.mjs \
  --root <target-repository> > <temporary-scan.json>
```

It scans tracked and unignored files plus local `.env.*` files once and emits JSON candidates for packages, provider references, sends, auth emails, templates, environment variables, behavior signals, and physical line counts for candidate files. Verify its candidates semantically and investigate any emitted warnings before proposing; it intentionally does not decide whether a helper invocation is a real delivery flow or whether an entire candidate file will be deleted.

Treat `candidateFiles` and the reported line numbers as the initial inspection boundary. Do not immediately repeat the scanner with broad repository-wide searches. Start with:

1. Provider dependencies and environment schema
2. Central delivery adapters
3. Reported send-call lines and their imported symbols
4. Referenced templates and shared components
5. Contact, event, webhook, and unsubscribe paths implicated by those flows
6. Relevant tests and deployment documentation

For a candidate over 500 lines, read only a bounded range around each reported line first. Follow exact wrapper, template, and configuration identifiers with targeted `rg -n` searches. Use `--max-columns 300` and exclude lockfiles, source maps, generated output, fixtures, and assets so embedded or minified content cannot flood the result. Open an entire large file only when the bounded reads do not establish behavior.

Expand to a broader search only when a wrapper definition, import, template, configuration value, or required behavior remains unresolved. Adapt the patterns to the detected language and provider. Avoid treating UI text such as “Resend code” as a provider match; require an import, package dependency, environment variable, constructor, endpoint, or delivery method.

When a central adapter exists, read it before its call sites. Its parameter and return contract usually determines the smallest safe migration.

### Reuse external evidence

Once the scanner identifies the source products, fetch the public Loops price and every required source marketing, transactional, automation, and add-on price concurrently with semantic tracing. Fetch each pricing page once and retain the values, URL, and access date in the private manifest.

Do not reread the skill or repeat completed discovery while assembling the report. Build the proposal from the retained scan, flow map, and pricing evidence.

### Trace behavior, not names

For every distinct send flow, capture:

- call site and business trigger
- recipient source
- transactional, workflow/lifecycle, or campaign intent
- subject, preview, sender, reply-to, CC, and BCC behavior
- template and dynamic variables
- immediate, delayed, or scheduled delivery
- idempotency behavior
- attachments
- failure and retry semantics
- test/development fallback
- unsubscribe or notification-preference behavior

Treat one invocation site as one send call. Treat a shared template used by multiple calls as one template. Treat a business trigger with distinct delivery behavior as one flow.

For an email-only migration, the headline active-flow count must equal the sum of primary transactional, workflow, and campaign destinations. It must not equal the raw send-call or template count unless those happen to represent the same distinct behaviors.

Show a numeric destination for every flow, including framework-managed auth email. For example, use `2 transactionals` plus an implementation note about the application-owned delivery path; never replace the resource count with prose such as `auth via SMTP`.

## Inventory and classification

Inventory these categories even when the count is zero:

| Category | Examples |
| --- | --- |
| Providers | SDKs, SMTP transports, raw HTTP clients |
| Send calls | Direct calls and wrapper invocations |
| Templates | React Email, MJML, HTML, text, provider-hosted |
| Shared presentation | Layout, footer, theme, reusable blocks, images |
| Delivery flows | Transactional, scheduled, lifecycle, campaign |
| Contacts | Create, update, user ID, properties, mailing lists |
| Events | Existing product events and event payloads |
| Automation | Schedules, delays, branches, audience filters |
| Compliance | Consent, unsubscribes, suppression, preferences |
| Provider callbacks | Delivery, bounce, complaint, inbound webhooks |
| Configuration | Keys, domains, sender identities, resource IDs |
| Dependencies | Provider SDKs, renderers, SMTP packages |

Classify each item:

- `automatic`: implement it in repository code or through the API using an opinionated default.
- `follow-up`: Loops supports it, but a person must enable a setting, verify a domain, approve content, publish, activate, add credentials, or perform production rollout.
- `unsupported`: Loops has no equivalent capability or required source information is genuinely unavailable.

Do not turn ordinary configuration or approval into a blocker. Unknown target-team access, CC/BCC enablement, a sending-domain check, visual approval, publishing, activation, DNS, secret rollout, and old-provider shutdown are follow-ups. Continue with code changes, draft resources, configuration names, and the provisioning path.

Only use `unsupported` when the migration cannot preserve the behavior with the current Loops product and API. Explain the exact product gate and required enabling work; do not turn it into a hybrid end state or call the migration complete while it remains unresolved.

## Migration decisions

### Decision defaults

Make the migration concrete without pausing for choices that can safely be changed later.

#### Sender identity

Default to one Loops team and one verified sending domain. Use one canonical address unless the source has a clear system-versus-human/lifecycle distinction; in that case, use at most two local parts on the same domain:

1. System, security, and product-notification email uses the established system local part, or `no-reply` when none exists.
2. Lifecycle, marketing, or person-led email uses the established human local part, or `hello` when none exists.
3. Vary `fromName` within those categories when useful.
4. Preserve dynamic reply-to behavior separately.
5. Do not create extra sending domains merely to distinguish system, lifecycle, and support email.
6. When source addresses use multiple functional subdomains under one registrable domain, collapse them to the registrable product domain unless the target Loops team already has a verified canonical sending subdomain. Do not select `send.`, `auth.`, a return-path, or a DKIM subdomain merely because it appears in source configuration.

Record the chosen address or two-address split and names in the report. Treat domain verification or a later change of sender as follow-up, not an unresolved migration decision.

For a reusable starter kit, framework template, or self-hosted project, use `verified deployment domain`; never claim the framework vendor's, repository owner's, or example address's domain as the sender default.

#### Mailing-list name

Use an explicit source topic name when one exists. When the source has one generic marketing/unsubscribe category but no durable topic name, use `Product updates & tips`. Do not prefix the product or company name when the Loops team context already supplies it.

#### Email type

- Specific user action, security, receipt, invitation, or product notification: transactional, also when delayed.
- Delayed, scheduled, onboarding, activation, retention, churn-prevention, win-back, cancellation-offer, or other lifecycle behavior: event-triggered workflow, even when its first email sends immediately.
- One-off or broad audience send: campaign.
- Source marketing/unsubscribe category: preserve it with a mailing list and associate the workflow or campaign with that list.

When the source labels a send as marketing, preserve that classification by default. Do not postpone the mapping because the product team may rename or reorganize the list later.

#### Presentation

- Create one shared theme by default.
- Create a second theme only when the source has a material system-versus-marketing visual distinction.
- Create components for genuinely repeated static or namespace-compatible blocks, especially the logo/header and product-specific preference-management content.
- Upload repository-owned static images to Loops instead of relying on source-repository or provider-hosted URLs.

#### Derived and conditional content

LMX does not execute application code. Automatically hoist source template logic into deterministic call-site variables:

- URL formatting becomes values such as `url` and `displayUrl`.
- Optional platform fields become a precomputed `platformDetails` string.
- Optional names become a precomputed `displayName`.
- Date, currency, list, and conditional text formatting remains in application code unless the exact behavior belongs in a workflow property.

Update the call site and LMX together. Conditional JSX, string replacement, and formatting are migration work, not follow-up.

### Immediate product email

Use a transactional email when the source sends one recipient an immediate operational message caused by an account or product action. Promotional retention or cancellation content remains lifecycle and maps to a workflow even when triggered immediately.

Map:

- source template props to `{data.*}` variables
- provider idempotency to the `Idempotency-Key` header
- dynamic subject, from, reply-to, CC, or BCC to data variables in the email-message fields
- provider attachments to Loops attachments only after attachment access is confirmed
- provider response errors to the existing application error contract
- a provider batch call to one transactional send per recipient, each with its own `Idempotency-Key`, within the API rate limit
- caller-built bodies to structured `{data.*}` fields, with `<For>` for repeated items, changing the call site to pass them; do not pass markup in a variable

Do not add recipients to the marketing audience unless the source behavior and consent model justify `addToAudience`.

### Delayed, scheduled, or lifecycle email

Prefer an event-triggered workflow when the source provider schedules a send, when application code implements a delay, or when a lifecycle sequence can move out of the request path.

Exception: delayed operational email that must reach every recipient regardless of marketing consent, such as a security alert, billing notice, or receipt, stays transactional. Keep the delay in the application's existing job queue or scheduler, or add a durable one; an in-process timer loses the email on restart. Never ship the flow without its delay; if no durable scheduler can be added in the migration, record the flow as `unsupported` and keep it on the source until one exists. Workflow emails skip unsubscribed contacts and carry an unsubscribe link, and the triggering event creates a Loops contact.

Typical migration:

1. Send an event from the application with stable contact identity and event properties.
2. Create a draft workflow.
3. Change the initial blank trigger to an event trigger.
4. Add and configure a timer when delay is required.
5. Add a `SendEmailAction`.
6. Update its `emailMessageId` with LMX and sending fields.
7. Run Guardian.

Workflow emails use `{contact.*}` and `{event.*}` LMX variables. Register or discover the event pattern before relying on event properties. Set fallback values for optional event properties.

The public API has read endpoints for event patterns but no direct create endpoint. A new real event can establish a pattern, but it also creates or updates a contact and may trigger an existing workflow. Never send a synthetic event only to seed a pattern during an audit or default provisioning run. If the pattern does not exist, leave an explicit rollout step or require a separately authorized `--seed-events` mode that uses a clearly identified non-production contact.

### Campaign or broadcast

Create a campaign draft when the source flow targets an audience rather than a single product action. Preserve:

- mailing list, segment, or filter targeting
- group organization
- sender fields
- subject and preview
- LMX content
- schedule metadata when the API supports the source behavior

Do not schedule or send the campaign without explicit approval.

### Contacts and consent

Map stable application user IDs to `userId` where available. Preserve:

- email and identity changes
- contact properties used for personalization or targeting
- mailing-list membership
- explicit subscribed/unsubscribed state
- notification preferences that are narrower than global email consent

Do not convert a product notification preference into global suppression. Do not re-subscribe suppressed contacts unless explicitly authorized.

Routine contact updates leave `subscribed` and `mailingLists` out unless the user just opted in or out; `true` re-subscribes a contact who unsubscribed in Loops. When the application stores its own unsubscribe flag, write `contact.unsubscribed` and `contact.mailingList.unsubscribed` back to it with a Loops webhook.

### Templates and presentation

Use the `loops-lmx` skill for every conversion.

- Convert shared brand styling into a Loops theme when several emails use it.
- Convert genuinely shared blocks into components.
- Upload static images before using them as LMX `src`.
- Use `{data.*}` for transactional variables, `{event.*}` for workflow event properties, and `{contact.*}` for contact properties.
- Let Loops append its required footer. Preserve custom notification-preference links or other product-specific footer content above it.
- Rebuild custom tables and unsupported layout with valid LMX structures. Hoist conditional rendering and generated text into call-site variables. Keep visual approval as follow-up.
- When a call site references a template by ID and its content lives with the source provider, export the subject, preview, and active HTML through the provider's template API or dashboard before converting. Without read access, record it as a `follow-up` for that flow and convert the rest.
- Run Guardian after the saved LMX compiles.

### Provider callbacks and unsupported behavior

The public OpenAPI does not replace every provider callback or account control. Put DNS, key rollout, and old-account shutdown in follow-up. If application code depends on a provider callback such as delivery status or inbound email and no verified Loops interface replaces it, record the product gate and required enabling work. Keep the current runtime intact only until its Loops replacement is verified; do not present that temporary overlap as the migration end state.

## Repository implementation

### Prefer a central adapter

If the source application already uses one provider wrapper:

1. Preserve its public call contract where practical.
2. Replace the provider client inside the wrapper.
3. Introduce explicit Loops resource IDs or event names.
4. Change only the call sites that move to workflows, campaigns, or contacts.
5. Preserve development no-op or log behavior for self-hosted environments.

This approach reduces diff size and keeps error handling consistent. Do not retain a misleading provider-named wrapper after migration.

### Avoid runtime discovery

Do not list resources by name on every request. Provision once and store stable IDs using the repository's existing environment or configuration system.

Use clear configuration names, for example:

```text
LOOPS_API_KEY
LOOPS_TRANSACTIONAL_OTP_ID
LOOPS_TRANSACTIONAL_ORGANIZATION_INVITE_ID
LOOPS_WORKFLOW_FIRST_PROJECT_ID
```

Use the target repository's naming conventions. Never commit real values.

### Preserve source behavior

Verify these explicitly:

- missing-key behavior in development and production
- provider response shapes relied on by callers
- retry and idempotency behavior
- parallel send and partial-failure behavior
- rate limits
- custom sender domains
- reply-to, CC, and BCC
- delayed delivery
- attachments
- notification settings and unsubscribe behavior

## Account provisioning

Generate a repository-native provisioning script when the migration creates multiple account resources, the project is self-hosted, or different deployments need their own Loops team.

Prefer one generic script generated for the target repository over a provider- or customer-specific script bundled with this skill.

The script should:

1. Default to a read-only `--dry-run`; require `--apply` for writes.
2. Validate the team with `GET /v1/api-key` and print only non-secret identity.
3. List existing resources and match only stable names owned by the migration.
4. Create or reuse groups, themes, components, audience segments, transactional emails, campaigns, and workflows.
5. Use returned revision IDs for every email-message and workflow mutation.
6. Upload required assets and persist returned URLs in generated LMX.
7. Run Guardian after each email-message update.
8. Never publish, activate, send events, send previews, send email, delete, or rotate credentials.
9. Print the environment-variable names and created IDs for the operator to store.
10. Be idempotent: a second run should report no duplicate resources and perform no unnecessary writes.

Keep generated LMX or provisioning manifests only when they are useful source artifacts for self-hosting or future updates. Otherwise avoid adding migration scratch files.

## Proposal and final report-card contract

Use one compact schema for the read-only `proposal` and verified `final`. Keep either output short by default: at most 12 lines and 150 words before the CTA, decision first. Do not add per-flow bullets, rationale, or caveats beyond one line; end the body with `Say details for the per-flow plan.` and give the per-flow plan, evidence, and assumptions only when asked. Never move `If approved`, `Unsupported`, or anything that needs separate approval behind `details`. Do not calculate a projected grade; retain supporting detail in the baseline manifest for drill-down only.

The proposal contains:

- project, audit commit, and active-flow count
- `Move to Loops`: compact counts for the relevant destination resources
- `Clean up`: send calls, adapters, estimated or verified source lines, dead code, and package impact
- `Cost`: the public Loops list price and consolidation scope; include the complete source-stack total, monthly, annual, and percentage difference only when `pricing-and-savings.md` permits a delta
- `Defaults`: sender, mailing-list, and presentation decisions in one or two lines
- `If approved`: two plain-language sentences covering what the migration will change and what remains out of scope
- `Unsupported`: when a confirmed product or API gap blocks the migration, describe the missing behavior in one sentence without credentials or contact data. Show that sentence as the draft report and ask whether to send it to Loops. Submit it via [`POST /v1/feedback`](https://loops.so/docs/api-reference/send-feedback) only if the user approves that report.

Omit empty categories unless the zero is decision-useful. Do not list every email, event property, send variable, package name, file, or per-file line count in the default report.

Count only top-level Loops resources in the headline. A timer, filter, branch, experiment, variant, or workflow email is a node inside a workflow, not a standalone migration resource. Keep node counts and delay behavior in the internal manifest or workflow drill-down.

Use proposal tense consistently: `to create`, `to replace`, `to remove`, and `to add`. Never describe proposed work as already created, replaced, removed, or added.

Count unique dependency package names only when they are declared in the audited repository and migration makes them removable without affecting unrelated code. Do not count generated or transitive packages. A framework package that also powers the application is not email-stack cleanup. Keep per-workspace declarations in the private manifest so duplicates do not inflate the headline.

Write `If approved` as the two prose sentences shown in the template, adapting only the account-resource clause for self-hosted projects. Keep behavior-preservation details in the manifest unless requested.

### Internal supporting detail

The retained migration manifest must still map every active source flow to exactly one primary Loops destination and record:

- campaigns; transactional emails and groups; workflows, emails, timers, filters, and branches
- events and event properties; contacts and properties; mailing lists and audience segments
- themes, components, and uploaded assets
- sending call sites, provider adapters, source files, dead files, dependencies, environment variables, and documentation
- pricing date and source, actual or estimated volume, selected scenario band, marketing-contact count, transactional volume, marketing volume, automation runs, product-level source costs, source total, public Loops tier, and calculation confidence
- sender choices, topic mappings, presentation structure, derived variables, idempotency, self-hosted behavior, and every necessary human follow-up

Use physical source lines for the baseline estimate. Include every full source file planned for deletion plus provider-only constants or exports that become unused. Count dead code across templates and those provider-only symbols, not only dead template files. Record the sorted included-file and symbol list in the private manifest so repeated audits produce the same sum. Label the number `estimated removal`; do not predict the final net diff. The final report uses Git diff statistics and reports:

- lines added and deleted
- files added, changed, and deleted
- verified dead-code removal
- package declarations removed and added
- residual provider imports, calls, variables, templates, and documentation

Keep gross removal and net diff distinct. Generated lockfile churn is reported separately when material.

Supported dashboard settings, approvals, publishing, activation, credentials, DNS, cutover, and old-provider retirement belong under `Later`; they are not blockers. Record `Unsupported` only for behavior with no viable Loops equivalent, keep its intended Loops destination in scope, and treat it as a gate on full cutover.

Use the project name only in the report title. Keep the body provider- and framework-neutral: use `current provider`, `provider adapter`, and `framework-managed auth`; retain technical product names only in private evidence or requested drill-down.

Keep API and schema versions in the private manifest. Do not display them in the proposal or final report.

Assemble the report once from the retained manifest. Verify that active flows reconcile to primary destinations, workflow nodes are not top-level resources, pricing follows `pricing-and-savings.md`, and the proposal ends with the exact CTA from `SKILL.md`. Do not reopen the repository or redo pricing during presentation validation.

### Presentation

Presentation must not change the canonical report's facts, calculations, approval boundary, or completion status. In Codex, use the `visualize` skill when available.

When running in Claude, present the report on the available native surface:

- In Claude web, desktop, or Cowork, use an inline report-card visual when available.
- In Claude Code, use `artifact-design` and the Artifact tool when available; otherwise use the Markdown template below. Do not change the user's global output style.

Do not write reports into the target repository, open a separate browser view, show migration activity in a proposal, or use Mermaid for exact report-card values.

### Markdown fallback

Replace every placeholder from the retained manifest:

```markdown
### Project · Loops migration proposal
`Proposal` · audited `<commit>` · **8 email flows**

| Move to Loops | Clean up | Estimated removal |
| --- | --- | --- |
| **6** transactionals<br>**2** workflows<br>**0** campaigns | **10** send calls<br>**1** adapter<br>**6** packages | **~767** source lines<br>**71** dead-code lines |

| Shared resources | Defaults |
| --- | --- |
| 1 mailing list · 1 theme · 3 components · 1 asset | example.com · no-reply for system · alex for lifecycle |

**<Confidence>** · <assumptions when required>

<Complete scope: Current stack ≈$<total>/mo · Loops $<loops>/mo · potential savings ≈$<monthly>/mo / $<annual>/year (≈<percent>%).>
<Provider-estimate scope: Current provider estimate ≈$<total>/mo · Loops $<loops>/mo · potential savings ≈$<monthly>/mo / $<annual>/year (≈<percent>%). Actuals vary by usage and plan.>
<No-provider scope: Generic equivalent ≈$<benchmark>/mo · Loops $<loops>/mo · potential consolidation savings ≈$<monthly>/mo / $<annual>/year (≈<percent>%). Benchmark only; actuals vary by usage and plan.>

**If approved.** Create an isolated migration branch, update the application to use Loops, and create the required draft Loops resources. Publishing, activation, live sends, DNS changes, and current-provider shutdown remain out of scope.
```

Final report template (each field one line; at most 12 lines):

```markdown
### Project · Loops migration
`<Migration complete | Ready for review>` · branch `<branch>` · commit `<sha>` · **<n> email flows moved**

| Moved to Loops | Cleaned up | Diff |
| --- | --- | --- |
| **1** transactional<br>**2** workflows | **5** send calls<br>**3** packages | **+329 / −75** lines |

**Checks:** <n> passed · not run: <one phrase>
**Remaining:** 1. <account setup, one phrase> 2. <activation and rollout> 3. <old-provider shutdown>
**Needs your yes:** <publish, activate, import, push, each one word or phrase>

Say details for the verification log.
```

Append the proposal CTA from `SKILL.md` outside the dashboard. For the final report, use verified results, show `Migration complete` only after every completion check passes, and replace `If approved` and the CTA with no more than three grouped `Remaining` actions, one line each, then `Say details for the verification log.` Keep checks run, diff detail, and per-resource notes for `details`. Add `Unsupported` only when nonempty.

Do not claim generic benefits such as analytics or workflows unless the migration actually creates the necessary event, contact, or email structure.

## Verification

### Repository

- Run formatter, lint, typecheck, build, and tests at the scope required by the touched code.
- Re-run exact provider import, constructor, endpoint, environment-variable, and send-method searches.
- Confirm package manifests and lockfiles no longer retain removable provider or renderer packages.
- Confirm no generated or user-owned files were overwritten.
- Confirm no secret value appears in the diff.

### Behavior

- Compare every baseline send flow with a final destination.
- Verify dynamic variables, subjects, sender fields, reply-to, CC/BCC, idempotency, scheduling, attachments, and error handling.
- Verify development and self-hosted behavior without a Loops key.
- Verify notification preferences and consent behavior independently from global suppression.

### Loops resources

- Confirm the target team.
- Confirm created resources are drafts and names/IDs are recorded.
- Confirm LMX updates succeeded with current revision IDs.
- Run Guardian and record errors and warnings per email message.
- Confirm provisioning is idempotent when a setup script is generated.
- Do not use a sent preview as a validation step unless the user explicitly authorizes the recipient and send.

### Completion

The migration is not complete if:

- any discovered send flow lacks a destination
- any active send still uses the source provider
- a template or resource ID is invented
- Guardian has errors
- required repository checks fail
- provider code is claimed removed but remains reachable
- account work is claimed complete without verified account state
- the final report omits known follow-up or unsupported behavior
