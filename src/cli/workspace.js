import { Command } from 'commander';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadSettings, saveSettings, getSetting, storeSetting } from '../lib/settings.js';
import { cloneLocal, resetToMain } from '../lib/git.js';
import { ConfigError } from '../lib/errors.js';
import { step, info, dim, green, bold, cyan, yellow } from '../lib/ui.js';

/**
 * Formats a workspace entry for display.
 * @param {string} guid
 * @param {{ location: string, created: string, repos: string[] }} ws
 * @param {string} [lastSession]
 */
function formatWorkspace(guid, ws, lastSession) {
  const date = new Date(ws.created);
  const fmt = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const repos = ws.repos.map(r => cyan(r)).join(', ');
  const marker = guid === lastSession ? `  ${green('(last)')}` : '';
  return `  ${dim(guid)}  ${fmt}  [${repos}]${marker}`;
}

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

      const guid = crypto.randomUUID();
      const wsPath = path.join(workspaceRoot, guid);

      let done = step(`Creating workspace in ${wsPath}`);
      fs.mkdirSync(wsPath, { recursive: true });
      done();

      const repoIds = /** @type {string[]} */ (opts.repos);

      /** @type {{ repoId: string, relPath: string }[]} */
      const mappings = [];

      info('Cloning repos locally...');
      for (const repoId of repoIds) {
        const sourcePath = data.repos[repoId];
        if (!sourcePath) throw new ConfigError(`Repo "${repoId}" not found. Run: yoke config repo add <path>`);

        const dirName = repoId.replace(/\//g, '-');
        const relPath = `./${dirName}`;
        const targetPath = path.join(wsPath, dirName);

        done = step(`  ${repoId} → ${relPath}`);
        cloneLocal(sourcePath, targetPath);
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
      data.workspaces[guid] = {
        location: wsPath,
        created: new Date().toISOString(),
        repos: repoIds,
      };
      data.settings.lastSession = guid;
      saveSettings(data);

      // Output cd command for shell wrapper to eval
      console.log(`cd ${wsPath}`);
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
        process.stderr.write(formatWorkspace(guid, ws, data.settings.lastSession) + '\n');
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
}
