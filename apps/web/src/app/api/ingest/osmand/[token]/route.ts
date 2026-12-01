import { GET, POST } from "../route";

// /api/ingest/osmand/<token> — Traccar Client strips the query string from
// its Server URL setting, so the per-device ingest token rides in the path.
// Auth and storage logic live in the parent route unchanged.
export { GET, POST };
