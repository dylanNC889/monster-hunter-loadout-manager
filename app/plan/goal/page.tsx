// Planner goal detail (Feature 002, US2). The goal id is in the query string (/plan/goal/?id=…)
// rather than the path, because a static site (GitHub Pages, Feature 005 FR-004) can't have a
// page for every goal someone might create in their browser.
'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { GoalDetail } from '../../../components/planner/GoalDetail';

function GoalFromQuery() {
  const id = useSearchParams().get('id') ?? '';
  return <GoalDetail goalId={id} />;
}

export default function GoalPage() {
  return (
    <Suspense fallback={<p className="muted">Loading goal…</p>}>
      <GoalFromQuery />
    </Suspense>
  );
}
