// Odoch AI Music Rankings: backend settings
//
// Leave both values empty to run in DEMO MODE: accounts and uploads are kept
// only in each visitor's own browser (good for trying the site out).
//
// To go live (shared accounts, uploads and charts for everyone), create a free
// Supabase project, run supabase/schema.sql in its SQL editor, then paste the
// Project URL and the public "anon" key below. See README.md for details.
// The anon key is meant to be public; the database rules in schema.sql protect your data.

window.ODOCH_CONFIG = {
  SUPABASE_URL: "",      // e.g. "https://abcdefghijkl.supabase.co"
  SUPABASE_ANON_KEY: "", // e.g. "eyJhbGciOi..."
  MAX_AUDIO_MB: 25,
  CONTACT_EMAIL: ""        // e.g. "hello@odoch.com", shown on the Partners page
};
