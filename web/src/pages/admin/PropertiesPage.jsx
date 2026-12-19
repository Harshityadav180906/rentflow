import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { ROOM_STATUSES, ROOM_TYPES } from '../../lib/constants';
import { formatINR } from '../../lib/format';
import Modal from '../../components/Modal';
import Badge from '../../components/Badge';
import { EmptyState, LoadingState } from '../../components/EmptyState';
import { IconBuilding, IconEdit, IconPlus, IconTrash } from '../../components/Icons';

const BUILDING_INIT = {
  name: '',
  code: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  electricityRatePerUnit: 8,
  waterRatePerUnit: 40,
  defaultDueDay: 5,
};

const FLOOR_INIT = { floorNumber: 1, label: '1st Floor', notes: '' };

const ROOM_INIT = {
  floor: '',
  roomNumber: '',
  type: '1BHK',
  areaSqFt: 550,
  baseRent: 12000,
  securityDeposit: 30000,
  status: 'Vacant',
  electricityMeterId: '',
  waterMeterId: '',
  lastElectricityReading: 0,
  lastWaterReading: 0,
};

export default function PropertiesPage() {
  const toast = useToast();
  const [buildings, setBuildings] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  const [bldgModal, setBldgModal] = useState(false);
  const [bldgForm, setBldgForm] = useState(BUILDING_INIT);
  const [floorModal, setFloorModal] = useState(false);
  const [floorForm, setFloorForm] = useState(FLOOR_INIT);
  const [roomModal, setRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState(ROOM_INIT);

  const loadDetail = useCallback(async (id) => {
    if (!id) { setSelectedDetail(null); return; }
    setDetailLoading(true);
    try {
      const res = await api.get(`/api/buildings/${id}`);
      setSelectedDetail(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDetailLoading(false);
    }
  }, [toast]);

  const loadBuildings = useCallback(async (keepId = null) => {
    setLoading(true);
    try {
      const res = await api.get('/api/buildings');
      const list = res.data || [];
      setBuildings(list);
      const nextId = keepId || selectedId || list[0]?._id || '';
      setSelectedId(nextId);
      if (nextId) await loadDetail(nextId);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId, loadDetail, toast]);

  useEffect(() => {
    loadBuildings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectBuilding = (id) => {
    setSelectedId(id);
    loadDetail(id);
  };

  const submitBuilding = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/api/buildings', bldgForm);
      toast.success(res.message);
      setBldgModal(false);
      setBldgForm(BUILDING_INIT);
      loadBuildings(res.data._id);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const submitFloor = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/api/buildings/${selectedId}/floors`, floorForm);
      toast.success('Floor added.');
      setFloorModal(false);
      setFloorForm(FLOOR_INIT);
      loadBuildings(selectedId);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openAddRoom = (floorId = '') => {
    setEditingRoom(null);
    setRoomForm({
      ...ROOM_INIT,
      floor: floorId || selectedDetail?.floors?.[0]?._id || '',
    });
    setRoomModal(true);
  };

  const openEditRoom = (room) => {
    setEditingRoom(room);
    setRoomForm({
      floor: room.floor,
      roomNumber: room.roomNumber,
      type: room.type,
      areaSqFt: room.areaSqFt || 0,
      baseRent: room.baseRent,
      securityDeposit: room.securityDeposit || 0,
      status: room.status,
      electricityMeterId: room.electricityMeterId || '',
      waterMeterId: room.waterMeterId || '',
      lastElectricityReading: room.lastElectricityReading || 0,
      lastWaterReading: room.lastWaterReading || 0,
    });
    setRoomModal(true);
  };

  const submitRoom = async (e) => {
    e.preventDefault();
    try {
      if (editingRoom) {
        await api.patch(`/api/rooms/${editingRoom._id}`, { ...roomForm, building: selectedId });
        toast.success('Room updated.');
      } else {
        await api.post('/api/rooms', { ...roomForm, building: selectedId });
        toast.success('Room created.');
      }
      setRoomModal(false);
      loadBuildings(selectedId);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deleteRoom = async (roomId) => {
    if (!window.confirm('Delete this vacant room?')) return;
    try {
      await api.delete(`/api/rooms/${roomId}`);
      toast.success('Room deleted.');
      loadBuildings(selectedId);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Properties &amp; Units</h1>
          <p className="page-subtitle">Manage buildings, floors, flats/rooms, smart meter IDs, and occupancy status.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setBldgModal(true)}>
            <IconPlus size={16} /> Add Building
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading properties..." />
      ) : buildings.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconBuilding size={26} />}
            title="No buildings added yet"
            description="Create your first building, then add floors and rooms/flats to assign tenants."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setBldgModal(true)}>
                <IconPlus size={16} /> Add Building
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="building-grid">
            {buildings.map((b) => (
              <div
                key={b._id}
                className={`building-card${b._id === selectedId ? ' selected' : ''}`}
                onClick={() => handleSelectBuilding(b._id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleSelectBuilding(b._id); }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold" style={{ fontSize: 16 }}>{b.name}</div>
                    <div className="text-xs muted">{b.address}{b.city ? `, ${b.city}` : ''}</div>
                  </div>
                  <Badge tone="accent">{b.code}</Badge>
                </div>
                <div className="flex gap-2 wrap">
                  <Badge tone="success">{b.roomStats?.Occupied || 0} Occupied</Badge>
                  <Badge tone="info">{b.roomStats?.Vacant || 0} Vacant</Badge>
                  {(b.roomStats?.Maintenance || 0) > 0 ? (
                    <Badge tone="warning">{b.roomStats.Maintenance} Maintenance</Badge>
                  ) : null}
                </div>
                <div className="text-xs muted">
                  Elec: ₹{b.electricityRatePerUnit}/u · Water: ₹{b.waterRatePerUnit}/u · Due Day: {b.defaultDueDay}
                </div>
              </div>
            ))}
          </div>

          {selectedDetail ? (
            <div className="card mt-6">
              <div className="card-header">
                <div>
                  <div className="card-title">{selectedDetail.name} — Floors &amp; Units</div>
                  <div className="card-subtitle">
                    {selectedDetail.address} · {selectedDetail.floors?.length || 0} floor(s)
                  </div>
                </div>
                <div className="flex gap-2 wrap">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFloorModal(true)}>
                    <IconPlus size={14} /> Add Floor
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!selectedDetail.floors?.length}
                    onClick={() => openAddRoom()}
                  >
                    <IconPlus size={14} /> Add Room
                  </button>
                </div>
              </div>

              <div className="card-body flex-col gap-6">
                {detailLoading ? (
                  <LoadingState label="Loading floors & rooms..." />
                ) : !selectedDetail.floors?.length ? (
                  <EmptyState
                    title="No floors added yet"
                    description="Add at least one floor before adding rooms or flats."
                    action={
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFloorModal(true)}>
                        <IconPlus size={14} /> Add Floor
                      </button>
                    }
                  />
                ) : (
                  selectedDetail.floors.map((floor) => (
                    <div key={floor._id}>
                      <div className="flex items-center justify-between mb-2">
                        <h3 style={{ fontSize: 14.5, fontWeight: 700 }}>
                          {floor.label} <span className="muted text-xs">(Floor {floor.floorNumber})</span>
                        </h3>
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => openAddRoom(floor._id)}>
                          <IconPlus size={13} /> Add Unit
                        </button>
                      </div>
                      {!floor.rooms?.length ? (
                        <p className="text-sm muted">No rooms on this floor yet.</p>
                      ) : (
                        <div className="room-grid">
                          {floor.rooms.map((room) => (
                            <div key={room._id} className={`room-tile ${room.status.toLowerCase()}`}>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold" style={{ fontSize: 15 }}>Unit {room.roomNumber}</span>
                                <Badge status={room.status} />
                              </div>
                              <div className="text-xs muted">{room.type} · Base {formatINR(room.baseRent)}/mo</div>
                              {room.currentTenant?.user ? (
                                <div className="text-xs font-semibold">
                                  Tenant: {room.currentTenant.user.name}
                                </div>
                              ) : (
                                <div className="text-xs muted">No active tenant</div>
                              )}
                              {room.electricityMeterId || room.waterMeterId ? (
                                <div className="text-xs mono muted">
                                  {room.electricityMeterId ? `E:${room.electricityMeterId} ` : ''}
                                  {room.waterMeterId ? `W:${room.waterMeterId}` : ''}
                                </div>
                              ) : null}
                              <div className="flex gap-1 mt-2">
                                <button type="button" className="btn btn-secondary btn-xs" onClick={() => openEditRoom(room)}>
                                  <IconEdit size={12} /> Edit
                                </button>
                                {!room.currentTenant ? (
                                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => deleteRoom(room._id)}>
                                    <IconTrash size={12} />
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Add Building Modal */}
      <Modal
        open={bldgModal}
        onClose={() => setBldgModal(false)}
        title="Add New Building"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setBldgModal(false)}>Cancel</button>
            <button type="submit" form="bldg-form" className="btn btn-primary">Create Building</button>
          </>
        }
      >
        <form id="bldg-form" onSubmit={submitBuilding} className="form-grid">
          <div className="form-field">
            <label className="form-label">Building Name</label>
            <input className="input" required value={bldgForm.name} onChange={(e) => setBldgForm({ ...bldgForm, name: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Short Code</label>
            <input className="input" required placeholder="SRH" value={bldgForm.code} onChange={(e) => setBldgForm({ ...bldgForm, code: e.target.value.toUpperCase() })} />
          </div>
          <div className="form-field full">
            <label className="form-label">Address</label>
            <input className="input" required value={bldgForm.address} onChange={(e) => setBldgForm({ ...bldgForm, address: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">City</label>
            <input className="input" value={bldgForm.city} onChange={(e) => setBldgForm({ ...bldgForm, city: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">State</label>
            <input className="input" value={bldgForm.state} onChange={(e) => setBldgForm({ ...bldgForm, state: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Electricity Rate (₹/unit)</label>
            <input type="number" step="0.5" min="0" className="input" value={bldgForm.electricityRatePerUnit} onChange={(e) => setBldgForm({ ...bldgForm, electricityRatePerUnit: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Water Rate (₹/unit)</label>
            <input type="number" step="0.5" min="0" className="input" value={bldgForm.waterRatePerUnit} onChange={(e) => setBldgForm({ ...bldgForm, waterRatePerUnit: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Default Due Day (1-28)</label>
            <input type="number" min="1" max="28" className="input" value={bldgForm.defaultDueDay} onChange={(e) => setBldgForm({ ...bldgForm, defaultDueDay: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Pincode</label>
            <input className="input" value={bldgForm.pincode} onChange={(e) => setBldgForm({ ...bldgForm, pincode: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Add Floor Modal */}
      <Modal
        open={floorModal}
        onClose={() => setFloorModal(false)}
        title="Add Floor"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFloorModal(false)}>Cancel</button>
            <button type="submit" form="floor-form" className="btn btn-primary">Add Floor</button>
          </>
        }
      >
        <form id="floor-form" onSubmit={submitFloor} className="form-grid">
          <div className="form-field">
            <label className="form-label">Floor Number</label>
            <input type="number" className="input" required value={floorForm.floorNumber} onChange={(e) => setFloorForm({ ...floorForm, floorNumber: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Display Label</label>
            <input className="input" required placeholder="e.g. Ground Floor, 1st Floor" value={floorForm.label} onChange={(e) => setFloorForm({ ...floorForm, label: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Add/Edit Room Modal */}
      <Modal
        open={roomModal}
        onClose={() => setRoomModal(false)}
        title={editingRoom ? `Edit Room ${editingRoom.roomNumber}` : 'Add Room / Flat'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setRoomModal(false)}>Cancel</button>
            <button type="submit" form="room-form" className="btn btn-primary">{editingRoom ? 'Save Changes' : 'Create Room'}</button>
          </>
        }
      >
        <form id="room-form" onSubmit={submitRoom} className="form-grid">
          <div className="form-field">
            <label className="form-label">Floor</label>
            <select className="select" required value={roomForm.floor} onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}>
              <option value="">Select floor...</option>
              {selectedDetail?.floors?.map((f) => <option key={f._id} value={f._id}>{f.label}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Room / Flat Number</label>
            <input className="input" required placeholder="101" value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value.toUpperCase() })} />
          </div>
          <div className="form-field">
            <label className="form-label">Type</label>
            <select className="select" value={roomForm.type} onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value })}>
              {ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Status</label>
            <select className="select" value={roomForm.status} onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}>
              {ROOM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Base Rent (₹)</label>
            <input type="number" min="0" className="input" required value={roomForm.baseRent} onChange={(e) => setRoomForm({ ...roomForm, baseRent: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Security Deposit (₹)</label>
            <input type="number" min="0" className="input" value={roomForm.securityDeposit} onChange={(e) => setRoomForm({ ...roomForm, securityDeposit: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Electricity Meter ID (IoT)</label>
            <input className="input mono" placeholder="ELEC-SRH-101" value={roomForm.electricityMeterId} onChange={(e) => setRoomForm({ ...roomForm, electricityMeterId: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Water Meter ID (IoT)</label>
            <input className="input mono" placeholder="WTR-SRH-101" value={roomForm.waterMeterId} onChange={(e) => setRoomForm({ ...roomForm, waterMeterId: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Initial Electricity Reading</label>
            <input type="number" min="0" className="input" value={roomForm.lastElectricityReading} onChange={(e) => setRoomForm({ ...roomForm, lastElectricityReading: e.target.value })} />
          </div>
          <div className="form-field">
            <label className="form-label">Initial Water Reading</label>
            <input type="number" min="0" className="input" value={roomForm.lastWaterReading} onChange={(e) => setRoomForm({ ...roomForm, lastWaterReading: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
