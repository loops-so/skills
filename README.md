# Loops Agent Skills and Plugin

Official installable Loops skills and plugin for AI coding agents.

This repository packages `SKILL.md`-based skills for working with Loops. It is intended to help agents use the Loops API, official SDKs, the Loops CLI, LMX email markup, and email-sending best practices more accurately.

These skills are designed for agent environments that support installable skills, such as Claude Code, Codex, Cursor, and other tools that work with the `skills` CLI.

## Install skills

For `skills` CLI setup, agent-specific install targets, and the full list of flags, use the official docs:

- https://skills.sh/docs/cli

This README only documents the Loops-specific install commands.

```bash
# See what this repo contains
npx skills add loops-so/skills --list

# Install all Loops skills globally (recommended)
npx skills add loops-so/skills --global

# Install specific Loops skills globally
npx skills add loops-so/skills --global --skill loops-api
npx skills add loops-so/skills --global --skill loops-cli
npx skills add loops-so/skills --global --skill loops-lmx
npx skills add loops-so/skills --global --skill loops-email-sending-best-practices
npx skills add loops-so/skills --global --skill loops-migrate
```

Project-level installs are also supported. Omit `--global` if you want the skills scoped to the current repository instead of user-level.

### Pin A Release

This repo is versioned with GitHub Releases. For stable installs, pin a release tag instead of installing from the default branch:

```bash
npx skills add loops-so/skills#v1.0.0 --global
```

### Upgrading From Unprefixed Skill Names

Older installs used the unprefixed skill names `api`, `cli`, `email-sending-best-practices`, and `lmx`. Installing the renamed `loops-*` skills does not automatically remove those old local skills. After installing the prefixed skills, remove the old names:

```bash
npx skills remove api cli email-sending-best-practices lmx --global
```

## Plugin

This repo can also be installed as a Plugin in certain agent environments.

### Claude Code

With Claude CLI:

```bash
claude plugin marketplace add loops-so/skills
claude plugin install loops@loops-plugins
```

Inside Claude CLI:

```bash
/plugin marketplace add loops-so/skills
/plugin install loops@loops-plugins
```

In Claude Code (desktop or web):

1. Go to Customize
1. Hit the `+` button to add a personal plugin. 
1. Select **Create plugin** and then **Add marketplace**. Select **Add from repository**.
1. Input `loops-so/skills` and hit **Sync**.
1. When the UI refreshes, install the Loops plugin with the `+` button.

### Cursor

In the Cursor desktop app:

1. Go to Settings > Plugins
1. Paste in this repository URL (`https://github.com/Loops-so/skills`) where it says "Search or Paste Link".
1. Click the Loops plugin that appears, then **Add to Cursor**. Confirm with **Add Plugin**.

### Codex

Install with the CLI:

```bash
codex plugin marketplace add loops-so/skills
codex plugin add loops@loops-plugins
```

Or install via `codex-marketplace`:

```bash
npx codex-marketplace add loops-so/skills --plugin
```

### How to invoke plugin skills

| Platform        | Typical invocation                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| **Claude Code** | `/loops-api`, `/loops-cli`, `/loops-lmx`, `/loops-email-sending-best-practices`, `/loops-migrate`  |
| **Cursor**      | `/loops-api`, `/loops-cli`, `/loops-lmx`, `/loops-email-sending-best-practices`, `/loops-migrate` in Agent chat (type `/`) |
| **Codex**       | Describe the task, or `@loops` / `@` and choose a skill                                                  |

## Verify Install

After installation, try a task that should trigger one of the skills:

- "Add a contact to Loops from my Next.js backend."
- "Install the Loops CLI and authenticate against the right team."
- "Send a transactional email with the Loops CLI."
- "Design a new onboarding email using existing Loops themes/components, then write it in LMX."
- "Write an LMX onboarding email template."
- "Audit this onboarding email flow for deliverability issues."
- "Audit this repository and migrate its email stack to Loops."

## What's Included

This repo currently ships:

- five installable skills that auto-load when relevant
- detailed reference files for API, SDK, CLI, LMX, and email-program guidance

This repo does not currently ship:

- slash commands
- MCP servers

## Available Skills

### `loops-migrate`

Use this skill when you need to:

- audit an existing repository's complete email surface
- produce a baseline Loops migration report card before changes
- map every source flow to Loops campaigns, transactional emails, workflows, events, lists, themes, and components
- estimate provider code, dead files, environment variables, and packages the migration will remove
- replace provider sends with Loops transactional email, events, workflows, or campaigns
- convert React Email, MJML, HTML, or provider templates to LMX
- provision Loops themes, components, groups, and segments plus draft emails and workflows
- remove old provider code and finish with a verified report card

Example prompts:

