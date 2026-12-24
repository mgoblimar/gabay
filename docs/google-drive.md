# Setting up "Pick from Google Drive"

The button stays hidden until these three values exist. All of them are public by
design and end up in the page, so step 4 limits them to Gabay's own address.

1. Open https://console.cloud.google.com and make a project named `gabay`.
   Its **project number** is on the project's welcome page.
2. In **APIs & Services > Library**, enable **Google Picker API** and **Google Drive API**.
3. In **Google Auth Platform**, set up the app: name `Gabay`, audience **External**.
   Under **Data access**, add only the scope `.../auth/drive.file`.
   Then, under **Audience**, choose **Publish app**. Otherwise only test users can sign in.
4. In **APIs & Services > Credentials**, create:
   - An **API key**. Website restrictions: `https://gabay-theta.vercel.app/*` and
     `https://docs.google.com/*` (Google's file window runs there). API restrictions:
     Google Picker API and Google Drive API.
   - An **OAuth client ID** of type **Web application**. Authorized JavaScript origins:
     `https://gabay-theta.vercel.app` and `http://localhost:5173`. No secret is needed.
5. In Vercel, under **Settings > Environment Variables**, add these for Production, then redeploy:
   - `VITE_GOOGLE_CLIENT_ID`: the client ID
   - `VITE_GOOGLE_API_KEY`: the API key
   - `VITE_GOOGLE_PROJECT_NUMBER`: the project number

To try it on your own computer, put the same three in `.env`, and add
`http://localhost:5173/*` to the API key's websites.

**Check:** on the live site, open Add notes, choose Pick from Google Drive, and pick a
PDF and a Google Slides file. Both should appear in the list with their links filled in.
