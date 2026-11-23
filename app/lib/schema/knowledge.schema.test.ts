import { describe, expect, it } from 'vitest';
import { documentDtoSchema, dossierDtoSchema } from './index';

const documentDto = {
  id: 'doc-1',
  title: 'Annual report',
  description: '',
  category: 'annual_report',
  original_filename: 'report.pdf',
  content_type: 'application/pdf',
  size: 10,
  processing_status: 'failed',
  processing_error: 'The .pdf file could not be read.',
  processed_at: null,
  uploaded_by: null,
  download_url: '/x',
  created_at: '2026-10-07T08:00:00Z',
};

describe('document processing fields', () => {
  it('maps status, error and time', () => {
    expect(documentDtoSchema.parse(documentDto)).toMatchObject({
      processingStatus: 'failed',
      processingError: 'The .pdf file could not be read.',
      processedAt: null,
    });
  });

  it('reads an unknown status as pending and tolerates older payloads', () => {
    const { processing_error: _e, processed_at: _p, ...older } = documentDto;
    expect(
      documentDtoSchema.parse({ ...older, processing_status: 'ocr_queued' })
    ).toMatchObject({
      processingStatus: 'pending',
      processingError: '',
      processedAt: null,
    });
  });
});

describe('dossier', () => {
  it('maps the backend payload, filling missing lists', () => {
    const parsed = dossierDtoSchema.parse({
      status: 'ready',
      content: { summary: 'A Kenyan NGO.', track_record: ['12,000 patients'] },
      version: 3,
      generated_at: '2026-10-07T08:00:00Z',
      error: '',
      prompt_id: 'dossier/v1',
      model: 'openai/gpt-oss-120b',
    });
    expect(parsed).toMatchObject({
      status: 'ready',
      version: 3,
      generatedAt: '2026-10-07T08:00:00Z',
      promptId: 'dossier/v1',
      content: {
        summary: 'A Kenyan NGO.',
        trackRecord: ['12,000 patients'],
        pastFunders: [],
        gaps: [],
      },
    });
  });

  it('reads what was read from the website, page by page', () => {
    const parsed = dossierDtoSchema.parse({
      status: 'ready',
      content: { summary: 'A software company.' },
      version: 1,
      generated_at: '2026-11-23T08:00:00Z',
      error: '',
      prompt_id: 'dossier/v2',
      model: 'openai/gpt-oss-120b',
      website: {
        url: 'https://digitalappex.co.ke/',
        read_at: '2026-11-23T07:59:00Z',
        pages: [
          {
            url: 'https://digitalappex.co.ke/llms-full.txt',
            title: 'Full site summary',
            kind: 'llms',
            read_by: '',
            chars: 7197,
          },
          {
            url: 'https://digitalappex.co.ke/',
            title: 'Digital Appex',
            kind: 'home',
            read_by: 'Jina Reader',
            chars: 4000,
          },
        ],
        facts: true,
        skipped: 0,
        error: '',
      },
    });
    expect(parsed.website?.pages.map((p) => [p.kind, p.readBy])).toEqual([
      ['llms', ''],
      ['home', 'Jina Reader'],
    ]);
    expect(parsed.website?.readAt).toBe('2026-11-23T07:59:00Z');
  });

  it('has no website read when the backend sends none (older payloads)', () => {
    expect(
      dossierDtoSchema.parse({
        status: 'pending',
        content: null,
        version: 0,
        generated_at: null,
        error: '',
        prompt_id: '',
        model: '',
      }).website
    ).toBeNull();
  });

  it('has no content before the first generation', () => {
    expect(
      dossierDtoSchema.parse({
        status: 'pending',
        content: null,
        version: 0,
        generated_at: null,
        error: '',
        prompt_id: '',
        model: '',
      }).content
    ).toBeNull();
  });
});
