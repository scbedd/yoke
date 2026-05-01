import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let tmpDir;
let originalHome;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-show-test-'));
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

function runYokeIn(cwd, ...args) {
  const bin = path.resolve('bin/yoke.js');
  return execSync(`node ${bin} ${args.join(' ')}`, {
    encoding: 'utf-8',
    cwd,
    env: { ...process.env, HOME: tmpDir },
  }).trim();
}

function runYokeStderr(...args) {
  const bin = path.resolve('bin/yoke.js');
  const stderrFile = path.join(tmpDir, 'stderr.txt');
  try {
    execSync(`node ${bin} ${args.join(' ')} 2>${stderrFile}`, {
      encoding: 'utf-8',
      env: { ...process.env, HOME: tmpDir },
    });
  } catch (e) {
    // read stderr even on error
  }
  return fs.readFileSync(stderrFile, 'utf-8').trim();
}

/** Strip ANSI escape codes */
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

function setupWorkspace() {
  const sourceRepo = path.join(tmpDir, 'source-repo');
  fs.mkdirSync(sourceRepo);
  execSync('git init -b main && git config user.email "test@test.com" && git config user.name "Test" && git commit --allow-empty -m init', { cwd: sourceRepo, stdio: 'pipe' });

  const wsRoot = path.join(tmpDir, 'workspaces');
  runYoke('config', 'set', `workspaceRoot=${wsRoot}`);

  const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
  const data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
  data.repos['test/repo'] = sourceRepo;
  data.repos['test/other'] = sourceRepo;
  fs.writeFileSync(settingsPath, JSON.stringify(data, null, 2));

  return { sourceRepo, wsRoot, settingsPath };
}

describe('workspace show command', () => {
  it('shows workspace details by full name', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');

    const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
    const data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    const name = data.settings.lastSession;

    const stderr = runYokeStderr('workspace', 'show', name);
    const output = strip(stderr);
    expect(output).toContain(name);
    expect(output).toContain('(1 repo)');
    expect(output).toContain('test/repo');
  });

  it('shows workspace by prefix', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');

    const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
    const data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    const name = data.settings.lastSession;
    const prefix = name.split('-')[0];

    const stderr = runYokeStderr('workspace', 'show', prefix);
    const output = strip(stderr);
    expect(output).toContain(name);
    expect(output).toContain('test/repo');
  });

  it('shows workspace by "last"', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');

    const stderr = runYokeStderr('workspace', 'show', 'last');
    const output = strip(stderr);
    expect(output).toContain('(1 repo)');
    expect(output).toContain('(last)');
  });

  it('throws on unknown workspace', () => {
    setupWorkspace();
    expect(() => runYoke('workspace', 'show', 'nonexistent')).toThrow();
  });
});

describe('yoke add command', () => {
  it('adds a repo to the current workspace', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');

    const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
    let data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    const name = data.settings.lastSession;
    const wsDir = data.workspaces[name].location;

    // Add second repo — must run from inside workspace
    runYokeIn(wsDir, 'add', 'test/other');

    data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    expect(data.workspaces[name].repos).toContain('test/other');
    expect(data.workspaces[name].repos).toHaveLength(2);

    // Clone directory should exist
    expect(fs.existsSync(path.join(wsDir, 'test-other'))).toBe(true);
  });

  it('throws when adding duplicate repo', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');

    const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
    const data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    const wsDir = data.workspaces[data.settings.lastSession].location;

    expect(() => runYokeIn(wsDir, 'add', 'test/repo')).toThrow();
  });

  it('throws when not inside a workspace directory', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');
    // Run from tmpDir which is NOT inside the workspace
    expect(() => runYokeIn(tmpDir, 'add', 'test/other')).toThrow();
  });
});
