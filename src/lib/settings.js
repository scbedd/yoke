import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { ConfigError } from './errors.js';

/**
 * @typedef {{ settings: Record<string, string>, repos: Record<string, string>, workspaces: Record<string, { location: string, created: string, repos: string[] }>, associations?: Record<string, string[]> }} YokeSettings
 */

function yokeDir() { return path.join(os.homedir(), '.yoke'); }
function settingsPath() { return path.join(yokeDir(), 'settings.json'); }

/** @returns {YokeSettings} */
export function loadSettings() {
  const p = settingsPath();
  if (!fs.existsSync(p)) {
    return { settings: {}, repos: {}, workspaces: {} };
  }
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

/** @param {YokeSettings} data */
export function saveSettings(data) {
  const dir = yokeDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify(data, null, 2) + '\n');
}

/**
 * @param {string} name
 * @returns {string}
 */
export function getSetting(name) {
  const data = loadSettings();
  const val = data.settings[name];
  if (val === undefined) throw new ConfigError(`Setting "${name}" is not configured. Run: yoke config ${name}=<value>`);
  return val;
}

/**
 * @param {string} name
 * @param {string} value
 */
export function storeSetting(name, value) {
  const data = loadSettings();
  data.settings[name] = value;
  saveSettings(data);
}

/** @returns {Record<string, string>} */
export function getRepos() {
  return loadSettings().repos;
}

/**
 * @param {string} repoId
 * @param {string} localPath
 */
export function addRepo(repoId, localPath) {
  const data = loadSettings();
  if (data.repos[repoId]) throw new ConfigError(`Repo "${repoId}" already exists. Use 'yoke config repo update' to change it.`);
  data.repos[repoId] = localPath;
  saveSettings(data);
}

/**
 * @param {string} repoId
 * @param {string} localPath
 */
export function updateRepo(repoId, localPath) {
  const data = loadSettings();
  if (!data.repos[repoId]) throw new ConfigError(`Repo "${repoId}" not found. Use 'yoke config repo add' first.`);
  data.repos[repoId] = localPath;
  saveSettings(data);
}

/** @param {string} repoId */
export function removeRepo(repoId) {
  const data = loadSettings();
  if (!data.repos[repoId]) throw new ConfigError(`Repo "${repoId}" not found.`);
  delete data.repos[repoId];
  saveSettings(data);
}

export function clearSettings() {
  const p = settingsPath();
  if (fs.existsSync(p)) {
    fs.unlinkSync(p);
  }
}

/**
 * Resolves a repoId case-insensitively against registered repos.
 * Returns the canonical repoId as stored, or throws.
 * @param {string} input
 * @returns {{ repoId: string, localPath: string }}
 */
export function resolveRepo(input) {
  const data = loadSettings();
  // Exact match first
  if (data.repos[input]) return { repoId: input, localPath: data.repos[input] };
  // Case-insensitive fallback
  const lower = input.toLowerCase();
  const match = Object.entries(data.repos).find(([k]) => k.toLowerCase() === lower);
  if (!match) throw new ConfigError(`Repo "${input}" not found. Run: yoke config repo add <path>`);
  return { repoId: match[0], localPath: match[1] };
}

/** @returns {string} */
export function getSettingsPath() {
  return settingsPath();
}
