# CalcuPaytor

<img src="assets/images/icon.png" width="96" alt="CalcuPaytor logo: a pen writing a P on a notepad">

An Android app that works out take-home pay in the Philippines. It runs offline, and what you type stays on your phone.

> **Results are estimates.** They are not official payroll figures, or tax or legal advice. See [Accuracy](#accuracy).

**[Download the Android app (APK)](https://github.com/pau-ptyn/CalcuPaytor/releases/latest)**. It needs Android 7 or newer. Open the file on your phone and allow installs from that source when Android asks.

## What it does

- **Salary:** take-home pay after SSS, PhilHealth, Pag-IBIG and withholding tax. Handles monthly and daily pay, overtime, night differential, holidays, absences, allowances and loans.
- **Freelance:** compares the 8% tax option with the graduated rates and estimates your own contributions.
- **13th month:** your 13th month pay, and the tax on anything above the exempt amount.
- **Payroll:** pay for several employees at once, including the employer's share.

You can save results, share them as a payslip, and switch between English and Filipino or light and dark mode.

## Screenshots

| Get started | Your work | Terms |
|---|---|---|
| <img src="docs/screenshots/get-started.png" width="170" alt="Get started screen"> | <img src="docs/screenshots/your-work.png" width="170" alt="Kind of work screen"> | <img src="docs/screenshots/terms.png" width="170" alt="Terms screen"> |

| Salary | Freelance | 13th month | Payroll | Filipino, dark mode |
|---|---|---|---|---|
| <img src="docs/screenshots/salary.png" width="170" alt="Salary screen"> | <img src="docs/screenshots/freelance.png" width="170" alt="Freelance screen"> | <img src="docs/screenshots/thirteenth-month.png" width="170" alt="13th month screen"> | <img src="docs/screenshots/payroll.png" width="170" alt="Payroll screen"> | <img src="docs/screenshots/dark-filipino.png" width="170" alt="Filipino, dark mode screen"> |

_Sample amounts, captured from the browser preview._

## Why I made it

Many workers in the Philippines get a payslip without knowing how the deductions were computed. The rules are spread over several agencies, and they change. CalcuPaytor puts them in one app that shows where each peso goes, works without internet, and needs no account.

## How it works

```
Rates (2026.json) --> Pay engine (plain TypeScript) <--> Screens (React Native)
                                                           |
                                                           |--> SQLite on the phone
                                                           |--> PDF payslip to print or share
```

- **The pay engine is separate from the screens.** It has no React in it, so it can be tested alone and reused in an API later.
- **Government rates are data, not code.** A simple rate change means editing one JSON file, and each rate lists its official source.
- **Everything stays on the phone.** Drafts and saved results are in SQLite. There is no server, login or tracking.

**Built with:** TypeScript, React Native, Expo SDK 58, Expo Router, SQLite, Jest and Gradle.

## How it was tested

- **122 automated tests** cover the calculations, payslips, saved results and settings.
- **A second, separate calculation** checks the engine on 6,000 salaries and 3,000 mixed payslips. Contributions match to the centavo, and tax is within ₱1 of the BIR table, which rounds its amounts.
- **Checked on an Android 16 emulator** in airplane mode: typing, saving, PDF sharing, Filipino, dark mode, large text and deleting data.

One bug only showed up on Android. In a new, empty field, typing 18000 could become 8000, because React Native's `selectTextOnFocus` selected the first digit after it was typed and the next digit replaced it. The automated tests and the browser preview both missed it. I removed the setting and repeated the failing steps on the new build.

It has not been tested on older Android versions yet.

## What's next

1. Payslip scanner that reads a payslip on the phone and points out wrong deductions
2. Rates API and admin page, so rates can be updated without a new app version
3. AI that explains a payslip in simple English or Filipino

These are plans and are not in the app yet.

## Run it

You need [Node.js](https://nodejs.org) (LTS).

```bash
npm install
npm start
```

Then choose one:

- **Browser preview:** press `w`.
- **Android emulator:** install Android Studio, start a virtual device, then press `a`.
- **Installed Android build:** run `npx expo run:android`. This needs Android Studio, and a running emulator or a phone with USB debugging on.

To build an installable APK on Windows, run `npm run build:apk`. The file is saved in `dist/`. The build runs in a copy at `C:\cpay`, because Windows path limits break it in longer folders.

Changes to the icon, splash screen or `app.json` plugins only show up in an installed build.

## Test it

```bash
npm test            # unit tests
npm run typecheck   # TypeScript
npm run lint        # ESLint
```

On the Android emulator the app shows the get-started screens on every start, to make demos easier. On a real phone they show once.

## Folder layout

```
src/app/          Screens. Each file is a route; (tabs) holds the four calculators.
src/components/   Shared interface parts.
src/constants/    Colours, fonts and spacing.
src/engine/       Pay and tax calculations. Plain TypeScript, no React.
src/engine/rates/ Government rates, one JSON file per year.
src/hooks/        Theme hooks.
src/lib/          Saved results, payslip sharing, preferences and storage.
assets/brand/     Icon artwork (SVG).
assets/images/    Icon PNGs made from that artwork.
plugins/          Android build setting for long Windows paths.
scripts/          APK build and icon scripts.
```

## Update the rates

1. Copy the newest file in `src/engine/rates/`, for example `2026.json` to `2027.json`.
2. Change the numbers using the official SSS, PhilHealth, Pag-IBIG, BIR and DOLE publications. Update each `source`, plus `version` and `asOf`.
3. Point the import in `src/engine/rates.ts` to the new file.
4. Set `verified` to `true` only after checking every number against the official schedules. The Settings screen shows a warning until then.
5. Search `src` for amounts written into text, such as `₱3M`, and correct any that changed.
6. Update the expected amounts in `src/engine/__tests__/`, working them out by hand from the official tables, then run `npm test`.

If an agency changes how something is computed, and not just a number, edit the matching file in `src/engine/` too.

## Update the icon

Edit the SVG files in `assets/brand/`: `mark.svg` (logo), `mark-mono.svg` (one-colour Android icon) and `roles/` (the pictures for each kind of work). Then run:

```bash
node scripts/render-icons.mjs
```

This needs Google Chrome. If it is not in the default Windows location, set `CHROME_PATH`.

## Accuracy

CalcuPaytor gives estimates only. Your real pay can differ because of company policy, payroll cut-offs, rounding, year-end tax adjustment, or rules that changed after the rates were added.

The bundled 2026 rates were checked on December 22, 2026. Sources and open doubts are in [docs/RATES.md](docs/RATES.md). Check important amounts with your employer, SSS, PhilHealth, Pag-IBIG or the BIR.

CalcuPaytor is an independent app. It is not affiliated with or endorsed by any government agency, bank or e-wallet.

## Credits

Started from the Expo template. Released under the [MIT License](LICENSE).
