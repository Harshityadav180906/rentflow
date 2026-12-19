import React, { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import RootNavigator from './src/navigation/RootNavigator';
import { Notifications } from './src/lib/notifications';

function AppInner() {
  const { colors } = useTheme();
  const { refreshUnreadCount } = useAuth();
  const navigationRef = useRef(null);

  useEffect(() => {
    const receivedSub = Notifications.addNotificationReceivedListener(() => {
      refreshUnreadCount();
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data || {};
      refreshUnreadCount();
      if (!navigationRef.current?.isReady()) return;

      if (data.type === 'notice_broadcast') {
        navigationRef.current.navigate('Notices');
      } else {
        navigationRef.current.navigate('Notifications');
      }
    });

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [refreshUnreadCount]);

  return (
    <>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <RootNavigator navigationRef={navigationRef} />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <AppInner />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
