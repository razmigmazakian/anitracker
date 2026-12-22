# AniTracker · Project 2

AniTracker tracks anime series and movies across five lists. The Expo app and [Express API](backend/README.md) share this repository. The catalogue is fixed. Each account's watchlist lives in PostgreSQL.

## Features

- Search Discover by title and filter by genre or by series and movies.
- Organize titles into Watching, Planned, Completed, On Hold and Dropped.
- Log episodes from Home, edit scores and notes, or remove a title from its details screen.
- Review the watchlist by status in My Lists and see totals in Profile.

## Run the app

1. Follow the [backend setup](backend/README.md) and leave the API running.
2. In the repository root, run `npm ci` with Node.js 24. Copy `.env.example` to `.env` if it does not already exist.
3. In the root `.env`, set `EXPO_PUBLIC_API_URL` to the address your device can reach. For example, use `EXPO_PUBLIC_API_URL=http://localhost:3000` for local web development.

| Platform | Example URL |
| --- | --- |
| Web on the API computer or iOS Simulator | http://localhost:3000 |
| Android Studio emulator | http://10.0.2.2:3000 |
| Physical phone on the same Wi-Fi | http://192.168.1.42:3000 |

For a phone, replace the example IP with your computer's LAN address and allow the API port on your private network. Open the URL with `/health` appended in the device browser to check connectivity. Keep database credentials and signing keys in the backend only. Expo bundles public variables into the app.

Start the web app with `npx expo start --web`. For mobile, run `npx expo start` and open the app in a compatible Expo SDK 58 environment. Reload after changing the API URL.

## Try two accounts

Register these sample identities on a fresh local database. Choose separate test passwords of at least six characters and at most 72 bytes each. No accounts are preloaded.

| Username | Email |
| --- | --- |
| Mira | mira@example.test |
| Kai | kai@example.test |

Sign in as Mira and search Discover by title. Open a title and add it to Watching. Log an episode from Home, then edit the score and notes. Check My Lists and the Profile totals. Restart the app to check persistence.

Log out and sign in as Kai. The new list should be empty. Return to Mira to remove the entry and check that the empty list survives another restart. The [Postman collection](backend/postman/AniTracker.postman_collection.json) also tests access across accounts.

## Environment and limitations

The app uses React Native, Expo SDK 58 and Expo Router. Development checks use Expo web with Chromium on Linux and local PostgreSQL. Physical-device behavior needs separate verification. Account changes and watchlist updates require the API. The catalogue does not fetch new releases automatically.

Web sessions survive reloads in the same tab. After closing the tab, sign in again to retrieve your list. Native builds use Expo SecureStore for the token. Dark mode is the only available theme, and notifications are unavailable.

## Credits

The Project 1 redesign used [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) for layout, colors, accessibility labels and reusable components. Claude assisted with Project 1 planning, review and documentation. The [Project 2 development history](https://github.com/razmigmazakian/anitracker/commit/009074c4e0a474d252482ed2b667e7c0ba7f88d9) records the origin of the changes.

## AI use

I used AI to help me understand coding concepts and organize Git commits and commit messages.

## Submission

The `submission` tag identifies the version packaged for Project 2. The archive includes both the app and its API. Supply your own local environment files after extracting it.
