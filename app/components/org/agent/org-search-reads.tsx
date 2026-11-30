import type { Agent } from '~/lib/schema';
import { useDossier } from '~/features/orgs';
import { useOrg } from '~/lib/org/org-context';
import { useOrgPath } from '~/lib/org/use-org-path';
import { timeAgo } from '~/lib/utils/format';
import { ReadsCard, type ReadsRow } from './job-search-reads';

const BRIEFS: Partial<
  Record<Agent['goal'], { label: string; tab: string; words: string }>
> = {
  clients: { label: 'What you sell', tab: 'clients', words: 'what you sell' },
  tenders: {
    label: 'Tenders you want',
    tab: 'tenders',
    words: 'the tenders you want',
  },
  grants: {
    label: 'Grant preferences',
    tab: 'preferences',
    words: 'your grant preferences',
  },
};

const host = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '');

/**
 * What an organization's search reads on every run: its company summary (written
 * from the profile, website and documents), the website behind it, the brief of
 * its goal, and the search's own description and instructions.
 */
export function OrgSearchReads({ agent }: Readonly<{ agent: Agent }>) {
  const { view } = useOrg();
  const path = useOrgPath();
  const { data: dossier } = useDossier(view.id);
  const website = dossier?.website ?? null;
  const brief = BRIEFS[agent.goal];
  const offerings = dossier?.content?.offerings ?? [];

  const websiteRow: ReadsRow = !website
    ? {
        label: 'Your website',
        ok: false,
        detail:
          'Not added. Add it to your profile so searches know what you sell.',
        to: path('/settings/general?tab=profile'),
      }
    : website.pages.length === 0
      ? {
          label: 'Your website',
          ok: false,
          detail: website.error || 'Not read yet.',
          to: path('/settings/general?tab=ai'),
        }
      : {
          label: 'Your website',
          ok: true,
          detail: `${website.pages.length} page${website.pages.length === 1 ? '' : 's'} of ${host(website.url)}${website.readAt ? `, read ${timeAgo(website.readAt)}` : ''}`,
          to: path('/settings/general?tab=ai'),
        };

  const rows: ReadsRow[] = [
    {
      label: 'Your company summary',
      ok: !!dossier?.content,
      detail: dossier?.content
        ? offerings.length
          ? `Sells: ${offerings.slice(0, 4).join(', ')}${offerings.length > 4 ? '…' : ''}`
          : dossier.content.summary
        : dossier?.status === 'generating'
          ? 'Being written now.'
          : 'Not written yet. Fill in your profile, website or documents.',
      to: path('/settings/general?tab=ai'),
    },
    websiteRow,
    ...(brief
      ? [
          {
            label: brief.label,
            ok: true,
            detail: 'Read on every run of this search.',
            to: path(`/agents?tab=${brief.tab}`),
          },
        ]
      : []),
    {
      label: "This search's description",
      source: sourceOf(agent, 'description'),
      ok: !!agent.description?.trim(),
      detail: agent.description?.trim() || 'None. Say what this search is for.',
    },
    {
      label: "This search's instructions",
      source: sourceOf(agent, 'instructions'),
      ok: !!agent.instructions?.trim(),
      detail:
        agent.instructions?.trim() ||
        'None. Tell it what to look for, what to offer and what to skip.',
    },
  ];

  return (
    <ReadsCard
      rows={rows}
      description="Leadline plans each run and scores what it finds from all of these. The more it knows, the better the matches."
      footer={
        agent.isDefault &&
        `This is a default search: Leadline wrote it from your profile and ${brief?.words ?? 'preferences'}. Edit anything in Settings. When those change, the parts you haven’t edited are rewritten to match.`
      }
    />
  );
}

/** A default search's field: still as Leadline wrote it, or the person's own. */
function sourceOf(agent: Agent, field: 'description' | 'instructions') {
  if (!agent.isDefault) return '';
  return agent.followsSource?.includes(field)
    ? 'from your profile'
    : 'your words';
}
