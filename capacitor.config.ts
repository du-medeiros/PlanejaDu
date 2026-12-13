import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.dev.medeiros.planejadu',
  appName: 'PlanejaDu',
  webDir: 'dist',
  android: { backgroundColor: '#1B2A4A' },
  plugins: {
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover' },
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: '#1B2A4A',
      showSpinner: false,
    },
  },
};

export default config;
