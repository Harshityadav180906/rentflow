import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatDateTime } from '../lib/format';
import { Button, Card, EmptyView, LoadingView } from '../components/UI';

export default function NotificationsScreen() {
  const { setUnreadCount } = useAuth();
  const { colors } = useTheme();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get('/api/notifications', { limit: 50 });
      setItems(res.data || []);
      setUnreadCount(res.unreadCount || 0);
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

  const markRead = async (item) => {
    if (item.isRead) return;
    try {
      await api.patch(`/api/notifications/${item._id}/read`);
      setItems((prev) => prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/api/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  if (loading && !refreshing) return <LoadingView label="Loading alerts..." />;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.topRow}>
        <Text style={[styles.countText, { color: colors.textSecondary }]}>
          {items.filter((i) => !i.isRead).length} unread
        </Text>
        <Button title="Mark All Read" size="sm" variant="secondary" onPress={markAllRead} />
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
        ListEmptyComponent={
          <EmptyView
            icon="notifications-off-outline"
            title="All caught up!"
            subtitle="Rent reminders, payment approvals, ticket updates, and notices show up here."
          />
        }
        renderItem={({ item }) => (
          <TouchableOpacity activeOpacity={0.85} onPress={() => markRead(item)}>
            <Card style={!item.isRead ? { backgroundColor: colors.accentSoft, borderColor: colors.accent } : null}>
              <View style={styles.headerRow}>
                {!item.isRead ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
                <Text style={[styles.title, { color: colors.text, flex: 1 }]}>{item.title}</Text>
              </View>
              <Text style={[styles.body, { color: colors.textSecondary }]}>{item.body}</Text>
              <Text style={[styles.time, { color: colors.textMuted }]}>{formatDateTime(item.createdAt)}</Text>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  countText: { fontSize: 13, fontWeight: '600' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 14.5, fontWeight: '700' },
  body: { fontSize: 13, lineHeight: 19 },
  time: { fontSize: 11 },
});
