import { NextRequest } from 'next/server';
import { runCrawl } from '@/lib/crawl/crawler';
import type { CrawlEvent } from '@/lib/crawl/types';

/**
 * POST /api/admin/crawl
 *
 * Starts a deep website crawl and streams progress via SSE.
 * Body: { url: string }
 * Response: text/event-stream with JSON-encoded CrawlEvent lines.
 */
export async function POST(request: NextRequest) {
  let url: string;
  try {
    const body = await request.json();
    url = body.url;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!url || typeof url !== 'string') {
    return new Response(JSON.stringify({ error: 'Missing or invalid `url` field.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: CrawlEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          // Stream may be closed if client disconnected
        }
      };

      try {
        await runCrawl(url, send);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Crawl failed';
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'error', message })}\n\n`)
          );
        } catch {
          // Stream closed
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
