const { withGradleProperties, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const SAFE_PROGUARD_RULES = `
# Keep local Expo SMS User Consent module & Google Play Services SMS API
-keep class expo.modules.smsuserconsent.** { *; }
-keep class com.google.android.gms.auth.api.phone.** { *; }
`;

module.exports = function withAndroidShrinkAndAbis(config) {
  config = withGradleProperties(config, (config) => {
    const props = config.modResults;
    const filtered = props.filter(
      (item) => !(item.type === 'property' && item.key === 'reactNativeArchitectures')
    );
    filtered.push({
      type: 'property',
      key: 'reactNativeArchitectures',
      value: 'armeabi-v7a,arm64-v8a',
    });
    config.modResults = filtered;
    return config;
  });

  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const proguardPath = path.join(
        config.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro'
      );
      let existing = '';
      if (fs.existsSync(proguardPath)) {
        existing = fs.readFileSync(proguardPath, 'utf8');
      }
      if (!existing.includes('expo.modules.smsuserconsent')) {
        fs.writeFileSync(proguardPath, `${existing}\n${SAFE_PROGUARD_RULES}`, 'utf8');
      }
      return config;
    },
  ]);

  return config;
};
