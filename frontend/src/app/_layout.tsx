import '../../global.css';
import { useLayoutEffect } from 'react';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import { stopSpeaking } from '@/components/lib/voiceSettings';

export default function RootLayout() {
  const [loaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });
  const pathname = usePathname();
  // A page is opening: stop whatever the previous page was still reading out.
  // Layout effects run before the new page's own effects, so the new page's greeting is not cut off.
  useLayoutEffect(() => {
    stopSpeaking();
  }, [pathname]);
  if (!loaded) return null;
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
    </>
  );
}