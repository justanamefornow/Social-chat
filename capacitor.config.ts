export interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  android?: {
    backgroundColor?: string;
    allowMixedContent?: boolean;
    captureInput?: boolean;
    webContentsDebuggingEnabled?: boolean;
  };
  server?: {
    androidScheme?: 'https' | 'http';
  };
}

const config: CapacitorConfig = {
  appId: 'app.folioos.mobile',
  appName: 'Folio OS',
  webDir: 'dist',
  android: {
    backgroundColor: '#111113',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
