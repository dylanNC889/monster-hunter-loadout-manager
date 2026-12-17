// Build detail (Feature 003, US2). A server page only so every build's page can be built in
// advance for GitHub Pages (Feature 005, FR-003); BuildDetail is a client component, which keeps
// the guides bundle in the code-split /guides chunk (FR-017, SC-006). The address uses the build's
// URL slug (lib/site/guide-slug.ts); BuildDetail also accepts the raw id.

import { BuildDetail } from '../../../../components/guides/BuildDetail';
import { guideBuildParams } from '../../../../lib/data/static-params';

export function generateStaticParams() {
  return guideBuildParams();
}

export default async function GuideBuildPage({ params }: { params: Promise<{ buildId: string }> }) {
  const { buildId } = await params;
  return (
    <section>
      <BuildDetail buildId={buildId} />
    </section>
  );
}
