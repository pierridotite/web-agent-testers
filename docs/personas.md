# Personas

A persona is a person: a profile, a goal, a language, a device and its settings. Each tester
plays one persona, in a browser set up like that person's. Six come with the plugin, in
[personas.json](../plugins/web-agent-testers/personas.json):

| Persona | Device | Engine | Screen | Language | Setting | Who |
|---|---|---|---|---|---|---|
| nadia | Desktop Chrome | Chromium | 1280 x 720 | en-GB | | Accountant, 41, careful buyer, reads the small print |
| paul | Desktop Safari | WebKit | 1280 x 720 | en-US | dark mode | Retired engineer, 70, keyboard only |
| tom | iPhone SE | WebKit | 320 x 568, touch | en-GB | | Plumber, 46, checks sites between jobs, little time |
| amelie | Pixel 7 | Chromium | 412 x 839, touch | fr-FR | dark mode | Night nurse, 34, browses with one hand |
| lena | iPhone 15 Pro Max | WebKit | 430 x 739, touch | de-DE | reduced motion | Architect, 52, gets dizzy from moving pages |
| arjun | Galaxy S24 | Chromium | 360 x 780, touch | en-IN | high contrast | Student, 20, impatient, taps the first thing that looks clickable |

The screen is the size of the page in CSS pixels, as Playwright 1.63 gives it for the device.
`wat personas` prints each persona with its full profile and goal. When you name none, the
`test-site` skill takes nadia, tom and arjun: one desktop, one iPhone, one Android phone.

## What each field changes

| Field | In the tester's browser | In the test |
|---|---|---|
| `id` | the name given to `--as`: lowercase letters, digits and dashes | the start of the trace's and the test's names, and of the test's title |
| `profile` | nothing: the tester reads it and plays that person | kept in the trace |
| `goal` | nothing: the tester works toward it | kept in the trace, and the test's title |
| `device` | a [Playwright device](https://playwright.dev/docs/emulation#devices): screen size, pixel density, touch, user agent, and the engine. `desktop` is short for Desktop Chrome | `...devices["iPhone SE"]` |
| `locale` | the browser's language: `navigator.language`, the `Accept-Language` header, dates and numbers. en-US when it is missing | `locale: "en-GB"` |
| `theme` | `"dark"`: the site sees `prefers-color-scheme: dark`. Light when it is missing | `colorScheme: "dark"` |
| `reduce_motion` | `true`: the site sees `prefers-reduced-motion: reduce` | `reducedMotion: "reduce"` |
| `increase_contrast` | `true`: the site sees `prefers-contrast: more` | `contrast: "more"` |

Dark mode, reduced motion and high contrast are what a site can read, as from a phone or a
computer set this way. A site that ignores them looks the same, which is a finding too.

The habits in a profile, such as paul's keyboard or arjun's impatience, are not settings of
the browser: the tester plays them. A keyboard-only tester moves with `wat press Tab` and acts
with `wat press Enter`, and the screen marks the element that has focus.

Desktop Chrome and Android devices run on Chromium. iPhones and Desktop Safari run on WebKit,
Safari's engine, not Safari itself.

## Add a persona

Add an entry to `personas.json`:

```json
{
  "id": "sam",
  "profile": "Teacher, 29, reads Spanish, checks sites on the bus on a recent iPhone.",
  "goal": "Find the price and sign up, from the phone only.",
  "locale": "es-ES",
  "device": "iPhone 15",
  "theme": "dark"
}
```

- `id`, `profile`, `goal` and `device` are needed. The other fields are optional.
- Write the profile and the goal as a person would say them: who they are, where they are,
  what they try to do. The tester plays them.
- `device` is a name from
  [Playwright's list of devices](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/server/deviceDescriptorsSource.json).
  `wat setup` installs Chromium and WebKit only, so a device that runs on Firefox does not
  start unless Firefox is installed too.
- In this repository, a new persona needs a reason a real person would use the site
  differently: a device, a language, a setting, a habit ([CONTRIBUTING.md](../CONTRIBUTING.md)).

## For one browser

`wat start` takes the same settings as flags, for a persona of the list or for a new id. They
last until that browser stops:

```
wat start http://localhost:3000 --as nadia --device "Pixel 7" --locale fr-FR --dark
wat start http://localhost:3000 --as sam --device "iPhone 15" --profile "Teacher, 29, on the bus" --goal "Find the price"
```

A new id with no flags is "A visitor" on Desktop Chrome, with the goal "Use the main feature
of the site". See [`wat start`](commands.md#wat-start).
