import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { parseBody, CrmLeadMergeSchema } from '@/lib/validate';
import { mergeCrmLeads } from '@/lib/crm';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(CrmLeadMergeSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const merged = await mergeCrmLeads(parsed.data.leadIds);
    return NextResponse.json(merged);
  } catch (error) {
    console.error('[CRM_MERGE_POST]', error);
    const message = error instanceof Error ? error.message : 'Fout bij mergen van leads';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
