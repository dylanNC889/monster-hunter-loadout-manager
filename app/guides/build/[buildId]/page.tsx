// Build detail (Feature 003, US2). Client component so the guides bundle stays in
// the code-split /guides chunk (FR-017, SC-006).
'use client';

import { use } from 'react';
import { BuildDetail } from '../../../../components/guides/BuildDetail';

export default function GuideBuildPage({ params }: { params: Promise<{ buildId: string }> }) {
  const { buildId } = use(params);
  return (
    <section>
      <BuildDetail buildId={buildId} />
    </section>
  );
}
