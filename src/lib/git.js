import { execSync } from 'node:child_process';
import { YokeError } from './errors.js';

/**
 * Derives owner/repo from the git remote origin URL.
 * @param {string} localPath
 * @returns {string} e.g. "Azure/azure-sdk-for-python"
 */
export function deriveRepoId(localPath) {
  /** @type {string} */
  let url;
  try {
    url = execSync('git remote get-url origin', { cwd: localPath, encoding: 'utf-8' }).trim();
  } catch {
    throw new YokeError(`Cannot read git remote origin in "${localPath}". Is it a git repository?`);
  }

  // Handle SSH: git@github.com:owner/repo.git
  const sshMatch = url.match(/[:\/]([^/]+\/[^/]+?)(?:\.git)?$/);
  if (sshMatch) return sshMatch[1];

  // Handle HTTPS: https://github.com/owner/repo.git
  const httpsMatch = url.match(/\/([^/]+\/[^/]+?)(?:\.git)?$/);
  if (httpsMatch) return httpsMatch[1];

  throw new YokeError(`Cannot parse repoId from remote URL: ${url}`);
}

/**
 * Clones a repo locally using hardlinks.
 * @param {string} sourcePath
 * @param {string} targetPath
 */
export function cloneLocal(sourcePath, targetPath) {
  execSync(`git clone --local "${sourcePath}" "${targetPath}"`, { stdio: 'pipe' });
}

/**
 * Checks out main branch in a repo.
 * @param {string} repoPath
 */
export function resetToMain(repoPath) {
  execSync('git checkout main', { cwd: repoPath, stdio: 'pipe' });
}
