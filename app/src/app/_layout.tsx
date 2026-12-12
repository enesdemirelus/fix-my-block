import {
  PublicSans_400Regular,
  PublicSans_500Medium,
  PublicSans_600SemiBold,
  PublicSans_700Bold,
  PublicSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/public-sans';
import { Stack, router, useRootNavigationState, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { CreateFlowProvider } from '../createFlow';
import { SessionProvider, useSession } from '../session';
import { colors } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Routes:
 *   /                     login
 *   /map                  resident/guest home: map + bottom sheet (list)
 *   /report/[id]          report detail
 *   /create/photo|location|details|checking|duplicate|emergency|simulated-call|done
 *   /gov, /gov/[id]       government list + update progress
 *
 * Native headers are OFF everywhere. Each screen renders <Screen> (components/Screen.tsx)
 * which has a visible 56pt "Back" button — no hidden gestures needed.
 */
/**
 * The session lives in memory only (guests leave no trace), so a page reload or
 * a deep link starts logged out. Send anyone without a session back to login.
 */
function SessionGuard() {
  const { user, canReport } = useSession();
  const segments = useSegments();
  const nav = useRootNavigationState();
  const first = (segments as string[])[0];
  const onLogin = !first || first === 'index';
  const inCreate = first === 'create';
  useEffect(() => {
    if (!nav?.key) return;
    if (!user && !onLogin) router.replace('/');
    // Only residents can report; guests and city staff never stay in the report flow.
    else if (user && inCreate && !canReport) router.replace(user.role === 'gov' ? '/gov' : '/map');
  }, [nav?.key, user, onLogin, inCreate, canReport]);
  return null;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PublicSans_400Regular,
    PublicSans_500Medium,
    PublicSans_600SemiBold,
    PublicSans_700Bold,
    PublicSans_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SessionProvider>
      <CreateFlowProvider>
        <StatusBar style="dark" />
        <SessionGuard />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="map" />
          <Stack.Screen name="report/[id]" />
          <Stack.Screen name="create/photo" />
          <Stack.Screen name="create/location" />
          <Stack.Screen name="create/details" />
          <Stack.Screen name="create/checking" options={{ gestureEnabled: false }} />
          <Stack.Screen name="create/duplicate" options={{ gestureEnabled: false }} />
          <Stack.Screen name="create/emergency" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="create/simulated-call" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="create/done" options={{ gestureEnabled: false }} />
          <Stack.Screen name="create/safety" options={{ gestureEnabled: false }} />
          <Stack.Screen name="gov/index" />
          <Stack.Screen name="gov/[id]" />
        </Stack>
      </CreateFlowProvider>
    </SessionProvider>
  );
}
