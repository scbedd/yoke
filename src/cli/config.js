import { Command } from 'commander';
import readline from 'node:readline';
import path from 'node:path';
import { storeSetting, getSetting, addRepo, updateRepo, removeRepo, clearSettings, getRepos, loadSettings } from '../lib/settings.js';
import { deriveRepoId } from '../lib/git.js';

/**
 * Prompts the user for a value.
 * @param {string} prompt
 * @returns {Promise<string>}
 */
function ask(prompt) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

/**
 * Ensures critical settings exist, prompting if missing.
 * @param {string[]} keys
 */
async function ensureCriticalSettings(keys) {
  const data = loadSettings();
  for (const key of keys) {
    if (!data.settings[key]) {
      const value = await ask(`Setting "${key}" is required. Enter value: `);
      if (!value) throw new Error(`"${key}" is required.`);
      storeSetting(key, value);
    }
  }
}

/** @param {Command} program */
export function registerConfigCommands(program) {
  const config = program
    .command('config')
    .description('Manage yoke settings');

  // yoke config set <key>=<value>
  config
    .command('set')
    .description('Set a config value (key=value)')
    .argument('<pair>', 'key=value pair')
    .action((pair) => {
      const eq = pair.indexOf('=');
      if (eq === -1) throw new Error('Expected format: key=value');
      const key = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      if (!key) throw new Error('Key cannot be empty');
      storeSetting(key, value);
      console.log(`Set ${key}=${value}`);
    });

  // yoke config get <key>
  config
    .command('get')
    .description('Get a config value')
    .argument('<key>', 'setting name')
    .action((key) => {
      console.log(getSetting(key));
    });

  // yoke config clean
  config
    .command('clean')
    .description('Clear all settings')
    .action(() => {
      clearSettings();
      console.log('Settings cleared.');
    });

  // yoke config list
  config
    .command('list')
    .description('List all settings and repos')
    .action(() => {
      const data = loadSettings();
      console.log(JSON.stringify(data, null, 2));
    });

  // yoke config repo <verb>
  const repo = config
    .command('repo')
    .description('Manage repo mappings');

  repo
    .command('add')
    .description('Add a repo mapping (derives repoId from git remote)')
    .argument('<localpath>', 'local path to the git repo')
    .action((localpath) => {
      const resolved = path.resolve(localpath);
      const repoId = deriveRepoId(resolved);
      addRepo(repoId, resolved);
      console.log(`Added ${repoId} → ${resolved}`);
    });

  repo
    .command('update')
    .description('Update a repo mapping')
    .argument('<repoId>', 'repo identifier (owner/repo)')
    .argument('<localpath>', 'new local path')
    .action((repoId, localpath) => {
      const resolved = path.resolve(localpath);
      updateRepo(repoId, resolved);
      console.log(`Updated ${repoId} → ${resolved}`);
    });

  repo
    .command('remove')
    .description('Remove a repo mapping')
    .argument('<repoId>', 'repo identifier (owner/repo)')
    .action((repoId) => {
      removeRepo(repoId);
      console.log(`Removed ${repoId}`);
    });

  repo
    .command('list')
    .description('List all repo mappings')
    .action(() => {
      const repos = getRepos();
      const entries = Object.entries(repos);
      if (entries.length === 0) {
        console.log('No repos configured.');
        return;
      }
      for (const [id, p] of entries) {
        console.log(`${id} → ${p}`);
      }
    });

  // yoke config setup — interactive critical settings
  config
    .command('setup')
    .description('Interactive setup for critical settings')
    .action(async () => {
      await ensureCriticalSettings(['workspaceRoot']);
      console.log('Setup complete.');
    });
}
