import { NextRequest } from 'next/server';
import { runCrawl } from '@/lib/crawl/crawler';
import type { CrawlEvent } from '@/lib/crawl/types';

export const dynamic = 'force-dynamic';

// In-memory store for crawl events — frontend polls via GET
const globalCrawlEvents = new Map<string, { events: CrawlEvent[]; done: boolean }>();

/**
 * POST /api/admin/crawl
 * Starts a crawl. Returns { crawlId } immediately.
 * Frontend polls GET /api/admin/crawl?id=xxx for events.
 */
export async function POST(request: NextRequest) {
  let url: string;
  try {
    const body = await request.json();
    url = body.url;
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!url || typeof url !== 'string') {
    return Response.json({ error: 'Missing or invalid url' }, { status: 400 });
  }

  const crawlId = `crawl_${Date.now()}`;
  globalCrawlEvents.set(crawlId, { events: [], done: false });

  // Start crawl in background — events accumulate in the store
  (async () => {
    const store = globalCrawlEvents.get(crawlId)!;
    const send = (event: CrawlEvent) => {
      store.events.push(event);
    };

    try {
      await runCrawl(url, send);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Crawl failed';
      store.events.push({ type: 'error', message } as CrawlEvent);
    } finally {
      store.done = true;
      setTimeout(() => globalCrawlEvents.delete(crawlId), 300_000);
    }
  })();

  return Response.json({ crawlId });
}

/**
 * GET /api/admin/crawl?id=xxx&after=0
 * Poll for new events since index `after`.
 * Returns { events: [...], done: boolean, total: number }
 */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id');
  const after = parseInt(request.nextUrl.searchParams.get('after') || '0', 10);

  if (!id) {
    return Response.json({ error: 'Missing id param' }, { status: 400 });
  }

  const store = globalCrawlEvents.get(id);
  if (!store) {
    return Response.json({ error: 'Crawl not found' }, { status: 404 });
  }

  const newEvents = store.events.slice(after);

  return Response.json({
    events: newEvents,
    done: store.done,
    total: store.events.length,
  });
}
