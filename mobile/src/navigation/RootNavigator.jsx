import React from 'react';
import { DefaultTheme, DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LoadingView } from '../components/UI';

import LoginScreen from '../screens/LoginScreen';
import NoticesScreen from '../screens/NoticesScreen';
import NotificationsScreen from '../screens/NotificationsScreen';

import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';
import AdminPropertiesScreen from '../screens/admin/AdminPropertiesScreen';
import AdminPaymentsScreen from '../screens/admin/AdminPaymentsScreen';
import AdminTicketsScreen from '../screens/admin/AdminTicketsScreen';
import AdminMetersScreen from '../screens/admin/AdminMetersScreen';
import AdminMoreScreen from '../screens/admin/AdminMoreScreen';

import TenantHomeScreen from '../screens/tenant/TenantHomeScreen';
import TenantBillsScreen from '../screens/tenant/TenantBillsScreen';
import TenantTicketsScreen from '../screens/tenant/TenantTicketsScreen';
import TenantProfileScreen from '../screens/tenant/TenantProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function useTabOptions() {
  const { colors } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.surface },
    headerTintColor: colors.text,
    headerShadowVisible: false,
    tabBarStyle: {
      backgroundColor: colors.tabBar,
      borderTopColor: colors.border,
      height: 60,
      paddingBottom: 6,
      paddingTop: 6,
    },
    tabBarActiveTintColor: colors.accent,
    tabBarInactiveTintColor: colors.textMuted,
    tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
  };
}

function AdminTabs() {
  const screenOptions = useTabOptions();
  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="Dashboard"
        component={AdminDashboardScreen}
        options={{
          headerTitle: 'RentFlow Admin',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Units"
        component={AdminPropertiesScreen}
        options={{
          headerTitle: 'Properties & Units',
          tabBarIcon: ({ color, size }) => <Ionicons name="business-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Payments"
        component={AdminPaymentsScreen}
        options={{
          headerTitle: 'Payment Proofs',
          tabBarIcon: ({ color, size }) => <Ionicons name="wallet-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Tickets"
        component={AdminTicketsScreen}
        options={{
          headerTitle: 'Maintenance',
          tabBarIcon: ({ color, size }) => <Ionicons name="construct-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="More"
        component={AdminMoreScreen}
        options={{
          headerTitle: 'More Tools',
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

function TenantTabs() {
  const screenOptions = useTabOptions();
  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="Home"
        component={TenantHomeScreen}
        options={{
          headerTitle: 'RentFlow',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Bills"
        component={TenantBillsScreen}
        options={{
          headerTitle: 'My Bills & Pay',
          tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Tickets"
        component={TenantTicketsScreen}
        options={{
          headerTitle: 'Maintenance',
          tabBarIcon: ({ color, size }) => <Ionicons name="construct-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={TenantProfileScreen}
        options={{
          headerTitle: 'Profile & Vault',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

export default function RootNavigator({ navigationRef }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const { colors } = useTheme();

  if (loading) {
    return <LoadingView label="Starting RentFlow..." />;
  }

  const navTheme = colors.isDark
    ? {
        ...DarkTheme,
        colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, primary: colors.accent },
      }
    : {
        ...DefaultTheme,
        colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, primary: colors.accent },
      };

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        ) : (
          <>
            <Stack.Screen
              name="MainTabs"
              component={isAdmin ? AdminTabs : TenantTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen name="Notices" component={NoticesScreen} options={{ title: 'Notice Board' }} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
            {isAdmin ? (
              <Stack.Screen name="AdminMeters" component={AdminMetersScreen} options={{ title: 'Utility Sub-Meters' }} />
            ) : null}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
