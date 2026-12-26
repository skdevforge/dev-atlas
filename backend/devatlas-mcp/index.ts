import { createHandler } from './server.mjs'

// Public, stateless MCP preview. Does not use Supabase keys, database or auth.
Deno.serve(createHandler())
