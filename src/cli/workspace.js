import { Command } from 'commander';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadSettings, saveSettings, getSetting, storeSetting } from '../lib/settings.js';
import { cloneLocal, resetToMain } from '../lib/git.js';
import { ConfigError } from '../lib/errors.js';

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
      fs.mkdirSync(wsPath, { recursive: true });

      const repoIds = /** @type {string[]} */ (opts.repos);

      for (const repoId of repoIds) {
        const sourcePath = data.repos[repoId];
        if (!sourcePath) throw new ConfigError(`Repo "${repoId}" not found. Run: yoke config repo add <path>`);

        const dirName = repoId.replace(/\//g, '-');
        const targetPath = path.join(wsPath, dirName);
        cloneLocal(sourcePath, targetPath);
        resetToMain(targetPath);
      }

      // Touch prompt.md
      fs.writeFileSync(path.join(wsPath, 'prompt.md'), '');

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
    .command('resume')
    .description('Resume a workspace (no args=list, <guid>=go to it, "last"=most recent)')
    .argument('[target]', 'guid or "last"')
    .action((target) => {
      const data = loadSettings();

      // No target: list all workspaces descending
      if (!target) {
        const entries = Object.entries(data.workspaces);
        if (entries.length === 0) {
          console.log('No workspaces.');
          return;
        }
        entries.sort((a, b) => b[1].created.localeCompare(a[1].created));
        for (const [guid, ws] of entries) {
          const marker = guid === data.settings.lastSession ? ' (last)' : '';
          console.log(`${guid}  ${ws.created}  [${ws.repos.join(', ')}]${marker}`);
        }
        return;
      }

      // "last" → resolve to lastSession guid
      const guid = target === 'last' ? data.settings.lastSession : target;
      if (!guid) throw new ConfigError('No last session recorded.');

      const ws = data.workspaces[guid];
      if (!ws) throw new ConfigError(`Workspace "${guid}" not found.`);

      if (!fs.existsSync(ws.location)) throw new ConfigError(`Workspace path missing: ${ws.location}`);

      // Update lastSession and output cd
      data.settings.lastSession = guid;
      saveSettings(data);
      console.log(`cd ${ws.location}`);
    });
}
