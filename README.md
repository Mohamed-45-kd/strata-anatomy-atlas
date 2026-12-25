# Strata

**Ask anything about the human body, in any language. Strata's AI tutor answers by teaching on a real 3D body.**

It peels the body to the right layer, turns the camera, lights up the exact structures, opens a beating heart or breathing lungs when that explains it best, reads every step aloud, then quizzes you on the body itself. Free, no account, and it runs in any modern browser.

**[Open Strata](https://strata-anatomy-atlas.vercel.app)** · Entered in ForgeHacks December 2026, AI + Education track

![An AI lesson playing inside the heart](docs/heart-lesson.jpg)

## What it does

- **Ask AI, the 3D tutor.** Type or speak a question in any language. In about 30 seconds it becomes a guided lesson of several steps, played on the model, with a quiz and three follow-up questions at the end.
- **It only points at real parts.** The AI may name only the 1,626 structures that exist in the 3D body, and the server checks every name before a lesson is sent. A step never highlights nothing.
- **Kids, School or University.** One switch changes the depth of every explanation.
- **Teaches in Somali, English and more.** A Somali question gets a Somali lesson, taught on the same body.
- **Made for classrooms.** Share lesson puts the whole lesson in one link a teacher can send to a class. No accounts, no server storage.
- **3,131 structures in 14 systems:** skin, fascia, muscles, joints and ligaments, skeleton, arteries, veins, heart, nerves, brain, eyes, organs, reproductive and lymphatic. Press any part to read what it is and what it does.
- **Peel the body back** from skin to skeleton, or combine systems, hide parts, take one out and look at it alone.
- **13 living close-ups:** a beating heart you can slow down or speed up, the heart cut open, a breathing chest, blood moving round the body, the brain, the skull taken apart, the eye, lungs, digestion, kidneys, the hand, the knee and the foot.
- **6 joint movements** that show which muscles pull and which let go: bend the elbow, turn the palm, lift the thigh, bend the knee, move the foot, open the mouth.
- **X-ray lens and split view** to see one system through another, and a Separate slider that pulls parts apart.
- **Quizzes on the body:** bones, muscles and organs, plus a new quiz from every AI lesson. Your best scores are kept.
- **Search in everyday words,** such as "kneecap" or "funny bone", and an 8-stop guided tour of the body.
- **Read aloud** for every part, close-up and lesson step.
- **Installs like an app and works offline,** including four ready lessons, one of them in Somali. Built for slow and costly mobile data.
- **Every part has its own link,** for example [#left-femur](https://strata-anatomy-atlas.vercel.app/#left-femur) or [#beating-heart](https://strata-anatomy-atlas.vercel.app/#beating-heart).
- **Safe by design.** It teaches and never diagnoses. Personal symptoms get general anatomy and a reminder to see a doctor or nurse. Off-topic questions are turned down kindly.

## The AI tutor

| | |
| --- | --- |
| ![Ask AI panel](docs/ask-ai.jpg) Ask in any language, by typing or speaking, at three levels | ![Somali lesson](docs/somali-lesson.jpg) The same tutor in Somali: Afarta qol, the four chambers |
| ![Knee lesson](docs/knee-lesson.jpg) Why footballers hurt their knees: the body peeled to the skeleton, the ACL lit up | ![Lesson finished](docs/lesson-finished.jpg) Every lesson ends with a quiz, follow-up questions and a share link |

## The 3D atlas

| | |
| --- | --- |
| ![X-ray lens](docs/xray-lens.jpg) X-ray lens: the skeleton seen through the muscles | ![Skull taken apart](docs/skull-apart.jpg) The skull's 22 bones pulled apart and labelled |
| ![Bend the knee](docs/bend-the-knee.jpg) Bend the knee: the muscles that pull and the ones that let go | ![Lesson quiz](docs/lesson-quiz.jpg) The quiz built from a lesson: find each part on the body |

## ForgeHacks December 2026

Strata is entered in the **AI + Education** track. The atlas existed before the event. The AI tutor was built during it.

**Before the event (first commit, 18 Dec 2026):** the 3D atlas. 3,131 structures in 14 systems, layers you peel back, search, living close-ups (beating heart, breathing chest, moving blood), joint movements, quizzes, a guided tour, and offline install.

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


## Switch on the AI tutor

`api/ask.mjs` is a Vercel function. It sends the question to Google Gemini with a strict JSON schema (`api/_lesson.mjs`). The lesson comes back as steps of layer, region, view, close-up and parts, which the guided-tour engine in `app.js` plays.

Add `GEMINI_API_KEY` in the Vercel project settings (Settings > Environment Variables). `GEMINI_MODEL` (default gemini-3.8-flash) and `GEMINI_FALLBACK` (default gemini-3.5-flash-lite) are optional. Try it locally with `GEMINI_API_KEY=... node tools/dev.mjs`, or with `FAKE_AI=1 node tools/dev.mjs` to test the interface with no key. After changing data/, run `node tools/make-catalog.mjs`.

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
