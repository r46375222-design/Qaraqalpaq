// Public site configuration (v137).
// The Supabase URL and the PUBLISHABLE key are public by design: the browser needs them,
// and Row Level Security in the database decides what they can do (see supabase/*.sql).
// NEVER put the service_role / secret key here or anywhere in this folder.
window.QQ_CONFIG = {
  supabaseUrl: 'https://pqokqfuufhzerftxgqui.supabase.co',
  supabaseKey: 'sb_publishable_RabFi32o2PnjoB1rQJroDA_dpfgOCmX',
  // anonymous usage stats are sent only from this host (never from localhost or previews)
  statsHost: 'qaraqalpaq.vercel.app',
};
