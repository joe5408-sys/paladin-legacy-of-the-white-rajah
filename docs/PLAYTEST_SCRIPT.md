# Play-test script (Phase 10.2)

One page for the owner and each tester. The goal is to find where real players get stuck, confused or bored, and how long each chapter really takes.

## For the owner, before each test
1. Send the tester this link (the `?playtest` part turns recording on): **https://legacyofwhiterajah.netlify.app/?playtest**
2. Ask them to use **their own device**, so their results don't mix with anyone else's. If a device has to be shared, each tester opens the link in a new private (incognito) window.
3. Don't explain the controls or the story beforehand. The game's own tips are what we are testing.
4. If you can watch (in person or by video call), **say as little as possible** and note where they hesitate. Help only if they've been stuck for 3 minutes or more, and write down where.

## For the tester
Thank you for trying *Paladin*. You are testing the game, not your skill: if something is confusing, that is the game's fault and exactly what we need to know.

1. Open the link. The title screen should say **"Play-test mode"**. If it doesn't, check that the link ends in `?playtest`.
2. Choose **New Game** and play as you normally would. Play as many chapters as you like (each is meant to take about 15–20 minutes).
3. Stop whenever you want. To stop, or when you reach a chapter's closing card, choose **Copy play-test summary** (it is in the pause menu, opened with Esc or the pause button, and on each chapter's closing card).
4. Paste the summary into a message to the developer. If copying doesn't work, the text appears in a box below the button: select it and copy it by hand.
5. Add short answers to these questions:
   - What device did you play on (for example "iPhone 13" or "Windows laptop")?
   - Roughly how often do you play video games (never / a few times a year / monthly / weekly or more)?
   - Was there a moment you didn't know what to do next? Where?
   - Was any battle too hard or too easy? Which one?
   - Did anything look broken, or feel slow or jerky?
   - Anything else you'd like to say?

**Privacy:** the game records only play times, finished objectives and battle results (win or loss, health left, turns). They stay on your device until you choose to send them. Nothing is sent automatically.

## What the owner records (in `PROGRESS.md`, task 10.3)
- Save each tester's message (summary plus answers) as `playtests/tester-1.txt`, `tester-2.txt`, and so on. Use numbers, not names. The folder is kept off GitHub because the repository is public. Then run `npm run playtest:report` and paste its tables into `PROGRESS.md`.
- For each tester: device, how often they play games, and chapters finished.
- Each chapter's time per tester. Report the **range and median**, not an average: five testers can't give a reliable mean.
- Each battle: tries needed and health left on the win.
- Every place a tester got stuck. Fix a problem when **two or more** testers hit it, or write down why it stays.

Note: the times are the game's play clock, which keeps running while the game is paused. A long pause makes a chapter look slower than it played, so ask the tester if a time looks odd.

## Measuring a phone or weak device (Phase 10.4, owner)
Play-test mode also records the **average frame rate in each place and battle, for each Graphics setting**. Every tester's summary therefore includes frame rates too ("Frame rate: … fps"). To measure a device yourself:
1. On the phone, open the play-test link in a **private window** (so earlier runs don't mix in). Hold the phone sideways.
2. Choose **New Game**. Phones start in **Graphics: Light**. Walk around the village for about a minute.
3. Open the menu, then **Settings → Graphics: Full**. Walk for another minute. (Each setting is recorded separately; a visit needs at least 3 seconds to count.)
4. Play on to the Guardian battle and fight it. Then try **Light** in the chamber too, if you like.
5. Open the menu and choose **Copy play-test summary**. Paste it into `playtests/device-android.txt` (or `device-iphone.txt`) and run `npm run playtest:report`: the **Frame rate** table shows each place and setting.
6. Note anything awkward with touch: buttons hard to hit, text too small, the joystick drifting.

The night boat is in Chapter 3, so it is measured when a tester (or your own playthrough on that phone) gets that far. Proposed pass mark (a common rule of thumb for this kind of game, not a standard): **30 fps or more in Light** on a mid-range phone. Full is optional on phones.
