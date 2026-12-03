# YouTube Wrapped: setting up full details (option B)

The site works on its own as the Lite version. These steps add a small lookup server that holds **your** YouTube API key, so visitors get hours, genres, languages, upload dates and channel pictures without a key of their own. It takes about 15 minutes and costs nothing on the free plans.

You'll need three files:
- `index.html` (the site)
- `worker.js` (the lookup server)
- `wrangler.toml` (optional; only for the command-line route)

## 1. Make a key just for the server

1. Go to https://console.cloud.google.com/apis/credentials, in the same project as your current key.
2. Click **Create credentials → API key**.
3. Open the new key and set **API restrictions** to **Restrict key → YouTube Data API v3**. Leave **Application restrictions** at **None**, since the server has no fixed address.
4. Save, then copy the key.

Using a separate key means you can turn it off without breaking your own scripts.

## 2. Create the lookup server on Cloudflare

1. Sign up at https://dash.cloudflare.com (the free plan is fine).
2. Go to **Workers & Pages → Create → Create Worker**. Name it `youtube-wrapped-lookup` and click **Deploy**.
3. Click **Edit code**, delete everything there, paste in all of `worker.js`, and click **Deploy**.
4. Go to the Worker's **Settings → Variables and Secrets** and add two entries:
   - Type **Secret**, name `YT_KEY`, value: the key from step 1.
   - Type **Text**, name `ALLOWED_ORIGINS`, value: your site's address with no path, such as `https://yourname.github.io`. While testing you can use `*`, but change it afterwards.
5. Click **Deploy**.
6. Open the Worker's address, for example `https://youtube-wrapped-lookup.yourname.workers.dev`. You should see `{"ok":true,"service":"youtube-wrapped-lookup"}`.

## 3. Point the site at it

Open `index.html` in a text editor and find this line near the bottom:

```js
window.WRAPPED_API = window.WRAPPED_API || '';
```

Put your Worker's address between the quotes:

```js
window.WRAPPED_API = window.WRAPPED_API || 'https://youtube-wrapped-lookup.yourname.workers.dev';
```

## 4. Put the site online (GitHub Pages)

1. On GitHub, create a new **public** repository, for example `youtube-wrapped`.
2. Click **Add file → Upload files** and upload `index.html`.
3. Go to **Settings → Pages**. Under **Source**, choose **Deploy from a branch**, pick **main** and **/ (root)**, and click **Save**.
4. After a minute the site is live at `https://yourname.github.io/youtube-wrapped/`.

Make sure `ALLOWED_ORIGINS` in step 2 is `https://yourname.github.io`, without the `/youtube-wrapped/` part.

## What visitors see

After they drop in their Takeout, the page shows an **Add details** button. It sends only video IDs and channel IDs to your server: no dates, searches or titles. While it runs, a progress bar shows. Then these appear:

- hours watched, and ranking channels by hours
- topics and music genres
- length taste
- day-one viewer
- language mix
- channel pictures, in the grid and on the shareable images
- a Plays / Hours switch on the top-10 shareables

## Limits to know

- **Daily quota:** 10,000 units a day. One unit looks up 50 videos, so someone with a history as big as yours (about 33,000 videos) uses about 700 units. That's roughly 14 heavy users a day, or many more light ones. Nothing is cached between visitors, so every visitor's lookup counts against the quota.
- **Cloudflare's free plan:** each visitor's lookup is split into small requests (50 videos, or 25 channel pictures, per request), so it stays inside the free plan's per-request limits. A big history makes about 700 requests, against a free allowance of 100,000 a day.
- **When the quota runs out:** the page tells the visitor, keeps whatever details it already got, and offers **Try again**. Everything else keeps working in Lite mode. The quota resets at midnight Pacific time.
- **More quota:** if the site takes off, you can request a quota increase from Google for free. Google reviews how the site uses the API.
- **Abuse:** anyone who finds the Worker's address could call it outside a browser and use up your quota. To limit that, go to Cloudflare **Security → WAF → Rate limiting rules** and add a rule such as 60 requests per minute per IP for your Worker.
- **YouTube's rules:** the page already credits YouTube API Services and links to the YouTube Terms of Service and the Google Privacy Policy. If you promote the site widely, also add a short privacy page saying that video IDs are sent to look up public details and nothing is stored about visitors.
