# Strata anatomy atlas

A 3D atlas of the human body that runs in any modern browser. Plain HTML, CSS and JavaScript modules with Three.js. There is no build step and no server code.

## Run it

    npx serve .        (or: python3 -m http.server)

Then open the address it prints. Opening index.html directly from disk does not work, because browsers block module and data loading from file:// addresses.

## Put it online

It is a static site. With Vercel, either import the folder from GitHub (framework "Other", empty build command) or run `npx vercel --prod` inside this folder.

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
