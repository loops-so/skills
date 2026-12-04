# Webhook event map

Load this when the source has a provider callback handler. Loops sends one webhook stream per team to one URL set in the dashboard; registering it is a follow-up. Payloads and signature verification are in the `loops-api` skill (`http-api.md`, Webhooks).

## Decide per handler

Trace what the handler's output feeds (suppression tables, account flags, CRM, audit logs, analytics). Loops suppresses its own hard bounces and spam complaints, so a handler whose only effect was suppressing or logging those can be removed. Replace it when anything else consumes the signal.

## Map by meaning

List the source events the handler branches on, classify each by meaning, and use the Loops event:

| Meaning | Loops event |
| --- | --- |
| Sent | `transactional.email.sent`, `campaign.email.sent`, `loop.email.sent` |
| Delivered | `email.delivered` |
| Temporary failure | `email.softBounced` |
| Permanent failure | `email.hardBounced` |
| Spam complaint | `email.spamReported` |
| Opened, clicked | `email.opened`, `email.clicked` (campaign and workflow only) |
| Global unsubscribe | `contact.unsubscribed` |
| List unsubscribe | `contact.mailingList.unsubscribed` |
| Resubscribe from the preference center | `email.resubscribed` |
| Contact created, deleted, list subscribe | `contact.created`, `contact.deleted`, `contact.mailingList.subscribed` |

Semantics to preserve:

- `contact.unsubscribed` also fires for a hard bounce and for a contact delete. If the handler must tell these apart, check for the matching `email.hardBounced` or `contact.deleted`.
- An unsubscribe link sends `email.unsubscribed` plus the matching `contact.*` event. Handle the `contact.*` event only, so one opt-out is recorded once.
- Read the recipient from `contactIdentity.email`. The `email` object on email events describes the message (`id`, `emailMessageId`, `subject`), not the recipient.
- If the handler correlates events with stored per-message IDs, confirm the application can store `email.id` from Loops before relying on it; otherwise record the gap.

## Gaps

- No open or click events for transactional email.
- Workflow events keep `loop` names (`loop.email.sent`, `sourceType: "loop"`).
- A source event with no meaning in the table above has no Loops equivalent; record it as `unsupported`.

## Rewrite the handler

- Replace signature verification with the Loops procedure in `http-api.md`, including timestamp tolerance and multiple signatures after a secret rotation. Reuse the existing verification library only if it implements that procedure.
- Loops sends one event per request; remove array handling.
- Use `webhook-id` for idempotency.
