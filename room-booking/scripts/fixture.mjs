// Keiko's stock fixture serves static files. This suite uses a live Shiki app.
export async function serve() {
  return { origin: "http://localhost:4173", close: async () => {} };
}
