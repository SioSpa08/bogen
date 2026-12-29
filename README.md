[![Bogen](seite/bilder/banner-en.svg)](https://siospa08.github.io/bogen/en/)

[Deutsch](README.de.md)

**The notebook that quizzes you.** You take notes with the pencil, cover what you want to know by heart, and bring it back from memory. For iPad, Mac and the browser. Free, no account, works offline.

**[Open in browser](https://siospa08.github.io/bogen/app/)** &nbsp;&nbsp; [Download for iPad and Mac](https://github.com/SioSpa08/bogen/releases/latest) &nbsp;&nbsp; [What it looks like](https://siospa08.github.io/bogen/en/)

<table>
<tr>
<td width="50%" valign="top"><img src="seite/bilder/seite-en.webp" alt="Notes on standing waves"><br><b>Write</b><br>Your handwriting, just easier to read. Choose your own colours, widths and paper, or just start typing if you have a keyboard.</td>
<td width="50%" valign="top"><img src="seite/bilder/zettel-en.webp" alt="Study sheet with the answer covered"><br><b>Cover</b><br>One question, one answer, an honest tick. What did not stick comes back over the next few days.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="seite/bilder/versuch-en.webp" alt="Inclined plane with sliders"><br><b>Try</b><br>95 hand-drawn experiments, calculated live. Put one on your page and it stays there.</td>
<td width="50%" valign="top"><img src="seite/bilder/lernecke-en.webp" alt="Chapters in the learning area"><br><b>Learn</b><br>32 chapters of physics and maths, each building on the one before: study sheets, worksheets and exam questions with new numbers every time.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="seite/bilder/graph-en.webp" alt="A handwritten function and its graph"><br><b>Let it calculate</b><br>Tap a function you wrote and its graph appears below. Every number is a slider.</td>
<td width="50%" valign="top"><img src="seite/bilder/aufgabe-en.webp" alt="Exam question with measurements"><br><b>Exam</b><br>Questions with a set of measurements, several parts and points. Afterwards the marking scheme appears next to your work.</td>
</tr>
</table>

## Get Bogen

- **Browser:** [Open](https://siospa08.github.io/bogen/app/) and add it to your Home Screen. After the first load it works offline.
- **iPad:** Sideload [Bogen-iPad.ipa](https://github.com/SioSpa08/bogen/releases/latest/download/Bogen-iPad.ipa) with AltStore, Sideloadly or a similar tool. Needs iPadOS 18.
- **Mac:** Unpack [Bogen-Mac.zip](https://github.com/SioSpa08/bogen/releases/latest/download/Bogen-Mac.zip), move Bogen to Applications and open it. The first time, allow it in System Settings under “Privacy & Security”.
- **Android:** Coming soon for tablets with Android 10 or later. Until then use the browser, or build the `.apk` yourself, see below.

iPad and Mac sync directly on the same Wi-Fi, encrypted and without a server. Pair them once in the settings. This is new and has not been tried between real devices yet.

## Your notes are yours

No account, no ads, no tracking. Everything stays on your device. On iPad every page is a file you can see in the Files app, and one tap saves a backup of everything.

## Coming next

This is version 0.9, a beta. Physics and maths at university level come next, then sync with Android and a version for phones.

## Build it yourself

```bash
npm install
npm run heft
```

That starts the notebook at `localhost:5176`. `npm run ipad` opens the iPad and Mac app in Xcode (needs [XcodeGen](https://github.com/yonaskolb/XcodeGen)), `npm run android` builds the `.apk` with the Android SDK, `npm run seite` the website.

Written in TypeScript without a framework. A small network of our own reads the handwriting on the device, trained on the drawn shapes in `heft/training`. The experiments share their physics with [Physik Lab](https://github.com/SioSpa08/physik-lab).

## Who made it

[SioSpa08](https://github.com/SioSpa08) had the idea, started Bogen in VS Code and JetBrains, and decides what goes in. It was built together with [Claude](https://claude.com/claude-code).

## License

You may read, learn from, change and share the source, as long as nobody makes money with it: [PolyForm Noncommercial 1.0.0](LICENSE.md). Fonts, icons and libraries keep their own licenses, listed in the app under “About Bogen”.
