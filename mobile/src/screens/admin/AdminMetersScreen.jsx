import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../../lib/api';
import { useTheme } from '../../context/ThemeContext';
import { formatINR, getCurrentMonthKey } from '../../lib/format';
import { Button, Card, Input, LoadingView } from '../../components/UI';

export default function AdminMetersScreen({ navigation }) {
  const { colors } = useTheme();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [utilityType, setUtilityType] = useState('electricity');
  const [prevReading, setPrevReading] = useState('0');
  const [currReading, setCurrReading] = useState('');
  const [rate, setRate] = useState('8');
  const [saving, setSaving] = useState(false);

  const loadLatest = useCallback(async (room, type) => {
    try {
      const res = await api.get(`/api/meters/latest/${room._id}`);
      const info = res.data?.[type];
      if (info) {
        setPrevReading(String(info.previousReading));
        setRate(String(info.ratePerUnit));
        setCurrReading(String(info.previousReading));
      }
    } catch {
      // Ignore
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      api.get('/api/rooms')
        .then((res) => {
          const list = res.data || [];
          setRooms(list);
          if (list[0]) {
            setSelectedRoom(list[0]);
            loadLatest(list[0], 'electricity');
          }
        })
        .catch((err) => Alert.alert('Error', err.message))
        .finally(() => setLoading(false));
    }, [loadLatest])
  );

  const pickRoom = (room) => {
    setSelectedRoom(room);
    loadLatest(room, utilityType);
  };

  const pickType = (type) => {
    setUtilityType(type);
    if (selectedRoom) loadLatest(selectedRoom, type);
  };

  const units = Math.max(0, Number(currReading || 0) - Number(prevReading || 0));
  const total = units * Number(rate || 0);

  const submit = async () => {
    if (!selectedRoom) return;
    setSaving(true);
    try {
      const res = await api.post('/api/meters', {
        roomId: selectedRoom._id,
        utilityType,
        previousReading: Number(prevReading),
        currentReading: Number(currReading),
        ratePerUnit: Number(rate),
        billingMonth: getCurrentMonthKey(),
      });
      Alert.alert('Saved', res.message);
      navigation.goBack();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingView label="Loading rooms..." />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Card>
        <Text style={[styles.heading, { color: colors.text }]}>1. Select Room / Unit</Text>
        <View style={styles.chipWrap}>
          {rooms.map((r) => {
            const active = selectedRoom?._id === r._id;
            return (
              <TouchableOpacity
                key={r._id}
                onPress={() => pickRoom(r)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.accent : colors.surfaceAlt,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text style={{ color: active ? '#fff' : colors.text, fontWeight: '700', fontSize: 12.5 }}>
                  {r.building?.code} {r.roomNumber}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={[styles.heading, { color: colors.text }]}>2. Utility &amp; Readings</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title="Electricity"
            size="sm"
            variant={utilityType === 'electricity' ? 'primary' : 'secondary'}
            onPress={() => pickType('electricity')}
            style={{ flex: 1 }}
          />
          <Button
            title="Water"
            size="sm"
            variant={utilityType === 'water' ? 'primary' : 'secondary'}
            onPress={() => pickType('water')}
            style={{ flex: 1 }}
          />
        </View>
        <Input label="Previous Reading" keyboardType="numeric" value={prevReading} onChangeText={setPrevReading} />
        <Input label="Current Reading" keyboardType="numeric" value={currReading} onChangeText={setCurrReading} />
        <Input label="Rate per Unit (₹)" keyboardType="numeric" value={rate} onChangeText={setRate} />

        <View style={[styles.preview, { backgroundColor: colors.accentSoft }]}>
          <Text style={{ color: colors.accentText, fontWeight: '600' }}>
            {units.toFixed(1)} units × ₹{rate}
          </Text>
          <Text style={{ color: colors.accentText, fontSize: 20, fontWeight: '800' }}>
            {formatINR(total, { decimals: true })}
          </Text>
        </View>

        <Button title="Save Meter Reading" onPress={submit} loading={saving} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 14.5, fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  preview: {
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
