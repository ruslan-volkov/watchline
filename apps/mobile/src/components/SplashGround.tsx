import { useColorScheme, View } from 'react-native';

const GROUNDS = { light: '#FBFAF8', dark: '#2B1433' };

export function SplashGround() {
  const phoneMode = useColorScheme() === 'dark' ? 'dark' : 'light';
  return <View style={{ flex: 1, backgroundColor: GROUNDS[phoneMode] }} />;
}
