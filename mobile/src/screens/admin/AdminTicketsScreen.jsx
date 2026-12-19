import React, { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../../lib/api';
import { useTheme } from '../../context/ThemeContext';
import { formatDateTime } from '../../lib/format';
import { Badge, Button, Card, EmptyView, LoadingView } from '../../components/UI';

export default function AdminTicketsScreen() {
  const { colors } = useTheme();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get('/api/tickets', { limit: 50 });
      setTickets(res.data || []);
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

  const updateStatus = async (ticket, status) => {
    try {
      const res = await api.patch(`/api/tickets/${ticket._id}/status`, { status });
      Alert.alert('Updated', res.message);
      load(true);
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  if (loading && !refreshing) return <LoadingView label="Loading tickets..." />;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      data={tickets}
      keyExtractor={(item) => item._id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
      ListEmptyComponent={
        <EmptyView
          icon="construct-outline"
          title="No maintenance tickets"
          subtitle="All resident units are in great shape!"
        />
      }
      renderItem={({ item }) => (
        <Card>
          <View style={styles.row}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Badge label={item.category} tone="neutral" />
              <Badge status={item.priority} />
            </View>
            <Badge status={item.status} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
          <Text style={[styles.desc, { color: colors.textSecondary }]}>{item.description}</Text>
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            Unit {item.room?.roomNumber} · {item.user?.name} · {formatDateTime(item.createdAt)}
          </Text>
          {item.status !== 'Resolved' ? (
            <View style={styles.btnRow}>
              {item.status === 'Open' ? (
                <Button
                  title="Mark In Progress"
                  size="sm"
                  variant="secondary"
                  onPress={() => updateStatus(item, 'In Progress')}
                  style={{ flex: 1 }}
                />
              ) : null}
              <Button
                title="Mark Resolved"
                size="sm"
                variant="success"
                onPress={() => updateStatus(item, 'Resolved')}
                style={{ flex: 1 }}
              />
            </View>
          ) : null}
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15.5, fontWeight: '700' },
  desc: { fontSize: 13.5, lineHeight: 19 },
  meta: { fontSize: 11.5 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
});
