# Pawmily — Development Build Setup

Pawmily is a React Native mobile app built with Expo and Firebase for families to share pet care, log memories, manage care plans, and earn rewards together.

## 1. Prerequisites

- Node.js (a supported LTS version) and npm
- The Pawmily project source code
- An Android phone or emulator, or an iPhone or iOS simulator
- An internet connection for Firebase and Expo services
- An Expo account with access to the Pawmily EAS project if creating a cloud build

Use an Expo development build rather than Expo Go. The project includes native modules such as MapLibre and Expo Dev Client.

**A development build is required to test the full Log a Walk feature**, including GPS route recording, background location tracking, and the interactive route map. Expo Go is not sufficient for testing this functionality. Manually logging a walk as a memory is not the same as testing GPS walk recording. Use a physical device with the required location permissions for real-world route testing.

## 2. Install dependencies

Open a terminal in the project root (the folder containing `package.json` and `eas.json`). Run:

```bash
npm ci
```

Keep the supplied `google-services.json` and `firebaseConfig.ts` in the project root. If the `.env` file is missing, ask the project maintainer for the configuration; `EXPO_PUBLIC_PUSH_WORKER_URL` is used for the push worker. Do not substitute a different Firebase project if you want to access Lucy's test account.

## 3. Install a development build

If you already have a compatible Pawmily development build installed, skip to section 4.

### Option A: EAS cloud build (recommended)

Sign in to Expo:

```bash
npx eas-cli@latest login
```

For Android:

```bash
npx eas-cli@latest build --profile development --platform android
```

When the build finishes, open the build link on your Android device, download the APK, and install it. You may need to allow installation from that source.

For a physical iPhone:

```bash
npx eas-cli@latest build --profile development --platform ios
```

Follow the EAS prompts for device registration and signing. Installing an internal iOS build on a physical device generally requires Apple Developer Program access and a registered device. Open the installation link on the registered iPhone when the build is ready. Enable Developer Mode if prompted.

The existing `development` profile in `eas.json` enables the development client and internal distribution, and produces an APK for Android. Creating a cloud build requires permission to access the existing EAS project.

### Option B: Build locally

For Android, install Android Studio, the Android SDK and a compatible JDK. Start an emulator or connect a phone with USB debugging enabled:

```bash
npm run android
```

For iOS, use a Mac with Xcode installed and an available simulator or configured physical device:

```bash
npm run ios
```

These commands compile and install the native development app and normally start the development server. If the server is already running, use it instead of starting a second one.

## 4. Start the development server

From the project root, run:

```bash
npx expo start --dev-client
```

1. Connect your phone and computer to the same Wi-Fi network.
2. Open the installed Pawmily development app and connect to the displayed development server, or scan the QR code using a compatible scanner.
3. For an emulator or simulator, press `a` for Android or `i` for iOS in the Expo terminal.
4. Wait for the JavaScript bundle to load.

Keep the terminal running while testing the app. JavaScript and TypeScript changes normally refresh automatically. Rebuild the development app after changing native dependencies or native permission configuration.

## 5. Test account — Loki

On the login screen, use the following existing test account:

| Field | Value |
| --- | --- |
| Email | `vaishbp@gmail.com` |
| Password | `Password` |
| Pet | Loki (dog) |

Enter the password without quotation marks. After signing in, select Loki if the app prompts you to choose a pet.

You can explore the Home page, log memories (including photos), view the Family page and Care Plan, and explore challenges and rewards.

This account uses shared test data. Avoid deleting the account, pet family, or existing memories unless destructive testing has been agreed upon. Keep these credentials within the authorized testing group; remove them before publishing this README publicly.

## 6. Push notifications and family nudges

**Receiving nudge push notifications is currently supported only on Android devices.** iOS push delivery requires Apple Developer Program access and properly configured Apple Push Notification service (APNs) credentials, which are not available for this project’s current testing setup.

- Android testers should allow notification permissions to receive nudge reminders from other family members. Use a physical device with the development build installed.
- iOS testers are highly encouraged to disable push notifications in their device settings (Settings → Notifications → Pawmily, if listed). Enabling them does not make iOS nudge delivery available.
- iOS users can still send nudges to family members using supported Android devices. Other app features do not depend on successful push registration.

## 7. Troubleshooting

| Issue | Suggested fix |
| --- | --- |
| Phone cannot connect to Metro | Check Wi-Fi and firewall settings, or run `npx expo start --dev-client --tunnel`. |
| Stale JavaScript bundle | Run `npx expo start --dev-client --clear`. |
| Missing native module or incompatible build | Rebuild and reinstall the development client. |
| EAS access denied | Ask the project maintainer for access to the Pawmily Expo project. |
| Login fails | Check the email, password, internet connection and Firebase configuration. |
| GPS walk recording or route map unavailable | Install a compatible development build (not Expo Go) and grant location permissions. |
| Nudge notifications not received on iOS | iOS push delivery is not configured; use Android to test receiving nudges. |
| Camera or location unavailable | Grant the requested permissions in device settings; use a physical device for camera testing. |

## 8. Optional development checks

```bash
npx tsc --noEmit
npm run lint
npm test -- --runInBand
```

These commands check TypeScript, linting and unit tests respectively.
