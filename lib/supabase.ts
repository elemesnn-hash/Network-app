import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * The Supabase client, or null when the app is built without a backend.
 * Without one, the app runs in demo mode with sample data saved on the device.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: Platform.OS === 'web' ? undefined : AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;

export const isLive = supabase !== null;

/** Public address people use to open the app, for invites. */
export function siteUrl(): string {
  if (process.env.EXPO_PUBLIC_SITE_URL) return process.env.EXPO_PUBLIC_SITE_URL;
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin + (process.env.EXPO_BASE_URL ?? '');
  return '';
}
