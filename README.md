# Strata anatomy atlas

A 3D atlas of the human body that runs in any modern browser, with an AI tutor that teaches on the model. Plain HTML, CSS and JavaScript modules with Three.js, no build step, and one small server function for the tutor.

**Live:** https://strata-anatomy-atlas.vercel.app

![Ask AI playing a lesson inside the heart](docs/lesson.png)

## ForgeHacks December 2026

Strata is entered in the **AI + Education** track. The atlas existed before the event. The AI tutor was built during it.

**Before the event (first commit, 18 Dec 2026):** the 3D atlas. 3,131 structures in 12 systems, layers you peel back, search, living close-ups (beating heart, breathing chest, moving blood), joint movements, quizzes, a guided tour, and offline install.

**During the event (from 20 Dec 2026, 12:00 PM ET):** Ask AI, which turns any question into a guided lesson on the 3D body.

| Added during ForgeHacks | Files |
| --- | --- |
| Server function that asks Gemini for a lesson in a strict JSON shape, with a fallback model and time limits | `api/ask.mjs`, `vercel.json` |
| Lesson schema, teaching prompt, and the check that keeps every step on a real structure | `api/_lesson.mjs` |
| List of the 1,626 structure names the AI may use, generated from the model | `api/_catalog.mjs`, `tools/make-catalog.mjs` |
| Ask AI panel: any language, typing or voice, Kids / School / University levels | `index.html`, `style.css`, `app.js` |
| Lessons played by the existing tour engine: layers, camera, highlighted parts, close-ups, read aloud | `app.js` |
| A quiz built from each lesson, follow-up questions, and Share lesson (the whole lesson in one link) | `app.js` |
| Four ready lessons that work offline, one of them in Somali | `lessons.js` |
| Local test server, with a fake AI for testing without a key | `tools/dev.mjs` |

The commit history shows the split: `ca94791` is the atlas, `a1b532b` and later commits are the tutor.

### How a question becomes a lesson

![Architecture](docs/architecture.png)

```mermaid
flowchart LR
  A[Learner asks, any language<br/>typed or spoken, 3 levels] --> B[api/ask.mjs<br/>prompt with the 1,626 names<br/>strict JSON schema]
  B --> C[Gemini 3.8 Flash<br/>fallback 3.5 Flash-Lite]
  C --> D[Server check<br/>every part must exist<br/>in the 3D body]
  D --> E[Tour engine<br/>layer, camera, highlights,<br/>close-up, voice]
  E --> F[Quiz on the body<br/>follow-ups, share link]
```

## Ask AI: the 3D tutor

Press **Ask AI** and ask anything about the body, in any language, by typing or speaking. The tutor answers by teaching on the model itself: it peels the body to the right layer, turns the camera, lights up the exact structures, opens a living close-up (beating heart, breathing chest) when that explains it best, and reads each step aloud. Every lesson ends with a quiz where you find the parts on the body, and follow-up questions to keep going.

- **Three levels:** Kids, School and University change the depth of the explanation.
- **Teachers:** Share lesson copies a link that holds the whole lesson, so a class can open it with no account and no server.
- **Offline:** four ready lessons (heart, knee, breathing, and one in Somali) play with no internet. Lessons you have asked for are kept on the device.
- **Grounded in the model:** the AI may only point at the 1,626 structure names that exist in the 3D body (`api/_catalog.mjs`). The server checks every name before a lesson is sent, so a step never lands on nothing.
- **Safe by design:** it teaches, it does not diagnose. Personal symptoms get general anatomy plus a reminder to see a doctor or nurse, and off-topic questions are turned down kindly.

How it works: `api/ask.mjs` (a Vercel function) sends the question to Google Gemini with a strict JSON schema (`api/_lesson.mjs`). The lesson comes back as steps of layer, region, view, close-up and parts, which the existing guided-tour engine in `app.js` plays.

To switch it on, add `GEMINI_API_KEY` in the Vercel project settings (Settings > Environment Variables). `GEMINI_MODEL` (default gemini-3.8-flash) and `GEMINI_FALLBACK` (default gemini-3.5-flash-lite) are optional. Try it locally with `GEMINI_API_KEY=... node tools/dev.mjs`, or with `FAKE_AI=1 node tools/dev.mjs` to test the interface with no key. After changing data/, run `node tools/make-catalog.mjs`.

## Run it

    npx serve .        (or: python3 -m http.server)

Then open the address it prints. Opening index.html directly from disk does not work, because browsers block module and data loading from file:// addresses.

## Put it online

It is a static site plus one function in api/. With Vercel, either import the folder from GitHub (framework "Other", empty build command) or run `npx vercel --prod` inside this folder. Then add GEMINI_API_KEY as above for the tutor; the atlas works without it.

## Install it as an app

Installing needs the https address you get from the step above.

- Android (Chrome): open the site, then press Install app, or menu > Add to Home screen > Install.
- Windows, Mac, Linux (Chrome or Edge): open the site, then press Install app or the install icon in the address bar.
- iPhone and iPad (Safari): Share > Add to Home Screen.

After the first visit the whole app is stored on the device and opens with no internet. `sw.js` does this. Code files refresh by themselves when the device is online. If you change anything in data/, vendor/ or icons/, also change the DATA name at the top of sw.js, for example to strata-data-3.

## Put it on Google Play (optional)

Once the site is online, https://www.pwabuilder.com can package its address as an Android app file. Publishing on Google Play also needs a Google Play developer account, which has a one-time fee.

## Links

Every structure, close-up and the quiz has its own link: `#left-femur`, `#beating-heart`, `#quiz`. Use Copy link in the details panel.

## Where things are

| File | What it holds |
| --- | --- |
| lessons.js | Ready-made lessons that play offline |
| api/ | The AI tutor: endpoint, lesson schema and the list of structure names |
| content.js | All teaching text: descriptions, everyday search words, close-ups, tour and quiz. Edit or translate this first. |
| app.js | The interface |
| viewer.js | 3D drawing, shaders and picking |
| style.css | Colours, type and layout. The look is dark by default; the colours sit in one line at the top, as light-dark(light, dark). |
| sw.js, manifest.webmanifest, icons/ | Installing and working offline |
| data/ | atlas.json (names and positions) and one compressed file per body system |
| vendor/ | Three.js, the mesh decoder and the font, each with its licence |

## Add a close-up

Copy an entry in CLOSEUPS in content.js. `at` is the point to look at and the radius to fit, in metres. `dir` is the side to look from. `show` picks parts by system and name. `labels` needs exact structure names, which you can read in the app's details panel.

## Movements and touching parts

MOVES in content.js holds the joint movements: where each joint is, which way it turns, and which muscles pull or let go. data/near.json lists the parts that touch each part. It was worked out from the 3D models, so it shows what lies close together, not medical attachments.

## Living close-ups

A close-up can have `live: { beat, breath, flow }`, a `cut` (0 to 1) that slices the heart, and `groups` for its show and hide buttons. The movement is in the vertex shader in viewer.js. It is an illustration, not a medical simulation.

## Licences

Read ATTRIBUTION.md before publishing your own version. The credits in the app must stay.
