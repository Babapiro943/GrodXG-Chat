const { google } = require('googleapis');
const fs = require('fs');

async function run() {
  const auth = new google.auth.GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/cloud-platform', 'https://www.googleapis.com/auth/datastore']
  });
  const client = await auth.getClient();
  
  const projectId = 'ai-studio-applet-webapp-904be';
  const dbId = 'ai-studio-grodchatcore-c1ed28ea-d74c-4606-bed4-83995792d165';
  
  const res = await client.request({
    url: `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}`
  });
  console.log(res.data);
}
run().catch(console.error);
