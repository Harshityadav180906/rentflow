import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDate, formatINR, formatMonthLabel } from '../../lib/format';
import { Badge, Button, Card, LoadingView, StatCard } from '../../components/UI';

export default function AdminDashboardScreen({ navigation }) {
  const { user, setUnreadCount } = useAuth();
  const { colors } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get('/api/dashboard/admin');
      setData(res.data);
      setUnreadCount(res.data?.summary?.unreadNotifications || 0);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [setUnreadCount]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const generateMonthly = async () => {
    setGenerating(true);
    try {
      const res = await api.post('/api/bills/generate', {});
      Alert.alert('Monthly Billing', res.message);
      load(true);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setGenerating(false);
    }
  };

  if (loading && !data) return <LoadingView label="Loading dashboard..." />;

  const { summary, recentPayments, currentMonth } = data || {};

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <View style={[styles.hero, { backgroundColor: colors.heroBg }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroEyebrow}>{formatMonthLabel(currentMonth)}</Text>
          <Text style={styles.heroTitle}>Hello, {user?.name?.split(' ')[0]}</Text>
          <Text style={styles.heroSub}>
            {summary?.pendingPaymentApprovals || 0} proof(s) awaiting approval · {summary?.totalUnresolvedTickets || 0} open ticket(s)
          </Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.bellBtn}>
          <Ionicons name="notifications-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        <StatCard
          label="Collected"
          value={formatINR(summary?.totalCollectedThisMonth)}
          sub={`All-time: ${formatINR(summary?.totalCollectedAllTime)}`}
          icon="cash-outline"
          tone="success"
        />
        <StatCard
          label="Pending Rent"
          value={formatINR(summary?.pendingRent)}
          sub={`Overdue: ${formatINR(summary?.overdueRent)}`}
          icon="wallet-outline"
          tone="warning"
        />
      </View>
      <View style={styles.grid}>
        <StatCard
          label="Occupancy"
          value={`${summary?.occupancyRate || 0}%`}
          sub={`${summary?.occupiedRooms || 0}/${summary?.totalRooms || 0} units`}
          icon="business-outline"
          tone="accent"
        />
        <StatCard
          label="Open Tickets"
          value={String(summary?.totalUnresolvedTickets || 0)}
          sub={`${summary?.openTickets || 0} open · ${summary?.inProgressTickets || 0} active`}
          icon="construct-outline"
          tone="danger"
        />
      </View>

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        <View style={styles.actionRow}>
          <Button
            title="Generate Bills"
            icon="receipt-outline"
            size="sm"
            loading={generating}
            onPress={generateMonthly}
            style={{ flex: 1 }}
          />
          <Button
            title="Add Reading"
            icon="speedometer-outline"
            size="sm"
            variant="secondary"
            onPress={() => navigation.navigate('AdminMeters')}
            style={{ flex: 1 }}
          />
        </View>
        <View style={styles.actionRow}>
          <Button
            title="Post Notice"
            icon="megaphone-outline"
            size="sm"
            variant="secondary"
            onPress={() => navigation.navigate('Notices')}
            style={{ flex: 1 }}
          />
          <Button
            title="Review Proofs"
            icon="checkmark-circle-outline"
            size="sm"
            variant="secondary"
            onPress={() => navigation.navigate('Payments')}
            style={{ flex: 1 }}
          />
        </View>
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Payments</Text>
        {!recentPayments?.length ? (
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>No payments recorded yet.</Text>
        ) : (
          recentPayments.slice(0, 5).map((p) => (
            <View key={p._id} style={[styles.listRow, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{p.user?.name}</Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  Unit {p.room?.roomNumber} · {p.method} · {formatDate(p.paymentDate)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={[styles.rowAmount, { color: colors.text }]}>{formatINR(p.amount)}</Text>
                <Badge status={p.status} />
              </View>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 12 },
  hero: {
    borderRadius: 18,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroEyebrow: { color: '#93c5fd', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 2 },
  heroSub: { color: '#cbd5e1', fontSize: 12.5, marginTop: 4 },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: 8 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowTitle: { fontSize: 14, fontWeight: '600' },
  rowSub: { fontSize: 12, marginTop: 2 },
  rowAmount: { fontSize: 14, fontWeight: '700' },
});
