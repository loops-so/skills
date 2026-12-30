# Loops CLI Reference

## Contents

- Source URLs
- Find A Command Or Flag
- When To Use The CLI
- Installation
- Auth And Configuration
- Global flags
- Common Workflows
- Practical Guidance

## Source URLs

- https://loops.so/docs/cli
- https://github.com/loops-so/cli
- https://github.com/loops-so/cli/blob/main/README.md

## Find A Command Or Flag

This file covers workflows and warnings. It does not list every command or flag. Read those from the installed CLI:

```bash
# Every command group
loops --help

# Usage and flags for one command
loops contacts create --help

# Command and flag details as JSON
loops agent-context
```

`loops agent-context` also gives required flags and flags that cannot be combined. Its output is long, so use `--help` for one command.

If a command here is missing locally, run `loops --version` and update the CLI.

## When To Use The CLI

Prefer the CLI when the user is:

- working from the shell
- doing one-off operational tasks
- validating or rotating credentials
- troubleshooting requests without writing application code
- inspecting output in text or JSON locally

Prefer SDKs or raw HTTP for application code.

## Installation

Prefer the official CLI docs as the source of truth if installation behavior seems to be moving.

### One-line installer (macOS, Linux, Windows via WSL)

```bash
curl -fsSL https://install.loops.so/cli | sh
```

To install a specific version or to a custom path, add `-s -- <version> <path>` after `sh`. The default install path is `~/.local/bin`.

Using a coding agent? Install the Loops CLI and agent skills together with:

```bash
curl -fsSL https://install.loops.so/wizard | sh
```

