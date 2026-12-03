# YouTube Wrapped

A more detailed YouTube Wrapped, built from your own Google Takeout history. You can see more than five top channels, plus your search eras, monthly eras, binge sessions, the videos you kept rewatching, and shareable images for every year in your history.

**Try it:** https://cmiciano.github.io/youtube-wrapped/

Your history never leaves your device. The page reads your Takeout file in your browser, and nothing is uploaded or stored.

## What you get

For every year in your history:

- **Your year:** plays, channels, how much of it was music, a picture grid of your top channels, top interests, and your most-rewatched videos (songs left out).
- **Discovery:** channels that were new to you versus long-time favorites, the ones you watched every month, and your biggest risers and drops from the year before.
- **Searches:** what you searched most, whether those searches led to a video, and your top searches each month.
- **Timelines:** what each month was about, and the days you kept going back to your favorite videos.
- **Habits:** a weekday-by-hour heatmap, a calendar of every day, your longest streak, late-night share and longest binge sessions.
- **Shareables:** four images ready to post (top 10 channels, top 10 artists, search eras and monthly eras), saved as PNGs.
- **Compare years:** your years side by side.

### Full details (optional)

After your Wrapped loads, you can click **Add details** to add:

- hours watched
- channels ranked by hours
- YouTube's topics and music genres
- how long the videos you watch are
- how soon after upload you watch
- the languages you watch in
- channel profile pictures, including on the shareables

This sends only the **IDs** of the videos and channels you watched to a small lookup server, which asks YouTube for their public details. Your dates, searches and the rest of your file stay in your browser. The server has a daily limit; if it runs out, everything else still works.

## How to use it

1. Go to [takeout.google.com](https://takeout.google.com) and sign in with the account you watch YouTube on.
2. Click **Deselect all**, then tick **YouTube and YouTube Music**.
3. Click **All YouTube data included**, choose **Deselect all**, tick only **history**, and click **OK**.
4. *Recommended:* click **Multiple formats** and set **History** to **JSON**. HTML works too, but only if your Google account is in English.
5. Click **Next step**, then **Create export**.
6. When Google emails you (usually within minutes, sometimes hours), download the zip and drop it onto the site. You don't need to unzip it.

You can also drop in `watch-history` and `search-history` on their own, as `.json` or `.html`.

## Good to know

- Google only records history while **YouTube History** is turned on, so years before that won't show up.
- Hours are an estimate. Takeout records that you started a video, not how much of it you watched, so each play counts until your next one starts, up to the video's length.
- Without full details, interests are a best guess from titles and channel names. Shorts can't be identified, so videos under a minute stand in for them.
- Times are shown in your computer's time zone.
- Years with very few plays (stray history from before it was really on) are hidden.

## Running your own copy

The whole site is one file, `index.html`, with no build step and no libraries. Host it anywhere static, such as GitHub Pages or Netlify, and it works as the Lite version straight away.

To turn on **Add details**, deploy `worker.js` as a free Cloudflare Worker with your own YouTube Data API key, then put the Worker's address on the `window.WRAPPED_API` line near the bottom of `index.html`. [SETUP.md](SETUP.md) has the step-by-step guide.

| File | What it is |
|---|---|
| `index.html` | The site: upload screen, the Wrapped, shareables. Everything runs in the browser. |
| `worker.js` | The lookup server for full details (Cloudflare Worker). Holds the API key. |
| `wrangler.toml` | Optional config for deploying the Worker from the command line. |
| `SETUP.md` | How to set up the API key, the Worker and GitHub Pages. |

## Privacy

- Your Takeout file is read in your browser and never uploaded.
- **Add details** is opt-in. It sends video IDs and channel IDs only, with no timestamps, searches or titles. The lookup server doesn't log or store them.
- Closing the tab forgets everything.

## Credits

Full details use YouTube API Services; see the [YouTube Terms of Service](https://www.youtube.com/t/terms) and the [Google Privacy Policy](https://policies.google.com/privacy).

This is a personal project. It isn't affiliated with or endorsed by YouTube or Google.
