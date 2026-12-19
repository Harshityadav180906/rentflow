import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDate, formatINR, formatMonthLabel } from '../../lib/format';
import { Badge, Button, Card, LoadingView, StatCard } from '../../components/UI';

export default function TenantHomeScreen({ navigation }) {
  const { user, setUnreadCount } = useAuth();
  const { colors } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get('/api/dashboard/tenant');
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

  if (loading && !data) return <LoadingView label="Loading your home..." />;

  const { profile, summary, currentBill, recentNotices, paymentInfo } = data || {};

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
    >
      <View style={[styles.hero, { backgroundColor: colors.heroBg }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroEyebrow}>
            {profile?.building?.name
              ? `${profile.building.name} · Unit ${profile.room?.roomNumber}`
              : 'Resident Portal'}
          </Text>
          <Text style={styles.heroTitle}>Welcome, {user?.name?.split(' ')[0]}!</Text>
          <Text style={styles.heroSub}>
            {summary?.nextDueDate ? `Next due: ${formatDate(summary.nextDueDate)}` : 'No pending rent dues'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.bellBtn}>
          <Ionicons name="notifications-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        <StatCard
          label="Pending Balance"
          value={formatINR(summary?.totalPending)}
          sub={`${summary?.unpaidBillsCount || 0} open bill(s)`}
          icon="wallet-outline"
          tone="warning"
        />
        <StatCard
          label="Base Rent"
          value={formatINR(summary?.monthlyRent || 0)}
          sub={`Due day: ${profile?.dueDay || 5}`}
          icon="receipt-outline"
          tone="accent"
        />
      </View>

      {currentBill ? (
        <Card>
          <View style={styles.rowBetween}>
            <View>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {formatMonthLabel(currentBill.billingMonth)}
              </Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>{currentBill.billNumber}</Text>
            </View>
            <Badge status={currentBill.status} />
          </View>
          <View style={styles.rowBetween}>
            <Text style={{ color: colors.textSecondary }}>Rent + Utilities</Text>
            <Text style={{ color: colors.text, fontWeight: '600' }}>
              {formatINR(currentBill.baseRent + (currentBill.utilityTotal || 0))}
            </Text>
          </View>
          {currentBill.lateFee > 0 ? (
            <View style={styles.rowBetween}>
              <Text style={{ color: colors.dangerText }}>Late Fee</Text>
              <Text style={{ color: colors.dangerText, fontWeight: '600' }}>
                {formatINR(currentBill.lateFee)}
              </Text>
            </View>
          ) : null}
          <View style={[styles.rowBetween, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }]}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>Balance Due</Text>
            <Text style={{ color: colors.text, fontSize: 19, fontWeight: '800' }}>
              {formatINR(currentBill.balanceDue)}
            </Text>
          </View>
          <Button
            title="Pay via UPI & Upload Proof"
            icon="qr-code-outline"
            onPress={() => navigation.navigate('Bills')}
          />
        </Card>
      ) : null}

      {paymentInfo?.upiId ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            {paymentInfo.upiQrCodeUrl ? (
              <Image source={{ uri: paymentInfo.upiQrCodeUrl }} style={styles.qr} />
            ) : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.sub, { color: colors.textMuted }]}>Official UPI ID</Text>
              <Text style={[styles.upiId, { color: colors.text }]}>{paymentInfo.upiId}</Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>{paymentInfo.upiPayeeName}</Text>
            </View>
          </View>
        </Card>
      ) : null}

      <Card>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Recent Notices</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Notices')}>
            <Text style={{ color: colors.accentText, fontSize: 13, fontWeight: '700' }}>View All</Text>
          </TouchableOpacity>
        </View>
        {!recentNotices?.length ? (
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>No active notices.</Text>
        ) : (
          recentNotices.slice(0, 3).map((n) => (
            <View key={n._id} style={[styles.noticeRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.noticeTitle, { color: colors.text }]}>{n.title}</Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={2}>{n.body}</Text>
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
  heroEyebrow: { color: '#93c5fd', fontSize: 12, fontWeight: '700' },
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15.5, fontWeight: '700' },
  sub: { fontSize: 12.5 },
  qr: { width: 72, height: 72, borderRadius: 8, backgroundColor: '#fff' },
  upiId: { fontSize: 15.5, fontWeight: '800' },
  noticeRow: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  noticeTitle: { fontSize: 14, fontWeight: '700' },
});
