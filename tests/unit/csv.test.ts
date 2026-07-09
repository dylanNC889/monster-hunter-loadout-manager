import { describe, it, expect } from 'vitest';
import { parseCsv } from '../../scripts/import-data/csv';

describe('parseCsv', () => {
  it('parses a plain table keyed by header', () => {
    expect(parseCsv('a,b\n1,2\n3,4\n')).toEqual([
      { a: '1', b: '2' },
      { a: '3', b: '4' },
    ]);
  });

  it('keeps commas inside quoted fields', () => {
    expect(parseCsv('name,type\n"Sword, Long",blade\n')).toEqual([
      { name: 'Sword, Long', type: 'blade' },
    ]);
  });

  // The real trap: `"Empress Galea ""Blaze"""` appears 638 times upstream.
  it('unescapes doubled quotes', () => {
    expect(parseCsv('name\n"Empress Galea ""Blaze"""\n')).toEqual([
      { name: 'Empress Galea "Blaze"' },
    ]);
  });

  it('keeps newlines inside quoted fields', () => {
    expect(parseCsv('a,b\n"one\ntwo",x\n')).toEqual([{ a: 'one\ntwo', b: 'x' }]);
  });

  it('handles CRLF and a missing trailing newline', () => {
    expect(parseCsv('a,b\r\n1,2')).toEqual([{ a: '1', b: '2' }]);
  });

  it('preserves empty fields', () => {
    expect(parseCsv('a,b,c\n1,,3\n')).toEqual([{ a: '1', b: '', c: '3' }]);
  });

  it('drops blank lines rather than emitting empty rows', () => {
    expect(parseCsv('a\n1\n\n2\n')).toEqual([{ a: '1' }, { a: '2' }]);
  });

  it('throws on a ragged row rather than silently misaligning columns', () => {
    expect(() => parseCsv('a,b\n1,2,3\n', 'armor.csv')).toThrow(
      /armor\.csv: row 2 has 3 fields, expected 2/,
    );
  });

  it('throws on an unterminated quoted field', () => {
    expect(() => parseCsv('a\n"oops\n')).toThrow(/inside a quoted field/);
  });
});
