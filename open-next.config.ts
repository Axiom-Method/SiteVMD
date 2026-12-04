import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// shortcut: sem cache incremental em R2; se as páginas passarem a usar ISR (revalidate), ligar o
// r2IncrementalCache aqui e o bucket NEXT_INC_CACHE_R2_BUCKET no wrangler.jsonc.
export default defineCloudflareConfig();
