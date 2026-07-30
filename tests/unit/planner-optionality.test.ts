import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// T042 / FR-016, SC-007: the loadout manager must not import the planner reference
// bundle, so it stays code-split into the /plan route and the manager's payload is
// unaffected. This guards against a component accidentally pulling the planner data
// loader (lib/data/planner) or the bundle pointer (planner-current) into a shared
// chunk. (Importing planner *types* is fine — types carry no data.)

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) return walk(p);
    return p.endsWith('.ts') || p.endsWith('.tsx') ? [p] : [];
  });
}

const FORBIDDEN = /['"][^'"]*(?:lib\/data\/planner|planner-current)['"]|planner\.json/;

describe('planner is code-split from the loadout manager (FR-016, SC-007)', () => {
  const files = [...walk('app'), ...walk('components')].filter(
    // The planner's own routes/components legitimately load the bundle.
    (f) => !f.includes(`app/plan`) && !f.includes(`components/planner`),
  );

  it('scans the manager source (sanity: found files)', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  for (const f of files) {
    it(`${f} does not import the planner bundle`, () => {
      expect(FORBIDDEN.test(readFileSync(f, 'utf8'))).toBe(false);
    });
  }
});
