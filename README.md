# <img src="./docs/favicon.svg" width="34" height="34" alt=""> Daymark

[**Open Daymark →**](https://sharu-sk-hexsec.github.io/daymark/)

Daymark is a personal goal tracker that turns a long-term plan into small steps. Open the dashboard to see what to do next, check off a step when you finish it, and look back at your progress over the week or month.

**Access is personal.** Anyone can visit the sign-in page. The tracker uses Google sign-in and Cloud Firestore rules to restrict access to the owner’s goals.

![The Daymark landscape with a winding trail through lavender hills](./docs/ridge.svg)

## Switch between light and dark mode

Choose the moon beside your account to switch to dark mode, or the sun to return to light mode. The same control is on the sign-in screen. Daymark follows your device’s appearance until you choose a mode. Your choice is saved in that browser and shared across its Daymark tabs.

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

## Time a step

1. Under **Active goals**, choose **Set timer** on a goal, then pick any unfinished step. You can also use the timer button next to a step when editing a goal.
2. Choose **Countdown** for a duration from one second to 24 hours, or **Date & time** for a specific local deadline.
3. Enter a **Reminder message** to display if you miss the deadline.
4. Select **Start timer** or **Set reminder**. In the goal editor, select **Apply timer** and then save the goal.

If the step is still unfinished when time runs out, Daymark shows your message on screen. If Daymark is closed, you’ll see it when you return. Select **Dismiss reminder** to hide the message on this device, or select the timer to change or remove it. Completing a step or archiving its goal cancels the timer.

The deadline and reminder message sync with your goal across devices.

## Add a study link to a step

1. In **New goal** or **Edit goal**, type a step and select **Add link** next to **Add PDF**.
2. Paste the website or lesson URL. Add a platform name if you like. Without a name, Daymark shows the website domain.
3. Choose **Done**, then **Save goal** or **Save changes**. Each step can have its own link.
4. Open a study link in a new tab from the goal, **Next steps**, or **Activity**. To change it, reopen the goal and choose **Edit link** or the **Remove link** icon, then save.

Links sync with your goals across devices. They stay out of Google Calendar and the public website code. Use a normal course URL without passwords, private sign-in codes or temporary access tokens.

## Keep study PDFs with a step

1. Type a step and choose **Add PDF** underneath it. Select one or more PDFs.
2. Select **Save goal** or **Save changes**. Files marked **Pending** stay unsaved until the goal saves.
3. Reopen the goal and choose a filename to read it. Use the download icon to keep a separate copy.

Open **Account & sync → Study PDFs** to find every PDF saved for this account in this browser, including files from removed steps. Confirming removal deletes that local copy immediately.

Daymark uses this browser’s IndexedDB for attachments. Neither the files nor their names are included in Firestore, Calendar events or goal backups. Other devices and browser profiles need their own copies. Keep the originals somewhere safe. Clearing site data, closing a private session or running out of storage may cause local data loss. Use a trusted device and browser profile.

## Use Google Calendar

Open **Calendar** to review active goal dates and unfinished step deadlines. Choose one of these options.

- **Add to Google Calendar** opens a single event draft. Check the Google account and choose **Save**. This is a manual copy. Adding the same item again or also syncing it can create a duplicate.
- **Connect & sync** asks for permission from the Google account signed in to Daymark. It creates a separate **Daymark** calendar and updates it when you save changes. Targets appear as all-day events. Timers appear as 15-minute events starting at the deadline.

Sync runs one way from Daymark. Finishing a step, removing its timer, or archiving or completing a goal removes the corresponding synced events. Daymark leaves unrelated events alone. Only event titles, dates, times and the identifiers needed for sync are sent. Notes, study PDFs and timer messages stay out of Calendar.

The access token stays in memory. Reconnect after refreshing, closing the tab or after 55 minutes. **Disconnect** stops updates in this tab and keeps existing events. On another device, sign in with the same account and connect again. Daymark uses the private calendar ID stored in Firestore to find the same calendar.

## Find your way around

| View | What you can do |
| --- | --- |
| **Overview** | Check overall progress, see this week’s activity, and complete the next step for each goal. |
| **My goals** | Search by title, category, notes, step, platform or website. Filter active, completed, and archived goals. |
| **Calendar** | Review target dates and deadlines, add individual events or connect Google Calendar. |
| **Activity** | Review completed steps by month, browse weeks, and check your current streak. |
| **Account & sync** | Check the signed-in account, download a JSON backup, or sign out. |

To put a goal on hold, open it and select **Archive**. To bring it back, go to **My goals → Archived**, open the goal, and select **Restore**.

## Sync and privacy

Daymark saves each goal in Cloud Firestore. A revision check prevents an older copy on one device from overwriting newer changes on another. If you see a conflict, reopen the latest version before editing again. If you lose your connection, reconnect and retry the save.

Keep downloaded backups private. They contain your goals, notes, study links and saved reminder messages. Never commit a backup, password, service account file, or private key to the repository.

## Development

Daymark uses React, TypeScript, Vite, Firebase Authentication, and Cloud Firestore. To run your own copy, configure a separate Firebase web app in `lib/connection.ts`, enable Google sign-in, authorize your host, and configure owner-only Firestore rules. The rules under `tests/` are for the local emulator only.

Enable the [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) in the same project for optional sync. The app uses the [calendar.app.created scope](https://developers.google.com/workspace/calendar/api/auth) and reauthenticates the signed-in account. The owner must be able to get and create a single calendar ID at `daymark/{uid}/settings/calendar`. See the emulator fixture for its field validation. Keep the owner check private and never publish personal email addresses or tokens.

Use Node.js 24 and run the following commands from the project root.

```sh
npm ci
npm run dev
```

Build the site and test its links, Firebase configuration, step timers, study links, IndexedDB attachments and simulated Calendar requests.

```sh
npm run build
npm test
```

To test cross-device updates, access controls, and stale edits, run the Firestore emulator with Java 21 after `npm test`.

```sh
npx --yes firebase-tools@14.25.1 emulators:exec --config tests/firebase.json --project demo-daymark-test --only firestore 'node tests/firebase.mjs'
```

The production build is in `docs/`. Publish its contents at the root of the `gh-pages` branch, keeping the asset filenames intact. The default branch contains the editable source and the built files.
