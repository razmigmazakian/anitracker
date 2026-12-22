import { StatusBar } from "expo-status-bar";
import { Stack } from "expo-router";

import { colors } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { EntriesProvider } from "@/context/EntriesContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <Navigation />
    </AuthProvider>
  );
}

function Navigation() {
  const { token, user } = useAuth();
  return (
    <EntriesProvider key={user?.id}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { color: colors.text },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Protected guard={!token}>
          <Stack.Screen name="login" options={{ headerTitle: "" }} />
        </Stack.Protected>
        <Stack.Protected guard={!!token && !!user}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="anime/[id]" options={{ title: "Details" }} />
          <Stack.Screen name="entry/[id]" options={{ title: "List entry" }} />
        </Stack.Protected>
      </Stack>
    </EntriesProvider>
  );
}
