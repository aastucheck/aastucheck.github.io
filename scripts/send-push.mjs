import webpush from 'web-push';

const {
  FIREBASE_DB_URL,
  VAPID_SUBJECT,
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY
} = process.env;

if (!FIREBASE_DB_URL || !VAPID_SUBJECT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  console.error('Missing required environment variables.');
  process.exit(1);
}

const baseUrl = FIREBASE_DB_URL.replace(/\/+$/, '');
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

async function run() {
  const res = await fetch(`${baseUrl}/pushSubs.json`);
  if (!res.ok) {
    throw new Error(`Failed to fetch pushSubs: HTTP ${res.status}`);
  }
  const subs = await res.json();
  if (!subs || typeof subs !== 'object') {
    console.log('No push subscriptions found.');
    return;
  }

  const entries = Object.entries(subs);
  console.log(`Sending evening check-in to ${entries.length} subscriber(s)...`);

  let sent = 0;
  let removed = 0;

  for (const [key, entry] of entries) {
    if (!entry || !entry.sub) continue;

    const blockId = entry.blockId || '';
    const blockNum = blockId.replace(/^block-/, '');
    const blockLabel = blockNum ? `Block ${blockNum}` : 'your block';

    const payload = JSON.stringify({
      title: 'AASTU Water Check',
      body: `Hi, how was the day? Is there shower water in ${blockLabel} right now?`,
      blockId,
      blockNum,
      actions: [
        { action: 'report_yes', title: 'Yes — water on' },
        { action: 'report_no', title: 'No — dry' }
      ]
    });

    try {
      await webpush.sendNotification(entry.sub, payload);
      sent++;
    } catch (err) {
      const code = err && err.statusCode;
      if (code === 404 || code === 410) {
        await fetch(`${baseUrl}/pushSubs/${encodeURIComponent(key)}.json`, { method: 'DELETE' });
        removed++;
      } else {
        console.error(`Failed for ${key}:`, code || err.message);
      }
    }
  }

  console.log(`Done. Sent: ${sent}, Removed expired: ${removed}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
