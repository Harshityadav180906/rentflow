import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button, Card, Input } from '../components/UI';

export default function LoginScreen() {
  const { login } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      Alert.alert('Sign In Failed', err.message || 'Check your email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role) => {
    if (role === 'admin') {
      setEmail('admin@rentflow.in');
      setPassword('Admin@12345');
    } else {
      setEmail('ananya.verma@example.com');
      setPassword('Tenant@12345');
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBlock}>
            <View style={[styles.logoBox, { backgroundColor: colors.accent }]}>
              <Ionicons name="business" size={30} color="#ffffff" />
            </View>
            <Text style={[styles.brandName, { color: colors.text }]}>RentFlow</Text>
            <Text style={[styles.brandTag, { color: colors.textSecondary }]}>
              Smart Tenant &amp; Rent Management
            </Text>
          </View>

          <Card style={styles.card}>
            <Text style={[styles.title, { color: colors.text }]}>Sign in</Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              Use your landlord admin or tenant credentials to continue.
            </Text>

            <Input
              label="Email address"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
            />
            <Input
              label="Password"
              placeholder="••••••••"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={submitting}
              style={{ marginTop: 6 }}
            />

            <View style={[styles.demoWrap, { borderTopColor: colors.border }]}>
              <Text style={[styles.demoLabel, { color: colors.textMuted }]}>
                Quick Demo Credentials
              </Text>
              <View style={styles.demoRow}>
                <TouchableOpacity
                  style={[styles.demoBtn, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt }]}
                  onPress={() => fillDemo('admin')}
                >
                  <Text style={[styles.demoTxt, { color: colors.text }]}>Admin Login</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.demoBtn, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt }]}
                  onPress={() => fillDemo('tenant')}
                >
                  <Text style={[styles.demoTxt, { color: colors.text }]}>Tenant Login</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 24,
  },
  brandBlock: {
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  brandName: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  brandTag: {
    fontSize: 14,
  },
  card: {
    padding: 20,
    gap: 14,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
  },
  sub: {
    fontSize: 13,
    marginTop: -8,
    marginBottom: 4,
  },
  demoWrap: {
    borderTopWidth: 1,
    paddingTop: 14,
    marginTop: 4,
    gap: 10,
  },
  demoLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    textAlign: 'center',
  },
  demoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  demoBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  demoTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
});
