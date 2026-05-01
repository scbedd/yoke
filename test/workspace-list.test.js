import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let tmpDir;
let originalHome;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-list-test-'));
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
  data.repos['Azure/azure-sdk-for-python'] = sourceRepo;
  data.repos['Azure/azure-sdk-for-js'] = sourceRepo;
  data.repos['Azure/azure-sdk-for-net'] = sourceRepo;
  fs.writeFileSync(settingsPath, JSON.stringify(data, null, 2));

  return { sourceRepo, wsRoot, settingsPath };
}

describe('workspace list display — NEW format', () => {
  it('shows workspace name (adjective-noun format)', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');

    const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
    const data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    const name = data.settings.lastSession;

    const stderr = runYokeStderr('workspace', 'list');
    const output = strip(stderr);

    // Name should be adjective-noun format and fully shown
    expect(name).toMatch(/^[a-z]+-[a-z]+$/);
    expect(output).toContain(name);
  });

  it('shows repo count in parentheses', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'Azure/azure-sdk-for-python', 'Azure/azure-sdk-for-js', 'Azure/azure-sdk-for-net');

    const stderr = runYokeStderr('workspace', 'list');
    const output = strip(stderr);
    expect(output).toContain('(3 repos)');
  });

  it('shows repos on separate indented lines below header', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'Azure/azure-sdk-for-python', 'Azure/azure-sdk-for-js', 'Azure/azure-sdk-for-net');

    const stderr = runYokeStderr('workspace', 'list');
    const output = strip(stderr);
    const lines = output.split('\n');

    // Find the workspace header line (has the adjective-noun name)
    const headerIdx = lines.findIndex(l => l.match(/^\s+[a-z]+-[a-z]+\s/));
    expect(headerIdx).toBeGreaterThan(-1);

    // Repos should NOT be on the header line in brackets
    expect(lines[headerIdx]).not.toContain('[');

    // Next line(s) should contain the repos
    const repoLines = lines.slice(headerIdx + 1).filter(l => l.trim().length > 0);
    expect(repoLines.length).toBeGreaterThan(0);
    const allRepoText = repoLines.join(' ');
    expect(allRepoText).toContain('Azure/azure-sdk-for-python');
    expect(allRepoText).toContain('Azure/azure-sdk-for-js');
    expect(allRepoText).toContain('Azure/azure-sdk-for-net');
  });

  it('does NOT use bracket notation for repos', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');

    const stderr = runYokeStderr('workspace', 'list');
    const output = strip(stderr);
    // Old format used [repo1, repo2] - new format does not
    expect(output).not.toMatch(/\[.*test\/repo.*\]/);
  });

  it('marks last workspace with (last)', () => {
    setupWorkspace();
    runYoke('workspace', 'create', '-R', 'test/repo');

    const stderr = runYokeStderr('workspace', 'list');
    const output = strip(stderr);
    expect(output).toContain('(last)');
  });
});
