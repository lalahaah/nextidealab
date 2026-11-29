import { timingSafeEqual } from 'node:crypto';
import { publishApproved } from './_lib/publisher.js';

function isAuthorized(header, secret) {
  if (!secret || typeof header !== 'string') return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createHandler({ env = process.env, getDeps }) {
  return async function handler(req, res) {
    if (!isAuthorized(req.headers?.authorization, env.CRON_SECRET)) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    try {
      const { notion, db, appId } = await getDeps();
      const result = await publishApproved({ notion, db, appId, now: new Date() });
      return res.status(200).json(result);
    } catch (err) {
      console.error('publish-insights failed:', err instanceof Error ? err.message : 'unknown error');
      return res.status(500).json({ error: 'publish failed' });
    }
  };
}

// Real dependencies are created on the first authorized call and reused afterwards
// (module scope), so unauthorized requests never touch Firebase or Notion.
let deps;
async function getRealDeps() {
  if (!deps) {
    const [{ getApps, initializeApp, cert }, { getFirestore }, { createNotionClient }] = await Promise.all([
      import('firebase-admin/app'),
      import('firebase-admin/firestore'),
      import('./_lib/notion.js'),
    ]);
    const app = getApps()[0] ?? initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
    deps = {
      notion: createNotionClient({ token: process.env.NOTION_TOKEN }),
      db: getFirestore(app),
      // Same resolution as the site (see the APP_ID constant in src/)
      appId: process.env.VITE_FIREBASE_PROJECT_ID || process.env.VITE_APP_ID || 'nextidealab-2f319',
    };
  }
  return deps;
}

export default createHandler({ getDeps: getRealDeps });
