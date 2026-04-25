import { Command } from 'commander';
import { registerConfigCommands } from './config.js';
import { registerWorkspaceCommands } from './workspace.js';
import { registerChecklistCommands } from './checklist.js';

/** @param {string[]} argv */
export function run(argv) {
  const program = new Command();

  program
    .name('yoke')
    .description('Developer productivity CLI for workspace management')
    .version('0.1.0');

  registerConfigCommands(program);
  registerWorkspaceCommands(program);
  registerChecklistCommands(program);

  program.parse(argv);
}
