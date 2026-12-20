'use client';
import {createClient} from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
type BackupRow = {user_id:string; state:Record<string,unknown>; updated_at:string};
export type AdminTotals = {registered_users:number;learning_backups:number};
type DB = {public:{Tables:{learning_progress:{Row:BackupRow; Insert:BackupRow; Update:Partial<BackupRow>; Relationships:[]}}; Views:Record<string,never>; Functions:{
  monetization_offer:{Args:{p_code?:string|null};Returns:{has_access:boolean;enabled:boolean}};
  systemdesign_is_admin:{Args:Record<string,never>;Returns:boolean};
  systemdesign_admin_overview:{Args:Record<string,never>;Returns:AdminTotals[]};
}}};
let client: ReturnType<typeof createClient<DB>> | undefined;
export function getBrowserDb() {
  if (client) return client;
  if (!url || !key) return undefined;
  try {
    const endpoint = new URL(url);
    if (endpoint.protocol !== 'https:' && !['localhost','127.0.0.1'].includes(endpoint.hostname)) return undefined;
    client = createClient<DB>(url, key);
    return client;
  } catch { return undefined; }
}

