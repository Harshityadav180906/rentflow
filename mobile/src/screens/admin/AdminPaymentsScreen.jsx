import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, downloadAndSharePdf } from '../../lib/api';
import { useTheme } from '../../context/ThemeContext';
import { formatDate, formatINR } from '../../lib/format';
import { Badge, Button, Card, EmptyView, Input, LoadingView } from '../../components/UI';

export default function AdminPaymentsScreen() {
  const { colors } = useTheme();
  const [payments, setPayments] = useState([]);
  const [filter, setFilter] = useState('Pending');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [shotUrl, setShotUrl] = useState('');
  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get('/api/payments', { status: filter || undefined, limit: 50 });
      setPayments(res.data || []);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const approve = async (p) => {
    try {
      const res = await api.patch(`/api/payments/${p._id}/verify`, {});
      Alert.alert('Approved', res.message);
      load(true);
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget) return;
    try {
      const res = await api.patch(`/api/payments/${rejectTarget._id}/reject`, {
        reason: reason.trim() || 'Transaction proof could not be verified.',
      });
      Alert.alert('Rejected', res.message);
      setRejectTarget(null);
      setReason('');
      load(true);
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const shareReceipt = async (p) => {
    try {
      await downloadAndSharePdf(
        `/api/payments/${p._id}/receipt`,
        `RentFlow-Receipt-${p.receiptNumber || p._id}.pdf`
      );
    } catch (err) {
      Alert.alert('Receipt Error', err.message);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.filterRow}>
        {['Pending', 'Approved', 'Rejected', ''].map((st) => {
          const active = filter === st;
          return (
            <TouchableOpacity
              key={st || 'All'}
              onPress={() => setFilter(st)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.accent : colors.surface,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#fff' : colors.textSecondary }}>
                {st || 'All'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading && !refreshing ? (
        <LoadingView label="Loading payments..." />
      ) : (
        <FlatList
          data={payments}
          keyExtractor={(item) => item._id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
          ListEmptyComponent={
            <EmptyView
              icon="wallet-outline"
              title="No payments here"
              subtitle="Submitted UPI proofs and approved payments appear in this queue."
            />
          }
          renderItem={({ item }) => (
            <Card>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.text }]}>{item.user?.name}</Text>
                  <Text style={[styles.sub, { color: colors.textSecondary }]}>
                    Unit {item.room?.roomNumber} · {item.bill?.billNumber}
                  </Text>
                </View>
                <Badge status={item.status} />
              </View>

              <View style={styles.rowBetween}>
                <Text style={[styles.amount, { color: colors.text }]}>{formatINR(item.amount)}</Text>
                <Text style={[styles.sub, { color: colors.textMuted }]}>
                  {item.method} · {formatDate(item.paymentDate)}
                </Text>
              </View>

              {item.utrNumber ? (
                <Text style={[styles.sub, { color: colors.textSecondary }]}>UTR: {item.utrNumber}</Text>
              ) : null}

              {item.screenshot?.url ? (
                <Button
                  title="View Screenshot Proof"
                  variant="secondary"
                  size="sm"
                  icon="image-outline"
                  onPress={() => setShotUrl(item.screenshot.url)}
                />
              ) : null}

              {item.status === 'Pending' ? (
                <View style={styles.btnRow}>
                  <Button title="Approve" variant="success" size="sm" icon="checkmark" onPress={() => approve(item)} style={{ flex: 1 }} />
                  <Button title="Reject" variant="danger" size="sm" icon="close" onPress={() => setRejectTarget(item)} style={{ flex: 1 }} />
                </View>
              ) : null}

              {item.status === 'Approved' ? (
                <Button title="Download / Share PDF Receipt" variant="secondary" size="sm" icon="download-outline" onPress={() => shareReceipt(item)} />
              ) : null}
            </Card>
          )}
        />
      )}

      {/* Screenshot Preview */}
      <Modal visible={Boolean(shotUrl)} transparent animationType="fade" onRequestClose={() => setShotUrl('')}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.shotBox, { backgroundColor: colors.surface }]}>
            {shotUrl ? <Image source={{ uri: shotUrl }} style={styles.shotImg} resizeMode="contain" /> : null}
            <Button title="Close Preview" onPress={() => setShotUrl('')} />
          </View>
        </View>
      </Modal>

      {/* Reject Reason */}
      <Modal visible={Boolean(rejectTarget)} transparent animationType="slide" onRequestClose={() => setRejectTarget(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>Reject Payment Proof</Text>
            <Input
              label="Reason (sent to tenant)"
              multiline
              placeholder="e.g. UTR not found in bank statement"
              value={reason}
              onChangeText={setReason}
            />
            <View style={styles.btnRow}>
              <Button title="Cancel" variant="secondary" onPress={() => setRejectTarget(null)} style={{ flex: 1 }} />
              <Button title="Confirm Reject" variant="danger" onPress={confirmReject} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  name: { fontSize: 15, fontWeight: '700' },
  sub: { fontSize: 12.5 },
  amount: { fontSize: 19, fontWeight: '800' },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.7)', justifyContent: 'center', padding: 16 },
  shotBox: { borderRadius: 16, padding: 14, gap: 12 },
  shotImg: { width: '100%', height: 420, borderRadius: 10 },
  sheet: { borderRadius: 18, padding: 18, gap: 12 },
  sheetTitle: { fontSize: 17, fontWeight: '800' },
});
