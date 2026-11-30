import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { http, HttpResponse } from 'msw';
import { server } from '~/test/msw';
import agents from '~/lib/schema/__fixtures__/backend/agents.json';
import { agentDtoSchema } from '~/lib/schema';
import { OrgSearchReads } from './org-search-reads';

const ORG = 'Kq7vB2mXp9Lt';
vi.mock('~/lib/org/org-context', () => ({
  useOrg: () => ({
    org: { id: 'Kq7vB2mXp9Lt', slug: 'digital-appex' },
    view: {
      id: 'Kq7vB2mXp9Lt',
      slug: 'digital-appex',
      isCandidate: false,
      profile: { goals: ['clients', 'tenders'] },
    },
  }),
}));

const search = {
  ...agentDtoSchema.parse(agents[0]),
  orgId: ORG,
  goal: 'clients' as const,
  description: 'Schools in Nairobi without a portal',
  instructions: '',
};

const dossier = (website: object | null) => ({
  status: 'ready',
  content: {
    summary: 'Digital Appex builds software.',
    offerings: ['AI chatbots', 'School systems', 'POS', 'Mobile apps', 'SaaS'],
  },
  version: 2,
  generated_at: '2026-11-23T08:00:00Z',
  error: '',
  prompt_id: 'dossier/v2',
  model: 'm',
  website,
});

function renderReads(website: object | null, agent = search) {
  server.use(
    http.get(`*/api/organizations/${ORG}/dossier`, () =>
      HttpResponse.json(dossier(website))
    )
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <OrgSearchReads agent={agent} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('OrgSearchReads', () => {
  it('shows the summary, the website behind it, the brief and the search', async () => {
    renderReads({
      url: 'https://digitalappex.co.ke/',
      read_at: new Date().toISOString(),
      pages: [
        { url: 'https://digitalappex.co.ke/llms-full.txt', title: '', kind: 'llms', read_by: '', chars: 7000 },
        { url: 'https://digitalappex.co.ke/', title: 'Home', kind: 'home', read_by: 'Jina Reader', chars: 4000 },
      ],
      facts: true,
      skipped: 0,
      error: '',
    }); // prettier-ignore
    expect(
      await screen.findByText(
        'Sells: AI chatbots, School systems, POS, Mobile apps…'
      )
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/2 pages of digitalappex\.co\.ke, read/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'What you sell' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Schools in Nairobi without a portal')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/None\. Tell it what to look for/)
    ).toBeInTheDocument();
  });

  it('asks for the website when there is none', async () => {
    renderReads(null);
    expect(
      await screen.findByText(/Not added\. Add it to your profile/)
    ).toBeInTheDocument();
  });

  it('says why the website could not be read', async () => {
    renderReads({
      url: 'https://down.example/',
      read_at: null,
      pages: [],
      facts: false,
      skipped: 0,
      error: "The website's robots.txt doesn't allow automated reading.",
    });
    expect(
      await screen.findByText(/robots\.txt doesn't allow automated reading/)
    ).toBeInTheDocument();
  });

  it('says which words of a default search are its own', async () => {
    renderReads(null, {
      ...search,
      name: 'Default clients search',
      instructions: 'Find businesses that could buy what Digital Appex sells.',
      isDefault: true,
      followsSource: ['instructions'],
    });
    expect(
      await screen.findByText(/This is a default search: Leadline wrote it/)
    ).toHaveTextContent('from your profile and what you sell');
    expect(screen.getByText(/· your words/)).toBeInTheDocument();
    expect(screen.getByText(/· from your profile/)).toBeInTheDocument();
  });
});
