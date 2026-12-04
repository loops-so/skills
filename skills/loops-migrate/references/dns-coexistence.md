# DNS coexistence checklist

Load this for the sending-domain follow-up. The agent writes the checklist; DNS changes are the user's, with explicit approval. Loops must be verified on the domain before the migration PR merges, and the source must keep sending correctly until then. The sending address comes from the playbook's sender identity rules.

## Before adding Loops records

1. List the current records for the domain and its subdomains: `TXT` at the root and at any return-path or bounce subdomain, every `*._domainkey` record, `_dmarc`, and any `MX` on a sending subdomain.
2. Mark the records that belong to the source by DKIM selector, return-path subdomain, and `CNAME` targets or SPF `include:` values on the provider's domain. Confirm in the source's domain settings when ownership is unclear.
3. Copy the exact Loops records from the Loops domain settings. Never guess Loops record names or values.

## Adding Loops next to the source

- **DKIM**: add the Loops selector next to the source's; do not remove the source's.
- **SPF**: a host can have only one SPF `TXT` record. If Loops needs SPF on a host that already has one, merge the `include:` into it. Keep the total under 10 DNS lookups.
- **DMARC**: leave `_dmarc` unchanged, and check that Loops mail passes it before the merge.
- **MX**: never change the root domain's `MX`; that is inbound mail.

## Before the migration PR merges

- Loops shows the domain as verified.
- The user sends a test from Loops (a preview needs explicit approval) to a mailbox they control, and the headers show `dkim=pass` and `dmarc=pass`.
- List messages the source has already queued or scheduled. The user decides whether to let them send or cancel them and re-create them in Loops.

## Source shutdown

1. Wait until no source sends remain, including queued messages, and the final opt-out re-export in `contacts-import.md` has run.
2. Disable the source's webhooks and revoke its API keys.
3. Remove the source's DKIM, return-path, and SPF entries, keeping any still used by another tool.
4. Cancel the source plan last.