If the agent cannot run a terminal, connect the [Loops MCP server](https://loops.so/docs/mcp-server) instead.

### Homebrew

```bash
brew install loops-so/tap/loops
```

### Windows PowerShell

```pwsh
irm https://raw.githubusercontent.com/loops-so/cli/main/install.ps1 | iex
```

### Go install

```bash
go install github.com/loops-so/cli/cmd/loops@latest
```

If the user is working from source instead of using an installer, defer to the CLI repo README.

### Verify

```bash
loops --version
```

## Auth And Configuration

The CLI needs a Loops API key. You can either:

- set `LOOPS_API_KEY` in the environment, or
- store named keys with `loops auth ...`

Get the API key from `Settings > API` in Loops.

### Keyring storage

```bash
# Save a key interactively (prompts to paste), verify it, and make it the default
loops auth login my-team

# Save a key without verifying first
loops auth login my-team --skip-verify

# List stored keys
loops auth list

# Interactively pick a stored key and switch to it (requires fzf)
loops auth list --pick

# Set a stored key as the default
loops auth use my-team

# Clear the default stored key
loops auth use --clear

# Show resolved config and which key is active
loops auth status

# Print a stored API key (text prints only the key; json includes name + value)
loops auth get my-team
loops auth get my-team --output json

# Remove a stored key
loops auth logout my-team
```

`loops auth get` prints the API key to stdout. Do not run it in shared terminals or scripts that log output unless the user explicitly needs the secret.

Run `loops auth login <name>` again with a different name to store keys for multiple teams.

Use `--team <name>` on any command to select a specific stored key without changing the default.

### Environment variable

Set `LOOPS_API_KEY` directly when keyring storage is unavailable or when running in CI.

```bash
export LOOPS_API_KEY=your_api_key
```

### Auth precedence

When multiple credentials are available, the CLI resolves them in this order:

1. `LOOPS_API_KEY`
2. `--team <name>`
3. the current default stored key set with `loops auth use`
4. the only stored key, when exactly one exists

Set `NO_COLOR=1` to disable color output.

### Global flags

These apply across the CLI:

- `-o, --output text|json` (`text` is the default)
- `-t, --team <name>` to select a stored team key explicitly
- `--debug` to print API request details before sending
- `-h, --help` to show help for any command

`--pick` on list commands requires `fzf` on `PATH`. It copies the selected ID to the clipboard (or, for `auth list --pick`, switches team). Do not combine `--pick` with `--output json`.

`--web` / `-w` on `campaigns get`, `transactional get`, and `workflows get` opens the resource in the Loops web app instead of printing details. `view` is equivalent. Commands that print those resources also include a `url` field.

## Common Workflows

### Validate credentials

```bash
loops api-key
loops api-key --output json
```

Use this for a quick API-key check against the resolved config.

### Skill install

Install the Loops CLI skill so coding agents can discover and use the CLI:

```bash
loops skill install
loops skill install --all --global -y
```

The first command installs only the CLI skill. `--all` installs every Loops skill. Both need `npx` on `PATH`.

### Contacts and lists

```bash
loops contacts find --email user@example.com --output json
loops lists list --output json

loops contacts create \
  --email user@example.com \
  --first-name Alex \
  --list cm_abc123=true \
  --prop planName=Pro

loops contacts update --email user@example.com --prop planName=Unlimited
loops contacts suppression check --email user@example.com
```

- Omit `--subscribed` unless the user wants to change the subscription. New contacts are subscribed by default, and `true` can resubscribe someone who opted out.
- Default-property flags such as `--first-name` take precedence over `--prop`.
- Writing to a property that doesn't exist creates it, with a type taken from the value. `--prop` always sends a string, and JSON has no date type, so create number, boolean, and date properties with `loops contact-properties create` first. Use a camelCase name. Some names are reserved.

### Events

```bash
loops event-patterns list --output json
loops events send signup \
  --email user@example.com \
  --props ./event-props.json \
  --idempotency-key signup-user-123
```

- Event names are case-sensitive and must match the workflow trigger.
- `--props` is a path to a JSON object of event properties, for example `{"plan":"Pro","trialDays":14}`. `--contact-props` updates the contact.
- An event can start a workflow that emails a real person.

### Create, publish, and send a transactional email

```bash
# Creates an empty draft. Save draftEmailMessageId and draftEmailMessageContentRevisionId.
loops transactional create --name "Password reset" --output json

# Add the content
loops email-messages update <draftEmailMessageId> \
  --expected-revision-id <draftEmailMessageContentRevisionId> \
  --subject "Reset your password" \
  --from-name "Loops" \
  --from-email hello \
  --lmx-file ./email.lmx

loops email-messages guardian <draftEmailMessageId>
loops transactional publish <transactionalId>

loops transactional send <transactionalId> \
  --email user@example.com \
  -v resetLink=https://example.com/reset \
  --idempotency-key reset-user-123
```

- Only a published transactional email can be sent. `loops send` is an alias of `loops transactional send`.
- To edit a published email, run `loops transactional draft <transactionalId>`. It returns the existing draft, or creates one from the published version. Update that draft and publish again.
- A send to a new address creates a contact outside your audience. `--add-to-audience` puts the recipient in your audience, where they can get marketing email. Leave it out for recipients who did not ask for that.
- Attachments must be enabled for the team.

### Create a draft campaign

```bash
# Creates the campaign and an empty email message. Save emailMessageId and emailMessageContentRevisionId.
loops campaigns create --name "Spring product announcement" --output json

loops email-messages update <emailMessageId> \
  --expected-revision-id <emailMessageContentRevisionId> \
  --subject "Big spring updates" \
  --from-name "Loops" \
  --from-email hello \
  --lmx-file ./email.lmx

loops audience-segments list --output json
loops campaigns update <campaignId> --audience-segment-id <segmentId>
loops campaigns view <campaignId>
```

- A sending domain must be configured first. Once a campaign leaves draft, only its name and group can change.
- Target a campaign with a segment or a filter, not both. If both are set, the filter replaces the segment's conditions, so put every condition in the filter. Setting only one to a real value clears the other.
- Pass `"null"` to clear the mailing list, segment, or filter. It clears only the field you pass it to.
- The audience filter schema is in the API reference.
- `loops campaigns metrics` returns an error until the campaign starts sending. Opens and clicks count sends, not events.

### Edit email messages

```bash
loops email-messages get <emailMessageId> --output json
loops email-messages render <emailMessageId> --contact-prop firstName=Alex > email.html
loops email-messages preview <emailMessageId> --email user@example.com
```

- Pass the latest `contentRevisionId` to `--expected-revision-id`, and keep the one each update returns. `--force` fetches the latest revision and uses that. It can overwrite someone else's edits, and it can still return a conflict if the email changes in between.
- `--from-email` is a username only (the part before `@`). The team's sending domain is appended automatically.
- `--contact-fallback`, `--event-fallback`, and `--data-fallback` add or change only the keys you pass. Other saved fallbacks stay.
- An update can succeed with LMX `warnings`. Read them before publishing.
- `render` writes HTML and sends nothing. `preview` sends a real email to each `--email` address.
- For `render` and `preview`, campaigns accept `--contact-prop`, workflows also accept `--event-prop`, and transactional emails accept `--var` or `--json-vars`. System emails, such as the double opt-in email, accept none of these.

### Themes, components, and footers

```bash
loops themes list --output json
loops themes get <themeId> --output json
loops components list --output json
loops components update <componentId> --lmx-file ./header.lmx
loops footers list --output json
```

- Theme style changes and component body changes cascade to every email that uses them. Ask the user before updating a shared theme or component.
- Footer content has its own draft. `loops footers variant update` changes the draft, and `loops footers variant publish` makes it live.
- `loops footers set-default` can switch existing emails to the footer. Choose `--existing-emails` with the user.

### Upload an image

```bash
loops uploads create ./header.png --output json
```

Use the returned `finalUrl` in LMX `<Image src="..." />` tags.

### Build or change a workflow

```bash
loops workflows create --name "Welcome series" --output json
loops workflows get <workflowId> --output json
loops workflows nodes get <workflowId> <nodeId> --output json

# Add a timer before the exit node. Save the new node's id and workflowRevisionId.
loops workflows nodes create <workflowId> \
  --insert-mode before \
  --node-type TimerAction \
  --to-node-id <exitNodeId> \
  --expected-revision-id <revisionId> \
  --output json

# timer.json: {"typeName":"TimerAction","amount":3,"unit":"d"}
loops workflows nodes update <workflowId> <createdNodeId> \
  --payload-file ./timer.json \
  --expected-revision-id <newRevisionId>

# Check the effect on queued contacts first
loops workflows nodes delete <workflowId> <createdNodeId> --dry-run
```

- Save `workflowRevisionId` from `workflows get` and pass it to `--expected-revision-id` on each write. If it is `null`, leave the flag out. Use the one each node write returns for the next write. A stale value is rejected with a conflict.
- `--payload-file` must include a `typeName` field. The trigger and exit nodes can't be deleted.
- `workflows nodes update` doesn't accept `SendEmailAction` nodes. Write their email with `loops email-messages update`.
- Deleting nodes or changing the mailing list can remove queued contacts. Run with `--dry-run` first. `--queued-contact-policy discard` removes them.
- `loops workflows delete` refuses a workflow that is sending or has queued contacts. `--confirm` deletes it, stops sending, and cancels those contacts. Ask the user first.

### Groups

Campaigns, transactional emails, and workflows each have groups with the same commands:

```bash
loops campaign-groups list --output json
loops transactional-groups list --output json
loops workflow-groups list --output json
```

The name `"Unsorted"` is reserved.

### Completion

```bash
# Current session
source <(loops completion bash)
source <(loops completion zsh)
loops completion fish | source

# Persist (macOS Homebrew examples)
loops completion bash > $(brew --prefix)/etc/bash_completion.d/loops
loops completion zsh > $(brew --prefix)/share/zsh/site-functions/_loops
loops completion fish > ~/.config/fish/completions/loops.fish
```

Bash completion requires the `bash-completion` package. PowerShell: `loops completion powershell | Out-String | Invoke-Expression` (add that to the profile for every new session). For zsh, enable `compinit` first if it is not already on.

## Practical Guidance

- Use `--output json` when the CLI output needs to feed another program.
- Use named keys plus `loops auth use` when switching between Loops teams regularly.
- Use `--team` when you want to override the active stored key for a single command.
- Use `--debug` when you need to inspect request behavior from the terminal.
- For campaign or transactional content editing, save the content revision ID and pass it to `email-messages update --expected-revision-id`. In JSON output it is `emailMessageContentRevisionId` from `campaigns create`, `draftEmailMessageContentRevisionId` from `transactional create` and `transactional draft`, and `contentRevisionId` from `email-messages get` and `email-messages update`. Use `--force` only when overwriting concurrent edits is acceptable.
- For workflow edits, save the revision from `workflows get` and pass `--expected-revision-id` on writes, unless the revision is `null`.
- Use `view` or `get --web` when the user wants the resource opened in the Loops app. Use `metrics` for all-time engagement/delivery counters.
- Use `--lmx-file` for non-trivial LMX bodies; pair with the `loops-lmx` skill for valid markup.
- For an exact flag, run the command with `--help`, or read `loops agent-context`.
