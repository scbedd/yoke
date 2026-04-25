import { describe, it, expect } from 'vitest';
import { deriveRepoId } from '../src/lib/git.js';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

describe('deriveRepoId', () => {
  it('derives repoId from a local git repo', () => {
    // Create a temp git repo with a known remote
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-git-test-'));
    execSync('git init', { cwd: tmp, stdio: 'pipe' });
    execSync('git remote add origin https://github.com/TestOwner/test-repo.git', { cwd: tmp, stdio: 'pipe' });

    const id = deriveRepoId(tmp);
    expect(id).toBe('TestOwner/test-repo');

    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('handles SSH remote URLs', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-git-test-'));
    execSync('git init', { cwd: tmp, stdio: 'pipe' });
    execSync('git remote add origin git@github.com:Azure/azure-sdk-for-python.git', { cwd: tmp, stdio: 'pipe' });

    const id = deriveRepoId(tmp);
    expect(id).toBe('Azure/azure-sdk-for-python');

    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('throws for non-git directory', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-git-test-'));
    expect(() => deriveRepoId(tmp)).toThrow(/git remote/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