- "Migrate this repository's email stack to Loops."
- "Show me a Loops migration report card before changing anything."
- "Replace this SMTP and React Email stack with Loops."

Skill file: [skills/loops-migrate/SKILL.md](./skills/loops-migrate/SKILL.md)

### `loops-api`

Use this skill when you need to:

- create, update, find, or delete contacts
- create and manage custom contact properties
- read mailing lists and update mailing-list membership
- send Loops events from backend code
- send transactional emails with the API or SDKs
- create draft campaigns and update email-message content
- upload images for use in email LMX content
- choose between official SDKs and raw HTTP requests
- handle rate limits, idempotency keys, and server-side-only constraints

Example prompts:

- "Add this user to Loops after signup."
- "Check whether this Loops API key is valid."
- "Send this event from my Rails app."

Skill file: [skills/loops-api/SKILL.md](./skills/loops-api/SKILL.md)

### `loops-cli`

Use this skill when you need to:

- install or update the Loops CLI
- authenticate from the terminal and manage stored team keys
- validate credentials with the CLI
- run one-off contact, list, event, or transactional-email commands
- create draft campaigns, update email-message content and upload images from the shell
- list themes and components for LMX authoring
- inspect CLI output in text or JSON from the shell

Example prompts:

- "Install the Loops CLI on macOS."
- "Log into the CLI for the staging team."
- "Send a transactional email from the terminal."

Skill file: [skills/loops-cli/SKILL.md](./skills/loops-cli/SKILL.md)

### `loops-email-sending-best-practices`

Use this skill when you need to:

- review inbox-placement or sender-reputation problems
- improve consent flows, list hygiene, or unsubscribe behavior
- improve subject lines, preview text, sender identity, or template design
- decide between lifecycle, campaign, and transactional email
- review a Loops setup for quality or deliverability gaps

Example prompts:

- "Review this welcome email for deliverability risk."
- "Should this message be transactional or marketing?"
- "How should we clean up this stale audience?"

Skill file: [skills/loops-email-sending-best-practices/SKILL.md](./skills/loops-email-sending-best-practices/SKILL.md)

### `loops-lmx`

Use this skill when you need to:

- create or edit Loops email content in LMX
- design net-new Loops emails from existing Loops themes/components and a visual reference when needed
- review LMX markup for valid tags, nesting, attributes, and variables
- use contact properties, components, sections, dynamic links, or dynamic images in Loops email content
- apply Loops email design guidance while producing valid LMX

Example prompts:

- "Design a new onboarding email using existing Loops themes/components, then write it in LMX."
- "Write a product update campaign in LMX."
- "Convert this lifecycle email copy into Loops LMX."
- "Review this LMX for compatibility."

Skill file: [skills/loops-lmx/SKILL.md](./skills/loops-lmx/SKILL.md)

## Stability Notes

- This repo is maintained by Loops.
- The Loops CLI has its own skill in this repo.
- The Loops CLI itself is still pre-release and may change faster than the API and SDK docs.
- The LMX skill tracks documented LMX behavior in the Loops editor and campaign editing API endpoints.

## Versioning And Releases

Loops skills are versioned as a single repo-level bundle with GitHub Releases and semver-style tags such as `v1.0.0`.

- Major releases include breaking install or behavior changes, such as renamed or removed skills. Release notes must include migration steps.
- Minor releases add skills, broaden documented capabilities, or refresh substantial product behavior.
- Patch releases correct docs, examples, references, or narrow behavior details without changing install names.

Use the GitHub release notes as the changelog for user-facing upgrade guidance.

## Source Of Truth

This repo is the installable Loops entry point for agent skills. When product behavior changes faster than this repo, verify against the official Loops resources:

- Docs: https://loops.so/docs
- API reference: https://loops.so/docs/api-reference/intro
- JavaScript SDK: https://loops.so/docs/sdks/javascript
- OpenAPI spec: https://app.loops.so/openapi.json
- CLI repo: https://github.com/loops-so/cli

## Contributing

Pull requests are welcome.

When updating a skill:

- keep `SKILL.md` concise and move detailed material into `references/`
- avoid duplicating the same guidance across `SKILL.md` and references
- verify product-specific details against official Loops sources
- re-run `npx skills add . --list` before merging

## Local Validation

```bash
git clone https://github.com/loops-so/skills.git
cd skills
npx skills add . --list
```

## Repository Structure

```text
skills/
  loops-api/
    SKILL.md
    references/
  loops-cli/
    SKILL.md
    references/
  loops-lmx/
    SKILL.md
    references/
  loops-email-sending-best-practices/
    SKILL.md
    references/
.cursor-plugin/plugin.json       # Cursor install
.claude-plugin/                  # Claude install
.agents/plugins/marketplace.json # General/Codex marketplace
```
