import { AppTab } from '../types';

export const SUPABASE_URL = 'https://ilknoapnsnnqtvchzelb.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_yLoD7euTl1Gowq-CXPNIFw_hYNFr8xG';
export const FAMILY_TOKEN = 'aile26-7492';

const TOKEN_STORAGE_KEY = 'kusadasi_family_token_v1';
const ROLE_STORAGE_KEY = 'kusadasi_family_role_v1';

export type SenderRole = 'anne' | 'baba' | 'mustafa' | 'tonton' | 'kamile' | 'kaya' | 'timucin';
export type FeedbackStatus = 'pending' | 'updating' | 'done' | 'error';

export interface VoiceFeedbackItem {
  id: number;
  sender_role: SenderRole;
  message: string;
  active_tab: AppTab;
  selected_line_id: string | null;
  status: FeedbackStatus;
  agent_reply: string | null;
  created_at: string;
  updated_at: string;
}

export function getAuthorizedFamilyToken(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramToken = params.get('yetki');
    if (paramToken === FAMILY_TOKEN) {
      localStorage.setItem(TOKEN_STORAGE_KEY, FAMILY_TOKEN);
      return FAMILY_TOKEN;
    }
    const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
    return stored === FAMILY_TOKEN ? FAMILY_TOKEN : null;
  } catch {
    return null;
  }
}

export function getSavedRole(): SenderRole {
  try {
    const raw = localStorage.getItem(ROLE_STORAGE_KEY);
    if (
      raw === 'anne' ||
      raw === 'baba' ||
      raw === 'mustafa' ||
      raw === 'tonton' ||
      raw === 'kamile' ||
      raw === 'kaya' ||
      raw === 'timucin'
    ) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'baba';
}

export function saveRole(role: SenderRole): void {
  try {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch {
    // ignore
  }
}

export async function fetchFamilyFeedback(): Promise<VoiceFeedbackItem[]> {
  const url = `${SUPABASE_URL}/rest/v1/kusadasi_voice_feedback?select=id,sender_role,message,active_tab,selected_line_id,status,agent_reply,created_at,updated_at&order=created_at.desc&limit=8`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase fetch failed: ${res.status}`);
  }
  return (await res.json()) as VoiceFeedbackItem[];
}

export async function submitFamilyFeedback(payload: {
  senderRole: SenderRole;
  message: string;
  activeTab: AppTab;
  selectedLineId: string | null;
}): Promise<VoiceFeedbackItem> {
  const url = `${SUPABASE_URL}/rest/v1/kusadasi_voice_feedback`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      family_token: FAMILY_TOKEN,
      sender_role: payload.senderRole,
      message: payload.message.trim(),
      active_tab: payload.activeTab,
      selected_line_id: payload.selectedLineId,
      status: 'pending',
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase submit failed: ${res.status} ${errText}`);
  }
  const rows = (await res.json()) as VoiceFeedbackItem[];
  return rows[0];
}
