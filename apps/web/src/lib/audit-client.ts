'use client';

import { createClient } from '@/lib/supabase/client';

export async function recordAuditEvent(params: {
  workspaceId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  payload?: Record<string, unknown>;
}) {
  const supabase = createClient();
  const { error } = await supabase.rpc('record_audit_event', {
    p_workspace_id: params.workspaceId,
    p_action: params.action,
    p_entity_type: params.entityType,
    p_entity_id: params.entityId ?? null,
    p_payload: params.payload ?? {},
  });
  if (error) {
    // Audit failure should not block the user action in phase 0, but we log it.
    console.error('record_audit_event failed', error);
  }
}
