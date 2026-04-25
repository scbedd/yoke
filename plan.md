# Yoke — Implementation Plan

## What is Yoke?

`yoke` is a globally-installed npm CLI tool (`yoke` on PATH) for developer productivity. Pure JS with JSDoc annotations verified by `tsc`. Tests via `vitest`.

Two main features:
1. **Workspace management** (core) — spin up isolated workspaces from tracked repos
2. **Daily checklist** (stubbed for now) — ADO/GitHub "lay of the land"

## Decisions

- **cd behavior**: Shell function wrapper (`eval`-based) so `yoke workspace resume` changes the parent shell's cwd.
- **repoId derivation**: `yoke config repo add <localpath>` parses `git remote get-url origin` to extract `owner/repo` automatically.
- **Workspace cloning**: `git clone --local` from the source repo (fast hardlinks, proper independent clone), then checkout main.
- **CLI framework**: `commander.js`.
- **No env vars**: All config via `yoke config`, stored in `~/.yoke/settings.json`.

## Settings Schema

```jsonc
{
    "settings": {
        "workspaceRoot": "/home/semick/repo/yoke-workspaces/",
        "lastSession": "<guid>",
        // other key-value settings
    },
    "repos": {
        "Azure/azure-sdk-for-python": "/home/semick/repo/azure-sdk-for-python",
        "scbedd/azure-sdk-for-net": "/home/semick/repo/sdk-for-net"
    },
    "workspaces": {
        "<guid>": {
            "location": "/home/semick/repo/yoke-workspaces/<guid>/",
            "created": "ISO datetime",
            "repos": ["Azure/azure-sdk-for-python", "scbedd/azure-sdk-for-net"]
        }
    }
}
```

## Repo Structure

```
yoke/
├── package.json
├── jsconfig.json              # tsc strictness for JSDoc
├── vitest.config.js
├── bin/
│   └── yoke.js                # #!/usr/bin/env node entry point
├── shell/
│   └── yoke.sh                # Shell function wrapper for eval-based cd
├── src/
│   ├── cli/
│   │   ├── index.js           # Commander program definition + command registration
│   │   ├── config.js          # yoke config commands
│   │   ├── workspace.js       # yoke workspace commands
│   │   └── checklist.js       # yoke checklist (stub)
│   ├── lib/
│   │   ├── settings.js        # storeSetting/getSetting + settings.json I/O
│   │   ├── git.js             # git helpers (clone --local, get remote origin)
│   │   └── errors.js          # YokeError, NotImplementedError, ConfigError
│   └── extension/
│       └── .gitkeep           # placeholder for future vscode extension
├── test/
│   ├── settings.test.js
│   ├── config.test.js
│   ├── workspace.test.js
│   └── git.test.js
├── AGENTS.md
└── README.md
```

## Commands

### `yoke config <key>=<value>`
Store a setting. Runs an ask-answer loop for critical missing settings (e.g. `workspaceRoot`) before any action.

### `yoke config clean`
Clears `~/.yoke/settings.json`. Forces fresh setup.

### `yoke config repo add <localpath>`
Derives repoId from `git remote get-url origin`, stores `repoId → localpath` mapping.

### `yoke config repo update <repoId> <localpath>`
Updates an existing repo mapping.

### `yoke config repo remove <repoId>`
Removes a repo mapping.

### `yoke workspace create -R <repoId1> [repoId2...]`
```
guid = crypto.randomUUID()
mkdir workspaceRoot/<guid>
for each repoId:
  git clone --local <source-path> <owner>-<repo>
  cd <owner>-<repo> && git checkout main
touch prompt.md
record workspace in settings.json, set lastSession
stdout: "cd <workspace-path>"  (eval'd by shell wrapper)
```

### `yoke workspace resume`
Lists all workspaces, descending by creation date.

### `yoke workspace resume <guid>`
Outputs `cd <path>` for that workspace (eval'd by shell wrapper).

### `yoke workspace resume last`
Outputs `cd <path>` for `lastSession`.

### `yoke checklist`
Throws `NotImplementedError`. Future: writes `checklist_MM_dd_yyyy.md` from ADO data.

## Todos

### 1. project-setup
Scaffold npm project: `package.json` with `"bin": { "yoke": "./bin/yoke.js" }`, `"type": "module"`. Install `commander` as dep, `vitest` + `typescript` as devDeps. Create `jsconfig.json` with `checkJs: true, strict: true`. Create `vitest.config.js`.

### 2. errors-module
Create `src/lib/errors.js` — `YokeError` (base), `NotImplementedError`, `ConfigError`. Simple classes, early-throw philosophy.

### 3. settings-module
Create `src/lib/settings.js` — `loadSettings()`, `saveSettings()`, `getSetting(name)`, `storeSetting(name, value)`, `getRepos()`, `addRepo(repoId, localPath)`, `updateRepo(repoId, localPath)`, `removeRepo(repoId)`, `clearSettings()`. Reads/writes `~/.yoke/settings.json`. Throws on missing critical settings when accessed.

**Depends on**: errors-module

### 4. git-helpers
Create `src/lib/git.js` — `deriveRepoId(localPath)` (parses `git remote get-url origin` → `owner/repo`), `cloneLocal(sourcePath, targetPath)` (runs `git clone --local`), `resetToMain(repoPath)` (checkout main, clean). Uses `child_process.execSync`.

**Depends on**: errors-module

### 5. cli-entrypoint
Create `bin/yoke.js` (shebang entry) and `src/cli/index.js` (commander program with `config`, `workspace`, `checklist` subcommands registered). Just wiring — delegates to command modules.

**Depends on**: project-setup

### 6. config-commands
Create `src/cli/config.js` implementing all `yoke config` subcommands. Critical settings ask-answer loop for essential missing settings.

**Depends on**: settings-module, git-helpers, cli-entrypoint

### 7. workspace-commands
Create `src/cli/workspace.js` implementing `create`, `resume`, `resume <guid>`, `resume last`.

**Depends on**: settings-module, git-helpers, cli-entrypoint

### 8. checklist-stub
Create `src/cli/checklist.js` — throws `NotImplementedError`.

**Depends on**: errors-module, cli-entrypoint

### 9. shell-wrapper
Create `shell/yoke.sh` — bash function `yoke()` that captures stdout, evals if it starts with `cd `, otherwise prints.

### 10. unit-tests
Vitest tests for settings, config, workspace, and git modules.

**Depends on**: all implementation todos

### 11. readme-update
Update `README.md` with installation, shell wrapper setup, and usage examples.

**Depends on**: all implementation todos

