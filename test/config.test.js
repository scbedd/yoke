import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let tmpDir;
let originalHome;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-cfg-test-'));
  originalHome = process.env.HOME;
  process.env.HOME = tmpDir;
});

afterEach(() => {
  process.env.HOME = originalHome;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function runYoke(...args) {
  const bin = path.resolve('bin/yoke.js');
  return execSync(`node ${bin} ${args.join(' ')}`, {
    encoding: 'utf-8',
    env: { ...process.env, HOME: tmpDir },
  }).trim();
}

describe('config commands', () => {
  it('config set + get round-trips', () => {
    runYoke('config', 'set', 'workspaceRoot=/tmp/ws');
    const out = runYoke('config', 'get', 'workspaceRoot');
    expect(out).toBe('/tmp/ws');
  });

  it('config get throws on missing key', () => {
    expect(() => runYoke('config', 'get', 'nope')).toThrow();
  });

  it('config clean removes settings', () => {
    runYoke('config', 'set', 'x=y');
    runYoke('config', 'clean');
    expect(() => runYoke('config', 'get', 'x')).toThrow();
  });

  it('config repo add + list + remove', () => {
    // Create a temp git repo
    const repo = path.join(tmpDir, 'myrepo');
    fs.mkdirSync(repo);
    execSync('git init && git remote add origin https://github.com/owner/myrepo.git', { cwd: repo, stdio: 'pipe' });

    runYoke('config', 'repo', 'add', repo);
    const list = runYoke('config', 'repo', 'list');
    expect(list).toContain('owner/myrepo');

    runYoke('config', 'repo', 'remove', 'owner/myrepo');
    const list2 = runYoke('config', 'repo', 'list');
    expect(list2).toBe('No repos configured.');
  });
});
