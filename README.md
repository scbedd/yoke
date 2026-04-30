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

## Workspaces

### Create

```bash
yoke workspace create -R Azure/azure-sdk-for-python Azure/azure-sdk-for-net
```

This will:
1. Validate all repo IDs resolve (case-insensitive matching)
2. Create a new directory at `<workspaceRoot>/<uuid>/`
3. `git clone --local` each repo into `<Owner>-<repo>` subdirectories
4. Checkout `main` in each clone
5. Write `workspace_map.md` — maps relative paths to repo IDs
6. Write `prompt.md` — references the workspace map
7. `cd` you into the new workspace (via shell wrapper)

Repo ID matching is **case-insensitive** — `azure/Azure-SDK-For-Python` resolves to whichever casing was registered. Registration itself preserves the casing from the git remote URL.

### Resume

```bash
yoke workspace resume           # resume most recent workspace (cd into it)
yoke workspace resume last      # same as bare resume
yoke workspace resume <guid>    # resume a specific workspace by its UUID
```

### List

```bash
yoke workspace list             # show all workspaces (most recent first)
```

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

