import { describe, it, expect } from 'vitest';
import { formatRepoGrid, formatWorkspaceBlock } from '../src/lib/ui.js';

// Strip ANSI codes for assertion clarity
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

describe('formatRepoGrid', () => {
  it('formats repos in 3-column grid', () => {
    const repos = ['Azure/azure-sdk-for-python', 'Azure/azure-sdk-for-js', 'Azure/azure-sdk-for-net', 'Azure/azure-sdk'];
    const result = strip(formatRepoGrid(repos));
    const lines = result.split('\n');
    expect(lines).toHaveLength(2);
    // First line has 3 repos, second has 1
    expect(lines[0]).toContain('Azure/azure-sdk-for-python');
    expect(lines[0]).toContain('Azure/azure-sdk-for-js');
    expect(lines[0]).toContain('Azure/azure-sdk-for-net');
    expect(lines[1]).toContain('Azure/azure-sdk');
  });

  it('pads columns to longest entry', () => {
    const repos = ['short', 'a-much-longer-name', 'mid'];
    const result = strip(formatRepoGrid(repos));
    // All on one line since <= 3 repos
    expect(result.split('\n')).toHaveLength(1);
    // "short" should be padded to match "a-much-longer-name" length + 2
    expect(result).toMatch(/^    short\s+a-much-longer-name\s+mid/);
  });

  it('handles single repo', () => {
    const result = strip(formatRepoGrid(['only/one']));
    expect(result.trim()).toBe('only/one');
  });

  it('handles empty list', () => {
    const result = formatRepoGrid([]);
    expect(result).toBe('');
  });
});

describe('formatWorkspaceBlock', () => {
  const ws = {
    location: '/tmp/workspaces/abc12345-full-guid',
    created: '2026-04-29T21:22:00.000Z',
    repos: ['Azure/azure-sdk-for-python', 'Azure/azure-sdk-for-js', 'Azure/azure-sdk-for-net'],
  };
  const name = 'dopey-hawk';

  it('shows workspace name', () => {
    const result = strip(formatWorkspaceBlock(name, ws));
    expect(result).toContain('dopey-hawk');
  });

  it('shows repo count', () => {
    const result = strip(formatWorkspaceBlock(name, ws));
    expect(result).toContain('(3 repos)');
  });

  it('shows singular "repo" for 1 repo', () => {
    const single = { ...ws, repos: ['only/one'] };
    const result = strip(formatWorkspaceBlock(name, single));
    expect(result).toContain('(1 repo)');
  });

  it('shows (last) marker when opts.last is true', () => {
    const result = strip(formatWorkspaceBlock(name, ws, { last: true }));
    expect(result).toContain('(last)');
  });

  it('does not show (last) by default', () => {
    const result = strip(formatWorkspaceBlock(name, ws));
    expect(result).not.toContain('(last)');
  });

  it('renders repos in grid below header', () => {
    const result = strip(formatWorkspaceBlock(name, ws));
    const lines = result.split('\n');
    // First line is header, remaining are repo grid
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[1]).toContain('Azure/azure-sdk-for-python');
    expect(lines[1]).toContain('Azure/azure-sdk-for-js');
    expect(lines[1]).toContain('Azure/azure-sdk-for-net');
  });

  it('wraps repos to multiple rows for large lists', () => {
    const bigWs = {
      ...ws,
      repos: ['a/1', 'a/2', 'a/3', 'a/4', 'a/5', 'a/6', 'a/7'],
    };
    const result = strip(formatWorkspaceBlock(name, bigWs));
    const lines = result.split('\n');
    // header + ceil(7/3) = 1 + 3 lines
    expect(lines).toHaveLength(4);
  });
});
