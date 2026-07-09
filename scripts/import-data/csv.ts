/**
 * Minimal RFC 4180 CSV parser.
 *
 * Upstream rows contain quoted fields with embedded commas and doubled quotes --
 * e.g. `"Empress Galea ""Blaze"""` -- so a `split(',')` would silently corrupt
 * hundreds of weapon names. Parsing is strict: a row whose column count does not
 * match the header is an error, not something to skip.
 */

export type CsvRow = Record<string, string>;

/** Split raw CSV text into rows of fields. Blank lines are dropped. */
function tokenize(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    if (!(row.length === 1 && row[0] === '')) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      endField();
    } else if (ch === '\n') {
      endRow();
    } else if (ch !== '\r') {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) endRow();

  if (inQuotes) throw new Error('CSV ended inside a quoted field');
  return rows;
}

/** Parse CSV text into objects keyed by the header row. */
export function parseCsv(text: string, label = 'csv'): CsvRow[] {
  const [header, ...rows] = tokenize(text);
  if (!header) throw new Error(`${label}: empty file`);

  return rows.map((row, i) => {
    if (row.length !== header.length) {
      throw new Error(
        `${label}: row ${i + 2} has ${row.length} fields, expected ${header.length}`,
      );
    }
    const out: CsvRow = {};
    header.forEach((key, j) => {
      out[key] = row[j] ?? '';
    });
    return out;
  });
}
