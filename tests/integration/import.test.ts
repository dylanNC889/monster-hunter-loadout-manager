import { describe, it, expect } from 'vitest';
import { buildBundle, validateBundle } from '../../scripts/import-data/mh-world';

// T012 (write-first) / FR-008 + Principle III: the import pipeline output must be
// schema-valid and must record title, data version, and source/provenance.
describe('MH World import pipeline', () => {
  const bundle = buildBundle('2026-01-01T00:00:00.000Z');

  it('produces schema-valid bundled data', () => {
    const { valid, errors } = validateBundle(bundle);
    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  it('records title, data version, and provenance (FR-008)', () => {
    expect(bundle.title.id).toBe('mh-world');
    expect(bundle.title.dataVersion).toBeTruthy();
    expect(bundle.provenance.source).toBeTruthy();
    expect(bundle.provenance.importedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('rejects data that violates the schema', () => {
    const broken = { ...bundle, skills: [{ id: 'x', name: 'X' }] }; // missing maxLevel
    expect(validateBundle(broken).valid).toBe(false);
  });
});
