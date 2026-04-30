import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

let tmpDir;
let originalHome;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-ws-test-'));
  originalHome = process.env.HOME;
  process.env.HOME = tmpDir;
});

afterEach(() => {
  process.env.HOME = originalHome;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

/** Helper: run yoke CLI and capture stdout */
function runYoke(...args) {
  const bin = path.resolve('bin/yoke.js');
  return execSync(`node ${bin} ${args.join(' ')}`, {
    encoding: 'utf-8',
    env: { ...process.env, HOME: tmpDir },
  }).trim();
}

describe('workspace commands', () => {
  it('workspace resume with no workspaces throws', () => {
    expect(() => runYoke('workspace', 'resume')).toThrow();
  });

  it('workspace create requires workspaceRoot', () => {
    expect(() => runYoke('workspace', 'create', '-R', 'foo/bar')).toThrow();
  });

  it('workspace create + resume round-trip', () => {
    // Set up: create a source repo to clone from
    const sourceRepo = path.join(tmpDir, 'source-repo');
    fs.mkdirSync(sourceRepo);
    execSync('git init -b main && git config user.email "test@test.com" && git config user.name "Test" && git commit --allow-empty -m init', { cwd: sourceRepo, stdio: 'pipe' });

    // Configure yoke
    const wsRoot = path.join(tmpDir, 'workspaces');
    runYoke('config', 'set', `workspaceRoot=${wsRoot}`);

    // Add repo mapping manually via settings
    const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
    const data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    data.repos['test/repo'] = sourceRepo;
    fs.writeFileSync(settingsPath, JSON.stringify(data, null, 2));

    // Create workspace
    const cdOutput = runYoke('workspace', 'create', '-R', 'test/repo');
    expect(cdOutput).toMatch(/^cd /);

    // Bare resume should cd (same as resume last)
    const resumeOutput = runYoke('workspace', 'resume');
    expect(resumeOutput).toMatch(/^cd /);
    expect(resumeOutput).toBe(cdOutput);

    // Resume last should also work
    const lastOutput = runYoke('workspace', 'resume', 'last');
    expect(lastOutput).toMatch(/^cd /);
    expect(lastOutput).toBe(cdOutput);

    // List should show the workspace
    const listOutput = runYoke('workspace', 'list');
    // list outputs to stderr, stdout should be empty
    expect(listOutput).toBe('');
  });

  it('workspace create resolves repoIds case-insensitively', () => {
    const sourceRepo = path.join(tmpDir, 'source-repo');
    fs.mkdirSync(sourceRepo);
    execSync('git init -b main && git config user.email "test@test.com" && git config user.name "Test" && git commit --allow-empty -m init', { cwd: sourceRepo, stdio: 'pipe' });

    const wsRoot = path.join(tmpDir, 'workspaces');
    runYoke('config', 'set', `workspaceRoot=${wsRoot}`);

    const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
    const data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    data.repos['Microsoft/mcp'] = sourceRepo;
    fs.writeFileSync(settingsPath, JSON.stringify(data, null, 2));

    // Should resolve despite wrong casing
    const cdOutput = runYoke('workspace', 'create', '-R', 'microsoft/MCP');
    expect(cdOutput).toMatch(/^cd /);

    // Workspace dir should use canonical casing
    const wsDir = cdOutput.replace('cd ', '');
    expect(fs.existsSync(path.join(wsDir, 'Microsoft-mcp'))).toBe(true);
  });

  it('workspace create validates all repos before creating workspace', () => {
    const sourceRepo = path.join(tmpDir, 'source-repo');
    fs.mkdirSync(sourceRepo);
    execSync('git init -b main && git config user.email "test@test.com" && git config user.name "Test" && git commit --allow-empty -m init', { cwd: sourceRepo, stdio: 'pipe' });

    const wsRoot = path.join(tmpDir, 'workspaces');
    runYoke('config', 'set', `workspaceRoot=${wsRoot}`);

    const settingsPath = path.join(tmpDir, '.yoke', 'settings.json');
    const data = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
    data.repos['valid/repo'] = sourceRepo;
    fs.writeFileSync(settingsPath, JSON.stringify(data, null, 2));

    // Should fail without creating workspace dir
    expect(() => runYoke('workspace', 'create', '-R', 'valid/repo', 'bogus/repo')).toThrow();

    // No workspace directories should have been created
    expect(fs.existsSync(wsRoot)).toBe(false);
  });
});
