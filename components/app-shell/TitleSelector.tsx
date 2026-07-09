'use client';

import { listTitles } from '../../lib/data/registry';
import { useActiveTitle } from '../../lib/data/title-context';

/** Header dropdown that switches the active game title (US5). */
export function TitleSelector() {
  const { titleId, setTitleId } = useActiveTitle();
  const titles = listTitles();

  return (
    <select
      className="title-selector"
      value={titleId}
      onChange={(e) => setTitleId(e.target.value)}
      aria-label="Active game title"
    >
      {titles.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );
}
