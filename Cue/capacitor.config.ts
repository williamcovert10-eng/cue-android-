import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cue.sms',
  appName: 'Cue',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
