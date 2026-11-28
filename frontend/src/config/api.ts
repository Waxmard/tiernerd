import Constants from 'expo-constants';

const getApiBaseUrl = () => {
  const override = process.env.EXPO_PUBLIC_API_URL;
  if (override) {
    return override;
  }
  if (__DEV__) {
    const debuggerHost = Constants.expoConfig?.hostUri?.split(':')[0];
    if (debuggerHost) {
      return `http://${debuggerHost}:8000`;
    }
    return 'http://localhost:8000';
  }
  return 'https://your-production-url.com';
};

export const API_BASE_URL = getApiBaseUrl();

export const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? '';
export const GOOGLE_IOS_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
