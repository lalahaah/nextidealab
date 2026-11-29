import { toInsight, insightDocId } from './toInsight.js';

const errorMessage = (err) => (err instanceof Error ? err.message : String(err));

// Publishes every approved draft. One draft failing never stops the others.
// Documents use a deterministic id and set(), so re-running after a partial
// failure (e.g. the Notion update failing after the write) overwrites, never duplicates.
export async function publishApproved({ notion, db, appId, now }) {
  const published = [];
  const failed = [];
  const collection = db.collection(`artifacts/${appId}/public/data/insights`);

  for (const draft of await notion.listApproved()) {
    try {
      if (draft.loadError) throw new Error(draft.loadError);
      const docId = insightDocId(draft.pageId);
      await collection.doc(docId).set(toInsight(draft, now));
      await notion.markPublished(draft.pageId, docId, now);
      published.push(docId);
    } catch (err) {
      const message = errorMessage(err);
      failed.push({ pageId: draft.pageId, error: message });
      try {
        await notion.markFailed(draft.pageId, message);
      } catch {
        // The failure is already in the result; a second Notion error must not abort the run.
      }
    }
  }

  return { published, failed };
}
