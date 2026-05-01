import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let tmpDir;
let originalHome;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-assoc-test-'));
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

describe('config association commands', () => {
  it('association add creates a named group', () => {
    runYoke('config', 'association', 'add', 'sdk-all', 'Azure/sdk-python', 'Azure/sdk-js');
    const output = runYoke('config', 'association', 'list');
    expect(output).toContain('sdk-all');
    expect(output).toContain('Azure/sdk-python');
    expect(output).toContain('Azure/sdk-js');
  });

  it('association add throws on duplicate name', () => {
    runYoke('config', 'association', 'add', 'mygroup', 'a/b');
    expect(() => runYoke('config', 'association', 'add', 'mygroup', 'c/d')).toThrow();
  });

  it('association update changes the repos', () => {
    runYoke('config', 'association', 'add', 'mygroup', 'a/b');
    runYoke('config', 'association', 'update', 'mygroup', 'x/y', 'z/w');
    const output = runYoke('config', 'association', 'list');
    expect(output).toContain('x/y');
    expect(output).toContain('z/w');
    expect(output).not.toContain('a/b');
  });

  it('association update throws on missing name', () => {
    expect(() => runYoke('config', 'association', 'update', 'nope', 'a/b')).toThrow();
  });

  it('association remove deletes the group', () => {
    runYoke('config', 'association', 'add', 'gone', 'a/b');
    runYoke('config', 'association', 'remove', 'gone');
    const output = runYoke('config', 'association', 'list');
    expect(output).not.toContain('gone');
  });

  it('association remove throws on missing name', () => {
    expect(() => runYoke('config', 'association', 'remove', 'nope')).toThrow();
  });

  it('association list shows empty message when none exist', () => {
    const output = runYoke('config', 'association', 'list');
    expect(output).toContain('No associations configured.');
  });
});
