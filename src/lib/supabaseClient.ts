import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/public';

// Ensure you have PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY in your .env file
const supabaseUrl = env.PUBLIC_SUPABASE_URL;
const supabaseAnonKey = env.PUBLIC_SUPABASE_PUBLISHABLE_KEY; 

export const supabase = createClient(supabaseUrl, supabaseAnonKey);