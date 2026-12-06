/**
 * Release signing for TipCheck.
 *
 * `expo prebuild` writes an `android/app/build.gradle` whose release build type is
 * signed with the *debug* keystore ("Caution! In production..."). That is fine for a
 * local `assembleRelease` demo and useless for anything that has to be installed as an
 * update or uploaded to Play, so this plugin rewrites the generated Gradle config:
 *
 *   * a `release` signing config read from the environment, never from the repo
 *   * `assembleRelease` fails loudly when that environment is missing
 *   * debug builds are untouched, so `npm run android` still works with no setup
 *
 * The keystore, its passwords and `key.properties` stay out of git (see .gitignore);
 * `scripts/generate-keystore.sh` creates them under ~/.tipcheck by default.
 *
 * Run after editing: `npx expo prebuild -p android --clean --no-install`.
 */

const { withAppBuildGradle } = require('expo/config-plugins')

const SIGNING_CONFIGS = `    // TipCheck: release signing comes from the environment, never from this file.
    // Set by plugins/with-release-signing.js — do not edit by hand, prebuild overwrites it.
    def tipcheckWantsRelease = gradle.startParameter.taskNames.any { it.toLowerCase().contains('release') }
    signingConfigs {
        release {
            def keystorePath = System.getenv('TIPCHECK_KEYSTORE_PATH')
            if (keystorePath) {
                storeFile file(keystorePath)
                storePassword System.getenv('TIPCHECK_KEYSTORE_PASSWORD')
                keyAlias System.getenv('TIPCHECK_KEY_ALIAS')
                keyPassword System.getenv('TIPCHECK_KEY_PASSWORD')
                enableV1Signing true
                enableV2Signing true
            } else if (tipcheckWantsRelease) {
                throw new GradleException(
                    'TIPCHECK_KEYSTORE_PATH is not set, so a release APK cannot be signed.\\n' +
                    'Run scripts/generate-keystore.sh once, then scripts/build-release.sh ' +
                    '(it loads mobile/.env.release), or see "Release build" in the README.'
                )
            }
        }
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
`

const OLD_RELEASE_SIGNING = `            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug`

const NEW_RELEASE_SIGNING = `            // TipCheck: signed with the release key when one is configured; a release
            // build without one fails instead of shipping a debug-signed APK.
            signingConfig tipcheckWantsRelease ? signingConfigs.release : signingConfigs.debug`

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    let gradle = config.modResults.contents

    if (gradle.includes('tipcheckWantsRelease')) {
      return config
    }

    const signingBlock = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`

    if (!gradle.includes(signingBlock)) {
      throw new Error(
        'with-release-signing: could not find the default signingConfigs block in android/app/build.gradle. ' +
          'The React Native template changed; update plugins/with-release-signing.js.'
      )
    }
    gradle = gradle.replace(signingBlock, SIGNING_CONFIGS.trimEnd())

    if (!gradle.includes(OLD_RELEASE_SIGNING)) {
      throw new Error(
        'with-release-signing: could not find the release build type signing line in android/app/build.gradle. ' +
          'The React Native template changed; update plugins/with-release-signing.js.'
      )
    }
    gradle = gradle.replace(OLD_RELEASE_SIGNING, NEW_RELEASE_SIGNING)

    config.modResults.contents = gradle
    return config
  })
}
