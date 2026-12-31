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
  SUPABASE_URL: "https://yhhqbldnekqwaapytbqb.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InloaHFibGRuZWtxd2FhcHl0YnFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0NjE1NTYsImV4cCI6MjExMjAzNzU1Nn0.PGZTIcALfyu57k1VfaaEhpbAr49qDp1uThZ43O7hPXM",
  ALERT_URL: "https://script.google.com/macros/s/AKfycbyx0fviAtWAw1r4sbI-E5hdKXdhS6KE1YFW3xG0pHXuM2eNltzPu6u_o7IwvRtecV6jwg/exec",  // private activity log and owner alerts (tracker/Code.gs); empty = off
  MAX_AUDIO_MB: 25,
  CONTACT_EMAIL: "trampurides@gmail.com",       // shown on the Partners page and in report/deletion links
  // Paste full links once the accounts exist; each one appears in the site footer automatically.
  SOCIAL: { tiktok: "", instagram: "", x: "", whatsapp: "", youtube: "" }
};
