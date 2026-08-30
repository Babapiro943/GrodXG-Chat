const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const fs = require('fs');

async function run() {
  const config = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8'));
  const app = initializeApp({ projectId: config.projectId });
  const db = getFirestore(app, config.firestoreDatabaseId);

  const convs = await db.collection('conversations').limit(5).get();
  console.log("Conversations found:", convs.docs.length);
  convs.forEach(doc => {
    const data = doc.data();
    if (data.isGroup) {
      console.log(`Group ID: ${doc.id}`);
      console.log(`- ownerId: ${data.groupOwnerId}`);
      console.log(`- participants: ${JSON.stringify(data.participants)}`);
    }
  });
}
run().catch(console.error);
