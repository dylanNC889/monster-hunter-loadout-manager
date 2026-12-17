// Counter builds by monster (Feature 003, US5). A server page only so every monster's page can be
// built in advance for GitHub Pages (Feature 005, FR-003); the view itself is a client component,
// which keeps the guides bundle in the code-split /guides chunk (FR-017, SC-006).

import { CounterMonsterView } from '../../../../components/guides/CounterMonsterView';
import { counterMonsterParams } from '../../../../lib/data/static-params';

export function generateStaticParams() {
  return counterMonsterParams();
}

export default async function CounterMonsterPage({
  params,
}: {
  params: Promise<{ monster: string }>;
}) {
  const { monster } = await params;
  return <CounterMonsterView monster={monster} />;
}
