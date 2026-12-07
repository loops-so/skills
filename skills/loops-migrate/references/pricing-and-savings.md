# Migration pricing and savings

Use this model for both baseline and final reports.

## Source evidence

Prefer evidence in this order:

1. A current invoice, billing export, or user-confirmed monthly run rate.
2. A verified source plan plus current usage from account data or repository configuration.
3. The source provider's current official pricing applied to verified usage.
4. The source provider's current official pricing applied to a standardized estimated-volume band.

Do not infer a paid plan from an SDK dependency. Include only recurring email-platform costs that the migration actually replaces. Exclude engineering time and speculative revenue gains.

Choose the pricing mode before calculating:

- `current-stack`: every current sending, marketing, lifecycle/automation, and required add-on cost is known or priced
- `provider-estimate`: a removable provider or paid email platform is detected, but its actual spend or usage is unknown
- `generic-equivalent`: no removable provider or paid email platform is detected

Repository-visible delivery cost alone is not `Current stack`.

### Price the complete source stack

Classify audited flows by message semantics, not only by the SDK method they call. If the source sends both marketing and transactional email, include both source product plans in the estimate even when one provider sells and bills them separately.

Build the source monthly total from:

```text
source monthly cost =
  marketing plan
  + transactional plan and overages
  + automation-run overages used by migrated flows
  + required paid add-ons used by migrated flows
```

Use zero for a category only when the provider includes it at no additional cost for the selected tier. Omit genuinely unused categories. Do not add a hypothetical product merely because the provider offers it.

Compare that current total with the steady-state Loops cost after every active flow has moved. Never add the source and Loops prices together as the target stack; deployment overlap is temporary. Show a combined cost only when the user explicitly requests a partial or phased migration.

Use actual-stack savings or increase only for `current-stack`. For `provider-estimate`, price every applicable product category from the detected provider's current official schedule at the selected volume band. Do not substitute the generic benchmark just because billing is unavailable. Use `generic-equivalent` only when the audit finds no removable provider or paid email platform.

## Estimated-volume bands

When subscribed contacts, monthly sends, or current spend are missing, produce a clearly labeled estimate instead of omitting the cost comparison.

Use these paired monthly scenarios:

| Band | Marketing contacts | Transactional emails |
| --- | ---: | ---: |
| Small | 1,000 | 10,000 |
| Growth | 10,000 | 100,000 |
| Scale | 100,000 | 1,000,000 |
| Large | 1,000,000 | 10,000,000 |

Choose the band:

1. Use reliable product evidence such as audience size, active users, or observed send volume.
2. Round upward to the smallest band that does not understate that evidence.
3. If only contacts are known, estimate 10 monthly transactional emails per contact. If only transactional volume is known, estimate marketing contacts at 10% of that volume.
4. Do not use GitHub stars, downloads, or repository size as audience evidence.
5. If no scale evidence exists, use the Growth band: `10k marketing contacts · 100k transactional emails/mo`.

Fetch the source provider's current official pricing and price the same marketing-contact and transactional-volume scenario on both platforms. When both types of flow exist, sum both source plans before comparing them with Loops. Label estimated inputs in the report; never present them as observed usage.

## Confidence and wording

Classify every calculation:

- `verified`: a current invoice or user-confirmed spend plus observed usage
- `usage-backed`: observed contact and send volume priced against current public schedules
- `illustrative`: a standardized volume band priced against current public schedules
- `generic-equivalent`: a provider-neutral benchmark used only when no removable provider or paid email platform is detected

Use wording that matches the evidence:

- For `verified` or `usage-backed`, use `Expected savings` or `Expected increase` and retain the pricing date in the private manifest.
- For `illustrative`, begin with `Illustrative estimate · assumes ...`, prefix derived costs and differences with `≈`, and use `Potential savings` or `Potential increase`.
- For `provider-estimate`, label the source side `Current provider estimate`; keep the provider name and pricing evidence private.
- End an illustrative comparison with `Actuals vary by usage and plan.`
- For `generic-equivalent`, begin with `Illustrative equivalent · assumes ...`, label the source side `Generic equivalent`, and use `Potential consolidation savings`. State that it is a benchmark, not observed billing.

Do not describe an illustrative result as actual, verified, or expected. Do not use the bare verb `save` for scenario-based figures.

## Loops price

Open `https://loops.so/pricing` during every audit and record the access date. Use the live official schedule rather than copying tier prices into the skill.

Choose the lowest plan that supports:

- the current subscribed-contact count
- monthly send volume when evaluating the Free plan
- removal of the Powered by Loops footer when required
- any explicitly priced add-on or contract requirement

Transactional recipients do not count as subscribed contacts unless they also receive marketing email. Paid Loops plans include transactional sending and do not charge per seat or send according to the current public pricing page; verify this has not changed.

Use the current public Loops list price in the migration report and savings calculation. Do not apply, mention, imply, or expose any private discount, credit, comp, negotiated rate, or other commercial arrangement. Commercial terms are outside the report.

Keep the comparison provider-neutral in user-facing output. Label the source side `Current stack` for complete scope or `Current provider estimate` for provider-estimate scope; do not name or link to the source company, provider, product plan, or pricing page. Retain those names and URLs only in private pricing evidence.

## Calculation

Normalize both products to monthly USD:

```text
monthly savings = current recurring monthly cost - public Loops monthly list price
annual savings = monthly savings × 12
percentage savings = monthly savings ÷ current recurring monthly cost × 100

generic consolidation savings = generic equivalent benchmark - public Loops monthly list price
generic percentage savings = generic consolidation savings ÷ generic equivalent benchmark × 100
```

Round currency to whole dollars unless cents materially change the result. Round percentages to the nearest whole percent.

For complete scope, label a negative result `expected increase` for verified or usage-backed calculations and `potential increase` for illustrative calculations. For provider-estimate scope, use `potential savings` or `potential increase`. If complete current spend is zero, show the dollar difference and omit the percentage. If the public Loops price meets or exceeds the generic benchmark, omit the generic delta and flag the benchmark for refresh.

## Missing inputs

Use this provider-neutral equivalent only when no removable provider or paid email platform is detected. If a provider is detected, use its current official pricing at the selected volume band instead.

Never use `$0/mo` as a missing-data fallback.

- `Illustrative equivalent · assumes 10k marketing contacts + 100k transactionals/mo`
- `Generic equivalent ≈$115/mo · Loops $99/mo`
- `Potential consolidation savings ≈$16/mo · $192/year (≈14%). Benchmark only; actuals vary by usage and plan.`

The $115 Growth-band benchmark represents separate transactional delivery and lifecycle/marketing tooling with comparable public self-serve scope. It is not a claim about the audited repository's current bill and must not replace detected-provider pricing. Recalculate the Loops side from the live public price and recalculate the difference; keep the benchmark provider-neutral in the report.

Replace the estimate with actuals when a bill, contact count, or send volume becomes available.

Keep pricing mode, plan inputs, product categories, URLs, access dates, scope completeness, actual-versus-estimated status, selected band, assumptions, and math in the internal manifest. The one-screen report shows at most three cost lines.
