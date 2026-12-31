import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../_lib/supabase.js';
import { verifyAuth, assertMethod } from '../_lib/auth.js';
import { checkRateLimit } from '../_lib/rateLimit.js';
import { captureError } from '../_lib/sentry.js';
import {
  MEMBER_EXPORT_SOURCES,
  buildMemberExport,
  exportUserId,
} from '../_lib/exportMemberData.js';

async function loadOwnRows(
  table: string,
  columns: readonly string[],
  userId: string,
): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  const seen = new Set<string>();

  for (const column of columns) {
    const { data, error } = await supabase.from(table).select('*').eq(column, userId);
    if (error) throw error;
    for (const row of data || []) {
      const id = typeof row.id === 'string' ? row.id : JSON.stringify(row);
      if (seen.has(id)) continue;
      seen.add(id);
      rows.push(row as Record<string, unknown>);
    }
  }

  return rows;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'GET')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (!(await checkRateLimit(`export-data:${user.id}`, 10, 3600))) {
      return res.status(429).json({ error: 'Too many downloads. Please wait and try again.' });
    }

    const userId = exportUserId(user.id, req.query?.userId ?? req.body?.userId);
    const tables: Record<string, Record<string, unknown>[]> = {};

    for (const source of MEMBER_EXPORT_SOURCES) {
      tables[source.key] = await loadOwnRows(source.table, source.columns, userId);
    }

    const payload = buildMemberExport({
      userId,
      email: user.email ?? null,
      tables,
    });

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="my-data.json"');
    return res.status(200).json(payload);
  } catch (error) {
    captureError(error, { handler: 'export-data' });
    return res.status(500).json({ error: 'Failed to download your data' });
  }
}
