import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatDateTime } from '../lib/format';
import { Badge, Button, Card, EmptyView, Input, LoadingView } from '../components/UI';

export default function NoticesScreen() {
  const { isAdmin } = useAuth();
  const { colors } = useTheme();
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState('Normal');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get('/api/notices');
      setNotices(res.data || []);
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

  const postNotice = async () => {
    if (!title.trim() || !body.trim()) {
      Alert.alert('Required', 'Please enter notice title and message.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post('/api/notices', {
        title: title.trim(),
        body: body.trim(),
        priority,
        category: 'General',
        sendPush: true,
      });
      Alert.alert('Published', res.message);
      setTitle('');
      setBody('');
      setModalOpen(false);
      load();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading && !refreshing) return <LoadingView label="Loading notice board..." />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {isAdmin ? (
        <View style={styles.topAction}>
          <Button title="Post & Broadcast Notice" icon="megaphone-outline" onPress={() => setModalOpen(true)} />
        </View>
      ) : null}

      <FlatList
        data={notices}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
        ListEmptyComponent={
          <EmptyView
            icon="megaphone-outline"
            title="No notices yet"
            subtitle="Building announcements and maintenance schedules appear here."
          />
        }
        renderItem={({ item }) => (
          <Card
            style={
              item.priority === 'Urgent'
                ? { borderLeftWidth: 4, borderLeftColor: colors.danger }
                : item.isPinned
                  ? { borderLeftWidth: 4, borderLeftColor: colors.accent }
                  : null
            }
          >
            <View style={styles.row}>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {item.isPinned ? <Badge label="Pinned" tone="accent" /> : null}
                <Badge status={item.priority} />
                <Badge label={item.category} tone="neutral" />
              </View>
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>{item.body}</Text>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {item.building ? item.building.name : 'All Buildings'} · {formatDateTime(item.createdAt)}
            </Text>
          </Card>
        )}
      />

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Post Notice</Text>
            <Input label="Title" placeholder="e.g. Water supply shutoff" value={title} onChangeText={setTitle} />
            <Input label="Message" multiline placeholder="Details and timings..." value={body} onChangeText={setBody} />
            <View style={styles.priorityRow}>
              {['Normal', 'Important', 'Urgent'].map((p) => (
                <Button
                  key={p}
                  title={p}
                  size="sm"
                  variant={priority === p ? 'primary' : 'secondary'}
                  onPress={() => setPriority(p)}
                  style={{ flex: 1 }}
                />
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <Button title="Cancel" variant="secondary" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <Button title="Publish" onPress={postNotice} loading={saving} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topAction: { paddingHorizontal: 16, paddingTop: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700' },
  body: { fontSize: 13.5, lineHeight: 20 },
  meta: { fontSize: 11.5 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  priorityRow: { flexDirection: 'row', gap: 8 },
});
