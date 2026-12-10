# Agent handoff and task templates

A handoff should let another person or coding assistant resume from repository evidence, without hidden conversation memory or access to the same tools. Store only non-secret information and update it when scope changes. A template below is not a standing task or permission grant.

## Task intake template

```text
Requested outcome:
- What should the user observe after the change?

Constraints:
- Required behavior, compatibility, language, UI and deployment restrictions.
- Actions explicitly authorized or forbidden, especially publishing and data changes.

Repository state:
- Branch and starting commit.
- Existing modified/untracked files and which work predates this task.

Ownership:
- Relevant shared contracts, service/port/adapter, UI state and tests.
- Documentation that describes the current feature.

Acceptance evidence:
- Observable scenarios that must work.
- Appropriate checks and required isolated services.
```

## Implementation checkpoint template

```text
Objective and current scope:

Completed changes:
- Final behavior and the files that own it.

Current findings:
- Reproduced root causes, confirmed constraints and unresolved questions.

Important invariants:
- Data fidelity, access, secrets, revisions, cursor types or lifecycle concerns.

Repository state:
- Current branch/HEAD.
- Modified/untracked files; commits already created; whether anything was pushed.

Verification:
- Exact commands and revision/environment tested.
- Passes, failures, skips and prerequisites.
- Sanitized evidence/log locations if they still exist.

Resources owned by this task:
- Isolated server/database/container identifiers and how to stop them safely.
- Existing user services that must be left running.
- Never include passwords, tokens, cookie values or connection strings with secrets.

Remaining work:
1. Next concrete step and why it is needed.
2. Dependencies or user input that truly block it.
3. Required checks/publication steps still outstanding.
```

Keep an interrupted work summary short enough to scan, then link to durable docs or relevant files. A new agent should recheck Git status and the actual code before trusting a checkpoint. Temporary query snapshot IDs expire; copied browser sessions and process IDs may no longer exist.

## Completion report template

```text
Outcome:
- What changed and why it addresses the requested behavior.

Verification:
- Checks actually completed; include material skips/limits.

Delivery:
- Local-only, or authorized issue/branch/commits/PR/merge details.
- Current branch and worktree state where relevant.

Remaining limitations:
- Concrete unverified conditions or follow-up work, without claiming zero risk.
```

Do not fill a report with imagined commands, guessed results, or an exhaustive chronological transcript. State the final implementation and evidence. Preserve user-authored content and avoid adding assistant/vendor attribution to application UI, documentation examples, commit messages or review descriptions unless the user requests it.

## Cross-tool continuation

If a new assistant cannot run a shell or access a provider, it can still read the handbook and prepare a bounded patch or review. It must report that the relevant commands/actions were not executed. A missing specialized connector is not a reason to claim a remote update succeeded.

When tools are available, prefer repository-native commands and explicit paths over a predecessor's tool-specific session handles. Use a purpose-built connector or authorized CLI for remote work, verify the actual account/repository, and preserve the user's publication constraints. Do not infer permission for another deployment from a previous task's successful release.

## Release handoff template

```text
Release commit/branch:
Issue and PR, if authorized:
Remote merge and check state:
Local state:
Schema changes and compatibility:
Backup/key requirements:
Rollback/restore procedure:
Operator-owned environment/proxy/storage prerequisites:
Verification performed and omitted:
```

Keep operational secrets in the deployment's secret store, not the handoff. See [release operations](../operations/releases-and-upgrades.md) for the review and recovery procedure.
