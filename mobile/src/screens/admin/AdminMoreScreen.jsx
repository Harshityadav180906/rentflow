import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Button, Card } from '../../components/UI';

export default function AdminMoreScreen({ navigation }) {
  const { user, expoPushToken, logout } = useAuth();
  const { colors, preference, setPreference } = useTheme();

  const runReminders = async () => {
    try {
      const res = await api.post('/api/bills/run-reminders', {});
      const s = res.data || {};
      Alert.alert(
        'Smart Reminders Complete',
        `Checked ${s.checked || 0} open bills.\nDue 3d: ${s.dueIn3Days || 0} · Today: ${s.dueToday || 0}\nOverdue 1d: ${s.overdue1Day || 0} · 5d: ${s.overdue5Days || 0}`
      );
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const rows = [
    { icon: 'speedometer-outline', label: 'Record Utility Meter Reading', onPress: () => navigation.navigate('AdminMeters') },
    { icon: 'megaphone-outline', label: 'Building Notice Board', onPress: () => navigation.navigate('Notices') },
    { icon: 'notifications-outline', label: 'Notification Center', onPress: () => navigation.navigate('Notifications') },
    { icon: 'alarm-outline', label: 'Run Smart Rent Reminders Now', onPress: runReminders },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Card>
        <Text style={[styles.name, { color: colors.text }]}>{user?.name}</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>{user?.email} · Landlord Admin</Text>
        <Text style={[styles.sub, { color: colors.textMuted, fontSize: 11.5 }]}>
          Push Token: {expoPushToken ? 'Registered' : 'Simulator / Permission Pending'}
        </Text>
      </Card>

      <Card style={{ paddingVertical: 6 }}>
        {rows.map((row, idx) => (
          <TouchableOpacity
            key={row.label}
            onPress={row.onPress}
            style={[
              styles.menuRow,
              idx < rows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Ionicons name={row.icon} size={20} color={colors.accent} />
              <Text style={[styles.menuLabel, { color: colors.text }]}>{row.label}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        ))}
      </Card>

      <Card>
        <Text style={[styles.section, { color: colors.text }]}>Appearance</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['system', 'light', 'dark'].map((mode) => (
            <Button
              key={mode}
              title={mode[0].toUpperCase() + mode.slice(1)}
              size="sm"
              variant={preference === mode ? 'primary' : 'secondary'}
              onPress={() => setPreference(mode)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
      </Card>

      <Button title="Sign Out" variant="danger" icon="log-out-outline" onPress={logout} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 19, fontWeight: '800' },
  sub: { fontSize: 13 },
  section: { fontSize: 14, fontWeight: '700' },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  menuLabel: { fontSize: 14.5, fontWeight: '600' },
});
