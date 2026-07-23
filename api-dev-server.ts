// Dev API server — runs alongside the Vite dev server.
// Vite proxies /api/* requests here (port 3001).
// In production, serve.ts handles API routes directly.
import { handleApiRequest } from "./src/api/handlers";

const PORT = 3001;
const HOST = "127.0.0.1";

Bun.serve({
  port: PORT,
  hostname: HOST,
  async fetch(req) {
    const response = await handleApiRequest(req);
    if (response) return response;
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  },
});

console.log(`🐾 PetPal API dev server running on http://${HOST}:${String(PORT)}`);
