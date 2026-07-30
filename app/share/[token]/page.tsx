import { getServerClient, isSupabaseConfigured } from '../../../lib/db/server';
import { type Selection } from '../../../lib/domain/types';
import { getGameIndex } from '../../../lib/data/registry';
import { computeBuild } from '../../../lib/domain/build';
import { explainSkills } from '../../../lib/domain/explain';
import { SkillsPanel } from '../../../components/build/SkillsPanel';

/** Public, read-only view of a shared build (FR-019). No account needed. */
export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <section className="intro">
        <h1>Shared build</h1>
        <p className="muted">The backend is not configured, so shared links cannot be resolved.</p>
      </section>
    );
  }

  const supabase = await getServerClient();
  const { data } = await supabase.rpc('get_shared_loadout', { share_token: token });
  const row = data?.[0];

  if (!row) {
    return (
      <section className="intro">
        <h1>Build not found</h1>
        <p className="muted">This link is invalid or sharing was revoked.</p>
      </section>
    );
  }

  // Resolve the shared build against ITS OWN title's data, not whatever the
  // default happens to be.
  const idx = getGameIndex(row.title_id);
  if (!idx) {
    return (
      <section className="intro">
        <h1>{row.name}</h1>
        <p className="muted">This build is for an unsupported game title ({row.title_id}).</p>
      </section>
    );
  }

  const selection = row.selection as unknown as Selection;
  const build = computeBuild(selection, idx);
  const sources = explainSkills(selection, idx);

  return (
    <section>
      <h1>{row.name}</h1>
      <p className="muted small">Shared build · read-only · {row.title_id}</p>
      <SkillsPanel build={build} sources={sources} />
    </section>
  );
}
