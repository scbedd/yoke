import { Command } from 'commander';
import { NotImplementedError } from '../lib/errors.js';

/** @param {Command} program */
export function registerChecklistCommands(program) {
  program
    .command('checklist')
    .description('Generate daily checklist from ADO/GitHub (not yet implemented)')
    .action(() => {
      throw new NotImplementedError('checklist');
    });
}
