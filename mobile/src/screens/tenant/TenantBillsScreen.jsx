import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { api, downloadAndSharePdf } from '../../lib/api';
import { useTheme } from '../../context/ThemeContext';
import { formatDate, formatINR, formatMonthLabel } from '../../lib/format';
import { Badge, Button, Card, EmptyView, Input, LoadingView } from '../../components/UI';

export default function TenantBillsScreen() {
  const { colors } = useTheme();
  const [bills, setBills] = useState([]);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [payBill, setPayBill] = useState(null);
  const [amount, setAmount] = useState('');
  const [utr, setUtr] = useState('');
  const [photo, setPhoto] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [bRes, infoRes] = await Promise.all([
        api.get('/api/bills', { limit: 40 }),
        api.get('/api/settings/payment-info'),
      ]);
      setBills(bRes.data || []);
      setPaymentInfo(infoRes.data);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openPay = (bill) => {
    setPayBill(bill);
    setAmount(String(bill.balanceDue));
    setUtr('');
    setPhoto(null);
  };

  const pickScreenshot = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to attach your payment screenshot.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) {
      setPhoto(result.assets[0]);
    }
  };

  const submitProof = async () => {
    if (!payBill || !utr.trim()) {
      Alert.alert('UTR Required', 'Please enter your UPI Transaction / UTR ID.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('billId', payBill._id);
      fd.append('amount', String(amount || payBill.balanceDue));
      fd.append('method', 'UPI');
      fd.append('utrNumber', utr.trim());

      if (photo?.uri) {
        fd.append('screenshot', {
          uri: photo.uri,
          name: photo.fileName || `payment-${Date.now()}.jpg`,
          type: photo.mimeType || 'image/jpeg',
        });
      }

      const res = await api.upload('/api/payments/submit', fd);
      Alert.alert('Submitted', res.message);
      setPayBill(null);
      load(true);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const downloadReceipt = async (bill) => {
    try {
      await downloadAndSharePdf(
        `/api/bills/${bill._id}/receipt`,
        `RentFlow-Receipt-${bill.receiptNumber || bill.billNumber}.pdf`
      );
    } catch (err) {
      Alert.alert('Receipt Error', err.message);
    }
  };

  if (loading && !refreshing) return <LoadingView label="Loading your bills..." />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={bills}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
        ListEmptyComponent={
          <EmptyView
            icon="receipt-outline"
            title="No bills yet"
            subtitle="Monthly rent & utility bills generated on the 1st appear here."
          />
        }
        renderItem={({ item }) => (
          <Card>
            <View style={styles.rowBetween}>
              <View>
                <Text style={[styles.title, { color: colors.text }]}>{formatMonthLabel(item.billingMonth)}</Text>
                <Text style={[styles.sub, { color: colors.textMuted }]}>{item.billNumber} · Due {formatDate(item.dueDate)}</Text>
              </View>
              <Badge status={item.status} />
            </View>
            <View style={styles.rowBetween}>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>
                Rent {formatINR(item.baseRent)} · Elec {formatINR(item.electricity?.amount || 0)} ({item.electricity?.units || 0}u) · Water {formatINR(item.water?.amount || 0)}
              </Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={[styles.total, { color: colors.text }]}>{formatINR(item.totalAmount)}</Text>
              <Text style={[styles.sub, { color: item.balanceDue > 0 ? colors.dangerText : colors.successText, fontWeight: '700' }]}>
                {item.balanceDue > 0 ? `Due: ${formatINR(item.balanceDue)}` : 'Paid in Full'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {item.balanceDue > 0 && item.status !== 'Paid' && item.status !== 'Waived' ? (
                <Button title="Pay & Upload Proof" size="sm" icon="cloud-upload-outline" onPress={() => openPay(item)} style={{ flex: 1 }} />
              ) : null}
              {item.paidAmount > 0 ? (
                <Button title="PDF Receipt" size="sm" variant="secondary" icon="download-outline" onPress={() => downloadReceipt(item)} style={{ flex: 1 }} />
              ) : null}
            </View>
          </Card>
        )}
      />

      <Modal visible={Boolean(payBill)} animationType="slide" transparent onRequestClose={() => setPayBill(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>
              Submit UPI Payment Proof
            </Text>
            {paymentInfo?.upiId ? (
              <View style={[styles.upiBanner, { backgroundColor: colors.accentSoft }]}>
                <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: '600' }}>
                  Pay to UPI ID: {paymentInfo.upiId} ({paymentInfo.upiPayeeName})
                </Text>
              </View>
            ) : null}
            <Input label="Amount Paid (₹)" keyboardType="numeric" value={amount} onChangeText={setAmount} />
            <Input label="UTR / Transaction ID" autoCapitalize="characters" placeholder="e.g. 435219876543" value={utr} onChangeText={setUtr} />
            <Button
              title={photo ? 'Screenshot Selected ✓' : 'Attach Payment Screenshot'}
              variant="secondary"
              icon="image-outline"
              size="sm"
              onPress={pickScreenshot}
            />
            {photo?.uri ? <Image source={{ uri: photo.uri }} style={styles.previewImg} /> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <Button title="Cancel" variant="secondary" onPress={() => setPayBill(null)} style={{ flex: 1 }} />
              <Button title="Submit Proof" onPress={submitProof} loading={submitting} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15.5, fontWeight: '700' },
  sub: { fontSize: 12 },
  total: { fontSize: 20, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '800' },
  upiBanner: { padding: 10, borderRadius: 10 },
  previewImg: { width: '100%', height: 120, borderRadius: 10, resizeMode: 'cover' },
});
