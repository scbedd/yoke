# yoke

Developer productivity CLI for workspace management.

## Install

```bash
npm install -g yoke
```

### Shell wrapper (required for `cd` commands)

Add to your `~/.bashrc` or `~/.zshrc`:

```bash
source /path/to/yoke/shell/yoke.sh
```

## Usage

### Configure settings

```bash
yoke config set workspaceRoot=/home/you/workspaces
yoke config get workspaceRoot
yoke config list
yoke config clean           # reset all settings
yoke config setup           # interactive setup for critical settings
```

### Manage repos

```bash
yoke config repo add /path/to/local/repo   # derives owner/repo from git remote
yoke config repo list
yoke config repo update owner/repo /new/path
yoke config repo remove owner/repo
```

### Workspaces

```bash
yoke workspace create -R Azure/azure-sdk-for-python Azure/azure-sdk-for-net
yoke workspace resume         # list all workspaces
yoke workspace resume last    # cd to most recent
yoke workspace resume <guid>  # cd to specific workspace
```

