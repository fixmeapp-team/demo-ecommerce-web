---
name: git-conventions
description: Format of commit messages, pull request titles and pull request descriptions in this repository. Use whenever writing a commit message, creating or editing a pull request, or reviewing whether commits and PRs follow the rules.
---

# Commit and pull request conventions

## Title and commit message format

A pull request title and **every** commit message (its first line) look like this:

```
[#<issue>] <type>(<module>): <description>
```

| Part | Rule |
|---|---|
| `[#<issue>]` | The GitHub issue the change belongs to. Optional, but expected: leave it out only when there really is no ticket, and then create one if the work is more than a trivial fix. |
| `<type>` | One of `feature`, `improvement`, `refactor`, `bugfix` (see below). |
| `<module>` | The module or area the change is in (see below). `project` when the change has no single module. |
| `<description>` | What the change does, in the imperative ("add", not "added" or "adds"), with no full stop at the end. Short enough that the whole line stays around 72 characters. |

### Types

| Type | Use for | Matches ticket kind |
|---|---|---|
| `feature` | A capability that did not exist before | Feature |
| `improvement` | A change to something that exists: behaviour, performance, tooling, docs, process | Improvement |
| `refactor` | Restructuring code without changing what it does | Improvement |
| `bugfix` | Making something work that should work | Bug |

### Modules

| Module | Covers |
|---|---|
| `UserAccount`, `ProductCatalog`, `OrderProcessing`, … | A `backend-php` business module; the folder name under `backend-php/modules/` |
| `backend-php`, `backend-rust`, `backend-go` | A backend outside a single business module: shared code in `backend-php/app/`, scaffold, config, dependencies |
| `contracts` | `contracts/openapi.yaml` and its tooling |
| `dev-docker` | Docker, Compose and the Makefile |
| `web` | The React storefront and admin dashboard |
| `testing-contract`, `testing-e2e` | The contract tests, the end-to-end tests |
| `project` | Several areas at once, or none in particular: docs, conventions, CI, repository setup |

### Examples

| Don't | Do |
|---|---|
| `Add health check endpoints to backend-php` | `[#17] feature(backend-php): add the /v1/health readiness endpoint` |
| `fix bug` | `[#31] bugfix(OrderProcessing): restore stock when an order is cancelled` |
| `[#18] Docker: added healthcheck.` | `[#18] feature(dev-docker): add a health check for backend-php` |
| `refactor(project): cleanup` | `[#40] refactor(ProductCatalog): move term deletion rules into an action` |
| `[#24] improvement: add PR rules` | `[#24] improvement(project): add pull request and commit rules` |

The rest of a commit message is free: a blank line, then the body explaining what and why, then any trailers.

A pull request with several commits takes the title of its main change. Each commit keeps its own type and module.

## Pull request description

Every pull request uses the sections from `.github/pull_request_template.md`:

```markdown
## What and why

What this PR does, and why we need it. Link the ticket: "Closes #123" or "Part of #123".

## Background context

Anything else a reviewer needs: decisions and trade-offs, what was left out and why,
follow-ups, how it was tested, and what could not be tested.

## Checklist

- [ ] PR has a ticket attached
- [ ] Commits and PR title follow the format `[#<issue>] <type>(<module>): <description>`
- [ ] Every change has a test where possible
```

Tick a checklist item only when it is true. If one cannot be met, leave it unticked and say why in **Background context** (for example, a documentation-only change has nothing to test).

## Reviewing

When reviewing a pull request, check the title and every commit against the format above, and that the description has all three sections with an honest checklist.
