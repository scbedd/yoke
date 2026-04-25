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

export { green, dim, bold, cyan, yellow };
