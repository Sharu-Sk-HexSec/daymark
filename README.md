# <img src="./docs/favicon.svg" width="34" height="34" alt=""> Daymark

[**Open Daymark →**](https://sharu-sk-hexsec.github.io/daymark/)

Daymark is a personal goal tracker that turns a long-term plan into small steps. Open the dashboard to see what to do next, check off a step when you finish it, and look back at your progress over the week or month.

**Access is personal.** Anyone can visit the sign-in page. The tracker uses Google sign-in and Cloud Firestore rules to restrict access to the owner’s goals.

![The Daymark landscape with a winding trail through lavender hills](./docs/ridge.svg)

## Track your first goal

1. Select **Sign in with Google** and choose the account authorized for this tracker.
2. Select **New goal** or start with a template. Give the goal a name, add at least one step, and choose **Save goal**. A target date and notes are optional.
3. Check off a task under **Next steps**. Wait for **Saved** before switching devices.
4. On your phone or another computer, open the same link and sign in with the same Google account.

### Example · Earn my CCNA

- [x] Review network fundamentals
- [x] Practise subnetting
- [ ] Build a Packet Tracer lab
- [ ] Take a mock exam
- [ ] Pass the CCNA exam

With two of five steps complete, this goal is **40% complete**. The dashboard now shows *Build a Packet Tracer lab* as the next step. Overall progress counts completed steps across all unarchived goals.

## Find your way around

| View | What you can do |
| --- | --- |
| **Overview** | Check overall progress, see this week’s activity, and complete the next step for each goal. |
| **My goals** | Search by title, category, or notes. Filter active, completed, and archived goals. |
| **Activity** | Review completed steps by month, browse weeks, and check your current streak. |
| **Account & sync** | Check the signed-in account, download a JSON backup, or sign out. |

To put a goal on hold, open it and select **Archive**. To bring it back, go to **My goals → Archived**, open the goal, and select **Restore**.

## Sync and privacy

Daymark saves each goal in Cloud Firestore. A revision check prevents an older copy on one device from overwriting newer changes on another. If you see a conflict, reopen the latest version before editing again. If you lose your connection, reconnect and retry the save.

Keep downloaded backups private. They contain your goals and notes. Never commit a backup, password, service account file, or private key to the repository.

## Development

Daymark uses React, TypeScript, Vite, Firebase Authentication, and Cloud Firestore. To run your own copy, configure a separate Firebase web app in `lib/connection.ts`, enable Google sign-in, authorize your host, and configure owner-only Firestore rules. The rules under `tests/` are for the local emulator only.

Use Node.js 24 and run the following commands from the project root.

```sh
npm ci
npm run dev
```

Build the static site and check its links and Firebase configuration.

```sh
npm run build
npm test
```

To test cross-device updates, access controls, and stale edits, run the Firestore emulator with Java 21 after `npm test`.

```sh
npx --yes firebase-tools@14.25.1 emulators:exec --config tests/firebase.json --project demo-daymark-test --only firestore 'node tests/firebase.mjs'
```

The production build is in `docs/`. Publish its contents at the root of the `gh-pages` branch, keeping the asset filenames intact. The default branch contains the editable source and the built files.
