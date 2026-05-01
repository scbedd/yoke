import { Command } from 'commander';
import fs from 'node:fs';
import path from 'node:path';
import { loadSettings, saveSettings, getSetting, storeSetting, resolveRepo } from '../lib/settings.js';
import { cloneLocal, resetToMain } from '../lib/git.js';
import { ConfigError } from '../lib/errors.js';
import { step, info, dim, green, bold, cyan, yellow, formatWorkspaceBlock } from '../lib/ui.js';
import { generateWorkspaceName } from '../lib/names.js';

/** @param {Command} program */
export function registerWorkspaceCommands(program) {
  const workspace = program
    .command('workspace')
    .description('Manage workspaces');

  workspace
    .command('create')
    .description('Create a new workspace with cloned repos')
    .requiredOption('-R, --repos <repoIds...>', 'repo identifiers to include')
    .action((opts) => {
      const data = loadSettings();
      const workspaceRoot = data.settings.workspaceRoot;
      if (!workspaceRoot) throw new ConfigError('workspaceRoot not set. Run: yoke config set workspaceRoot=<path>');

      const repoIds = /** @type {string[]} */ (opts.repos);

      // Resolve all repos upfront before creating anything
      const resolved = repoIds.map(id => resolveRepo(id));

      const existing = new Set(Object.keys(data.workspaces));
      const name = generateWorkspaceName(existing);
      const wsPath = path.join(workspaceRoot, name);

      let done = step(`Creating workspace in ${wsPath}`);
      fs.mkdirSync(wsPath, { recursive: true });
      done();

      /** @type {{ repoId: string, relPath: string }[]} */
      const mappings = [];

      info('Cloning repos locally...');
      for (const { repoId, localPath } of resolved) {
        const dirName = repoId.replace(/\//g, '-');
        const relPath = `./${dirName}`;
        const targetPath = path.join(wsPath, dirName);

        done = step(`  ${repoId} → ${relPath}`);
        cloneLocal(localPath, targetPath);
        resetToMain(targetPath);
        done();

        mappings.push({ repoId, relPath });
      }

      // Write workspace_map.md
      const mapLines = ['# Workspace Map', '', ...mappings.map(m => `- \`${m.relPath}\` → ${m.repoId}`), ''];
      fs.writeFileSync(path.join(wsPath, 'workspace_map.md'), mapLines.join('\n'));

      // Write prompt.md
      fs.writeFileSync(path.join(wsPath, 'prompt.md'), '- workspace structure defined in workspace_map.md\n');

      // Record workspace
      data.workspaces[name] = {
        location: wsPath,
        created: new Date().toISOString(),
        repos: repoIds,
      };
      data.settings.lastSession = name;
      saveSettings(data);

      // Output cd command for shell wrapper to eval
      console.log(`cd ${wsPath}`);
    });

  workspace
    .command('show')
    .description('Show details for a workspace')
    .argument('<target>', 'guid (full or prefix) or "last"')
    .action((target) => {
      const data = loadSettings();
      const guid = resolveWorkspaceId(data, target);
      const ws = data.workspaces[guid];
      const isLast = guid === data.settings.lastSession;
      process.stderr.write(formatWorkspaceBlock(guid, ws, { last: isLast }) + '\n');
    });

  workspace
    .command('list')
    .description('List all workspaces')
    .action(() => {
      const data = loadSettings();
      const entries = Object.entries(data.workspaces);
      if (entries.length === 0) {
        info('No workspaces.');
        return;
      }
      entries.sort((a, b) => b[1].created.localeCompare(a[1].created));
      info(`${bold('Workspaces:')}`);
      for (const [guid, ws] of entries) {
        const isLast = guid === data.settings.lastSession;
        process.stderr.write(formatWorkspaceBlock(guid, ws, { last: isLast }) + '\n');
      }
    });

  workspace
    .command('resume')
    .description('Resume a workspace (no args or "last"=most recent, <guid>=specific)')
    .argument('[target]', 'guid or "last"')
    .action((target) => {
      const data = loadSettings();

      // No target or "last" → resume most recent session
      const guid = (!target || target === 'last') ? data.settings.lastSession : target;
      if (!guid) throw new ConfigError('No last session recorded. Create one first: yoke workspace create -R <repoId>');

      const ws = data.workspaces[guid];
      if (!ws) throw new ConfigError(`Workspace "${guid}" not found.`);

      if (!fs.existsSync(ws.location)) throw new ConfigError(`Workspace path missing: ${ws.location}`);

      info(`Resuming ${dim(guid)}`);
      info(`  repos: ${ws.repos.map(r => cyan(r)).join(', ')}`);

      // Update lastSession and output cd
      data.settings.lastSession = guid;
      saveSettings(data);
      console.log(`cd ${ws.location}`);
    });

  // yoke add <repoId> — add repo to current workspace (#3)
  program
    .command('add')
    .description('Add a repo to the current workspace (must be run from inside a workspace)')
    .argument('<repoId>', 'repo identifier to add')
    .action((repoId) => {
      const data = loadSettings();
      const cwd = process.cwd();

      // Find the workspace that owns cwd
      const match = Object.entries(data.workspaces).find(([, ws]) =>
        cwd === ws.location || cwd.startsWith(ws.location + path.sep)
      );
      if (!match) throw new ConfigError('Not inside a workspace directory. cd into a workspace first.');

      const [guid, ws] = match;
      const { repoId: canonical, localPath } = resolveRepo(repoId);

      if (ws.repos.includes(canonical)) throw new ConfigError(`Repo "${canonical}" already in workspace.`);

      const dirName = canonical.replace(/\//g, '-');
      const targetPath = path.join(ws.location, dirName);

      let done = step(`Cloning ${canonical}`);
      cloneLocal(localPath, targetPath);
      resetToMain(targetPath);
      done();

      // Update metadata
      ws.repos.push(canonical);

      // Rewrite workspace_map.md
      const mappings = ws.repos.map(r => `- \`./${r.replace(/\//g, '-')}\` → ${r}`);
      fs.writeFileSync(path.join(ws.location, 'workspace_map.md'), ['# Workspace Map', '', ...mappings, ''].join('\n'));

      saveSettings(data);
      info(`Added ${canonical} to workspace ${dim(guid.slice(0, 8))}`);
    });
}

/**
 * Resolves a workspace target to a full guid.
 * Accepts "last", full guid, or prefix match.
 * @param {import('../lib/settings.js').YokeSettings} data
 * @param {string} target
 * @returns {string}
 */
function resolveWorkspaceId(data, target) {
  if (target === 'last') {
    const guid = data.settings.lastSession;
    if (!guid) throw new ConfigError('No last session recorded.');
    if (!data.workspaces[guid]) throw new ConfigError(`Workspace "${guid}" not found.`);
    return guid;
  }
  // Exact match
  if (data.workspaces[target]) return target;
  // Prefix match
  const matches = Object.keys(data.workspaces).filter(k => k.startsWith(target));
  if (matches.length === 1) return matches[0];
  if (matches.length === 0) throw new ConfigError(`Workspace "${target}" not found.`);
  throw new ConfigError(`Ambiguous prefix "${target}" matches ${matches.length} workspaces.`);
}
