import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://qnxgjkuboligfagnpljs.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFueGdqa3Vib2xpZ2ZhZ25wbGpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyNjMzODMsImV4cCI6MjEwODgzOTM4M30.TaogHu3tM88uuXhMwa8l7BIBCjU0BOR2eatcVLzdNFo';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);