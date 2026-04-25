import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { loadSettings, saveSettings, getSetting, storeSetting, addRepo, updateRepo, removeRepo, clearSettings } from '../src/lib/settings.js';

// Override the settings path for tests by using a temp dir
let tmpDir;
let originalHome;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yoke-test-'));
  originalHome = process.env.HOME;
  process.env.HOME = tmpDir;
});

afterEach(() => {
  process.env.HOME = originalHome;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('settings', () => {
  it('loadSettings returns empty defaults when no file exists', () => {
    const data = loadSettings();
    expect(data).toEqual({ settings: {}, repos: {}, workspaces: {} });
  });

  it('storeSetting + getSetting round-trips', () => {
    storeSetting('workspaceRoot', '/tmp/ws');
    expect(getSetting('workspaceRoot')).toBe('/tmp/ws');
  });

  it('getSetting throws on missing key', () => {
    expect(() => getSetting('nonexistent')).toThrow(/not configured/);
  });

  it('addRepo stores a repo mapping', () => {
    addRepo('owner/repo', '/path/to/repo');
    const data = loadSettings();
    expect(data.repos['owner/repo']).toBe('/path/to/repo');
  });

  it('addRepo throws on duplicate', () => {
    addRepo('owner/repo', '/path/to/repo');
    expect(() => addRepo('owner/repo', '/other')).toThrow(/already exists/);
  });

  it('updateRepo changes an existing mapping', () => {
    addRepo('owner/repo', '/old');
    updateRepo('owner/repo', '/new');
    const data = loadSettings();
    expect(data.repos['owner/repo']).toBe('/new');
  });

  it('updateRepo throws if repo not found', () => {
    expect(() => updateRepo('nope/nope', '/x')).toThrow(/not found/);
  });

  it('removeRepo deletes a mapping', () => {
    addRepo('owner/repo', '/path');
    removeRepo('owner/repo');
    const data = loadSettings();
    expect(data.repos['owner/repo']).toBeUndefined();
  });

  it('removeRepo throws if repo not found', () => {
    expect(() => removeRepo('nope/nope')).toThrow(/not found/);
  });

  it('clearSettings removes the file', () => {
    storeSetting('x', 'y');
    clearSettings();
    const data = loadSettings();
    expect(data).toEqual({ settings: {}, repos: {}, workspaces: {} });
  });
});
