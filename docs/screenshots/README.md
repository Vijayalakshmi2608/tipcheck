# Screenshots

The submission needs real captures of the app. There is no emulator in this repo's CI or
in a headless VM — an Android emulator needs KVM and a device image — so nothing here is
generated: the shots are taken from a running build on a phone or an emulator.

## Take them

```bash
cd mobile
npm run android              # install the dev build on a connected phone/emulator
npm run screenshots           # prompts before each shot, writes into this folder
```

or one at a time, after navigating there yourself:

```bash
npm run screenshots -- result
```

`scripts/screenshots.sh` is a thin `adb screencap` wrapper, so the PNG is exactly the
pixels the app drew. It refuses to write an empty file and it names each shot in the
order below.

## Shot list

| File                    | What has to be visible                                                        |
| ----------------------- | ----------------------------------------------------------------------------- |
| `01-home.png`           | Home: paste box, wallet panel, language toggle, CoinGecko attribution footer   |
| `02-confirm.png`        | A pasted tip parsed on device: mint, claimed change, window, Confirm           |
| `03-result-match.png`   | Verdict banner, both percentage changes, warning chips, "Not financial advice"  |
| `04-evidence.png`       | Evidence rows: rule, CoinGecko endpoint, value, timestamp                      |
| `05-verify.png`         | Verify: a receipt checked, "The wallet signed this exact text"                 |
| `06-log.png`            | The tip log with two or three saved checks                                     |
| `07-tamil.png`          | The result or home screen in Tamil, "Data by Coingecko API" still readable      |
| `08-widget.png`         | The home screen with the TipCheck widget placed, showing a saved check         |

## Rules for the submission

- Capture real state. Do not Photoshop a verdict, a number or a timestamp into a shot.
- Use a token with real CoinGecko data, and leave the fetch time visible — it is part of
  the claim that the card is evidence rather than opinion.
- Keep the status bar out of the crop only if it hides nothing else; no other edits.
- The widget shot is the Android launcher, so it shows the device's own clock. That is
  expected and fine.
- Screenshots are committed (they are documentation, not build output). They are the only
  large binary files in the repo; keep each one under ~300 KB with
  `pngquant --quality=70-90 08-widget.png` if needed.
