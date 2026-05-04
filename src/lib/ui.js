const green = (s) => `\x1b[32m${s}\x1b[0m`;
const dim = (s) => `\x1b[2m${s}\x1b[0m`;
const bold = (s) => `\x1b[1m${s}\x1b[0m`;
const cyan = (s) => `\x1b[36m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`;

/** Print a status line to stderr (won't interfere with stdout cd). */
export const info = (msg) => process.stderr.write(`${dim(msg)}\n`);

/** Print a progress step with trailing "...". Call the returned fn to append "done." */
export function step(msg) {
  process.stderr.write(`${dim(msg)}...`);
  return () => process.stderr.write(`${green('done.')}\n`);
}

/**
 * Strips ANSI escape codes for measuring visible width.
 * @param {string} s
 * @returns {number}
 */
function visibleLen(s) {
  return s.replace(/\x1b\[[0-9;]*m/g, '').length;
}

/**
 * Formats a list of repo names into a padded 3-column grid.
 * @param {string[]} repos
 * @param {string} indent
 * @returns {string}
 */
export function formatRepoGrid(repos, indent = '  ') {
  const cols = 3;
  const maxLen = repos.reduce((m, r) => Math.max(m, r.length), 0);
  const lines = [];
  for (let i = 0; i < repos.length; i += cols) {
    const row = repos.slice(i, i + cols);
    lines.push(indent + row.map(r => r.padEnd(maxLen + 2)).join('').trimEnd());
  }
  return lines.join('\n');
}

/**
 * Wraps content lines in an ASCII box.
 * @param {string[]} lines - pre-formatted lines (may contain ANSI)
 * @returns {string}
 */
function box(lines) {
  const maxVisible = lines.reduce((m, l) => Math.max(m, visibleLen(l)), 0);
  const w = maxVisible + 2; // 1 space padding each side
  const top = `┌${'─'.repeat(w)}┐`;
  const bot = `└${'─'.repeat(w)}┘`;
  const body = lines.map(l => {
    const pad = w - visibleLen(l) - 2;
    return `│ ${l}${' '.repeat(Math.max(0, pad))} │`;
  });
  return [top, ...body, bot].join('\n');
}

/**
 * Formats a workspace block for display (compact column layout in a box).
 * @param {string} name
 * @param {{ location: string, created: string, repos: string[] }} ws
 * @param {{ last?: boolean }} [opts]
 * @returns {string}
 */
export function formatWorkspaceBlock(name, ws, opts = {}) {
  const date = new Date(ws.created);
  const fmt = date.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
  const count = `(${ws.repos.length} repo${ws.repos.length === 1 ? '' : 's'})`;
  const marker = opts.last ? `  ${green('(last)')}` : '';
  const header = `${dim(name)}  ${fmt}  ${count}${marker}`;
  const grid = formatRepoGrid(ws.repos.map(r => cyan(r)));
  return box([header, ...grid.split('\n')]);
}

export { green, dim, bold, cyan, yellow };
