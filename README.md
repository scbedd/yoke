# yoke

Developer productivity CLI for workspace management. Spin up isolated workspaces from your tracked repos with a single command.

## Install

```bash
# clone and cd to ths repo
npm install -g .
```

### Shell wrapper (required for `cd` commands)

`yoke workspace` commands output `cd <path>` to stdout. The shell wrapper evals this so your shell actually changes directory. Add to your `~/.bashrc` or `~/.zshrc`:

```bash
source /path/to/yoke/shell/yoke.sh
```

## Configuration

All settings are stored in `~/.yoke/settings.json`. No environment variables are used.

### Settings

```bash
yoke config set <key>=<value>   # store a setting
yoke config get <key>           # retrieve a setting
yoke config list                # dump all settings and repos as JSON
yoke config clean               # wipe settings.json entirely
yoke config setup               # interactive prompt for critical settings (e.g. workspaceRoot)
```

The one required setting before creating workspaces:

```bash
yoke config set workspaceRoot=/home/you/workspaces
```

### Repo management

Register local repos so `yoke` knows where to clone from. The `repoId` (e.g. `Azure/azure-sdk-for-python`) is derived automatically from the git remote origin URL.

```bash
yoke config repo add /path/to/local/repo       # derives repoId from git remote
yoke config repo add ~/repo/azure-sdk-for-net  # supports relative paths
yoke config repo list                          # show all registered repos
yoke config repo update Azure/azure-sdk-for-python /new/path
yoke config repo remove Azure/azure-sdk-for-python
```

### Associations

Save named groups of repos for quick workspace creation.

```bash
yoke config association add sdk-all Azure/azure-sdk-for-python Azure/azure-sdk-for-js Azure/azure-sdk-for-net
yoke config association update sdk-all Azure/azure-sdk-for-python Azure/azure-sdk-for-go
yoke config association list
yoke config association remove sdk-all
```

## Workspaces

Workspaces are named with random `adjective-noun` combinations (e.g. `dopey-hawk`, `cranky-osprey`).

### Create

```bash
yoke workspace create -R Azure/azure-sdk-for-python Azure/azure-sdk-for-net
```

This will:
1. Validate all repo IDs resolve (case-insensitive matching)
2. Generate a unique workspace name (e.g. `grumpy-falcon`)
3. Create a new directory at `<workspaceRoot>/<name>/`
4. `git clone --local` each repo into `<Owner>-<repo>` subdirectories
5. Checkout `main` in each clone
6. Write `workspace_map.md` — maps relative paths to repo IDs
7. Write `prompt.md` — references the workspace map
8. `cd` you into the new workspace (via shell wrapper)

Repo ID matching is **case-insensitive** — `azure/Azure-SDK-For-Python` resolves to whichever casing was registered. Registration itself preserves the casing from the git remote URL.

### Add repos to a workspace

```bash
yoke add Azure/azure-sdk-tools
```

Must be run from **inside** a workspace directory. Clones the repo into the workspace and updates metadata.

### Show

```bash
yoke workspace show <name>      # show details by name or prefix
yoke workspace show last        # show last active workspace
```

Output uses a compact column layout:

```
  grumpy-falcon  Apr 30, 2026, 03:45 PM  (3 repos)  (last)
    Azure/azure-sdk-for-python   Azure/azure-sdk-for-js     Azure/azure-sdk-for-net
```

### Resume

```bash
yoke workspace resume           # resume most recent workspace (cd into it)
yoke workspace resume last      # same as bare resume
yoke workspace resume <name>    # resume a specific workspace by name
```

### List

```bash
yoke workspace list             # show all workspaces (most recent first)
```

Uses the same compact column layout as `show`.

## Workspace files

Each workspace contains:

- **`workspace_map.md`** — documents which subdirectory maps to which repo:
  ```markdown
  # Workspace Map

  - `./Azure-azure-sdk-for-python` → Azure/azure-sdk-for-python
  - `./Azure-azure-sdk-for-net` → Azure/azure-sdk-for-net
  ```

- **`prompt.md`** — starter file referencing the map:
  ```markdown
  - workspace structure defined in workspace_map.md
  ```

## Checklist (not yet implemented)

```bash
yoke checklist   # planned: generate daily checklist from ADO/GitHub
```

## Development

```bash
npm test            # run vitest
npm run typecheck   # tsc --noEmit (JSDoc verification)
```

