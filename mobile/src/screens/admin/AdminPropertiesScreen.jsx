import React, { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../../lib/api';
import { useTheme } from '../../context/ThemeContext';
import { formatINR } from '../../lib/format';
import { Badge, Card, EmptyView, LoadingView } from '../../components/UI';

export default function AdminPropertiesScreen() {
  const { colors } = useTheme();
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [bRes, rRes] = await Promise.all([api.get('/api/buildings'), api.get('/api/rooms')]);
      setBuildings(bRes.data || []);
      setRooms(rRes.data || []);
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

  if (loading && !refreshing) return <LoadingView label="Loading units..." />;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      data={rooms}
      keyExtractor={(item) => item._id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 4 }}>
          {buildings.map((b) => (
            <Card key={b._id} style={{ backgroundColor: colors.heroBg, borderColor: 'transparent' }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bName}>{b.name}</Text>
                  <Text style={styles.bAddr}>{b.address}</Text>
                </View>
                <Badge label={b.code} tone="accent" />
              </View>
              <View style={styles.badgeRow}>
                <Badge label={`${b.roomStats?.Occupied || 0} Occupied`} tone="success" />
                <Badge label={`${b.roomStats?.Vacant || 0} Vacant`} tone="info" />
                <Badge label={`${b.roomStats?.Maintenance || 0} Maint.`} tone="warning" />
              </View>
            </Card>
          ))}
        </View>
      }
      ListEmptyComponent={
        <EmptyView
          icon="business-outline"
          title="No rooms configured"
          subtitle="Add buildings, floors, and units from the RentFlow Web Admin Dashboard."
        />
      }
      renderItem={({ item }) => (
        <Card>
          <View style={styles.rowBetween}>
            <View>
              <Text style={[styles.roomTitle, { color: colors.text }]}>
                Unit {item.roomNumber} · {item.type}
              </Text>
              <Text style={[styles.roomSub, { color: colors.textSecondary }]}>
                {item.building?.name} · {item.floor?.label}
              </Text>
            </View>
            <Badge status={item.status} />
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.roomMeta, { color: colors.text }]}>
              Base Rent: {formatINR(item.baseRent)}/mo
            </Text>
            <Text style={[styles.roomSub, { color: colors.textMuted }]}>
              {item.currentTenant?.user?.name || 'No tenant'}
            </Text>
          </View>
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  bName: { color: '#fff', fontSize: 17, fontWeight: '800' },
  bAddr: { color: '#cbd5e1', fontSize: 12.5, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  roomTitle: { fontSize: 15, fontWeight: '700' },
  roomSub: { fontSize: 12.5 },
  roomMeta: { fontSize: 13.5, fontWeight: '600' },
});
