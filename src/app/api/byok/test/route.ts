import { NextResponse } from 'next/server';
import { z } from 'zod';
import { invokeByokModel, sanitizeErrorMessage } from '@/lib/byok/adapter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ModelConfigSchema = z.object({
  provider: z.enum(['anthropic', 'openai', 'openai-compatible']),
  apiKey: z.string().max(400).default(''),
  model: z.string().min(1).max(200),
  baseUrl: z.string().max(500).optional(),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = ModelConfigSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Invalid model configuration payload.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const started = Date.now();
    const result = await invokeByokModel(
      { ...parsed.data, maxTokens: 32 },
      {
        who: 'client',
        system: 'Reply with the single word OK.',
        messages: [{ role: 'user', content: 'Connection check.' }],
      },
      request.signal,
    );

    return NextResponse.json(
      {
        ok: true,
        model: parsed.data.model,
        latencyMs: Date.now() - started,
        reply: result.text.slice(0, 80) || 'OK',
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    const message = err instanceof Error ? sanitizeErrorMessage(err.message) : 'Connection test failed.';
    return NextResponse.json(
      { ok: false, error: message },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
