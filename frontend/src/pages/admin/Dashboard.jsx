import { useState, useEffect } from 'react';
import { Shield, Users, Map, Trash2, RefreshCw, Zap, Search, Radio, Database, Home } from 'lucide-react';
import axios from 'axios';

export default function AdminDashboard() {
  const [farms, setFarms] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchFarm, setSearchFarm] = useState('');
  const [searchUser, setSearchUser] = useState('');
  const [tab, setTab] = useState('farms'); // 'farms' | 'users'

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [farmsRes, usersRes] = await Promise.all([
        axios.get('/api/admin/farms', { headers }),
        axios.get('/api/admin/users', { headers })
      ]);
      setFarms(farmsRes.data);
      setUsers(usersRes.data);
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'No se pudieron cargar los datos de administración.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleDeleteFarm = async (farmId, farmName) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar permanentemente la finca "${farmName}"? Se borrará todo su historial, alertas, sensores y actividades de forma irreversible.`)) return;
    try {
      await axios.delete(`/api/admin/farms/${farmId}`, { headers });
      if (window.showToast) window.showToast('Éxito', `Finca "${farmName}" eliminada correctamente.`);
      fetchData();
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'No se pudo eliminar la finca.');
    }
  };

  const handleDeleteUser = async (userId, userName) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar al usuario "${userName}"? Si es dueño, también se eliminarán todas sus fincas asociadas.`)) return;
    try {
      await axios.delete(`/api/admin/users/${userId}`, { headers });
      if (window.showToast) window.showToast('Éxito', `Usuario "${userName}" eliminado correctamente.`);
      fetchData();
    } catch (e) {
      if (window.showToast) window.showToast('Error', e.response?.data?.error || 'No se pudo eliminar al usuario.');
    }
  };

  const handleChangePlan = async (farmId, newPlan) => {
    try {
      await axios.put(`/api/admin/farms/${farmId}/plan`, { plan: newPlan }, { headers });
      if (window.showToast) window.showToast('Éxito', 'Plan de finca actualizado con éxito.');
      setFarms(farms.map(f => f.id === farmId ? { ...f, plan: newPlan } : f));
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'No se pudo actualizar el plan.');
    }
  };

  const filteredFarms = farms.filter(f => 
    f.name.toLowerCase().includes(searchFarm.toLowerCase()) ||
    (f.owner && f.owner.name.toLowerCase().includes(searchFarm.toLowerCase())) ||
    (f.owner && f.owner.email.toLowerCase().includes(searchFarm.toLowerCase()))
  );

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchUser.toLowerCase()) ||
    u.email.toLowerCase().includes(searchUser.toLowerCase()) ||
    u.role.toLowerCase().includes(searchUser.toLowerCase())
  );

  return (
    <div style={{ animation: 'fadeIn 0.4s ease-out' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield size={28} style={{ color: 'var(--primary)' }} /> Consola de Administración Global
          </h2>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.4rem' }}>
            Gestión completa de fincas, planes de suscripción y usuarios del sistema Brotify.
          </p>
        </div>
        <button onClick={fetchData} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.25rem' }}>
          <RefreshCw size={16} /> Recargar Datos
        </button>
      </div>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{ padding: '0.75rem', background: 'rgba(16, 185, 129, 0.12)', borderRadius: 'var(--radius-md)', color: 'var(--primary)' }}>
            <Map size={24} />
          </div>
          <div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '600' }}>Fincas Totales</p>
            <h3 style={{ fontSize: '1.75rem', fontWeight: '700', marginTop: '0.2rem' }}>{farms.length}</h3>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{ padding: '0.75rem', background: 'rgba(59, 130, 246, 0.12)', borderRadius: 'var(--radius-md)', color: '#3b82f6' }}>
            <Users size={24} />
          </div>
          <div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '600' }}>Usuarios Registrados</p>
            <h3 style={{ fontSize: '1.75rem', fontWeight: '700', marginTop: '0.2rem' }}>{users.length}</h3>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
          <div style={{ padding: '0.75rem', background: 'rgba(245, 158, 11, 0.12)', borderRadius: 'var(--radius-md)', color: '#f59e0b' }}>
            <Zap size={24} />
          </div>
          <div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '600' }}>Planes Productores</p>
            <h3 style={{ fontSize: '1.75rem', fontWeight: '700', marginTop: '0.2rem' }}>
              {farms.filter(f => f.plan === 'Productor').length}
            </h3>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '2px solid var(--border)', marginBottom: '2rem' }}>
        <button
          onClick={() => setTab('farms')}
          style={{
            padding: '1rem 2rem', fontWeight: '700', background: 'none', border: 'none', cursor: 'pointer',
            borderBottom: tab === 'farms' ? '2.5px solid var(--primary)' : '2.5px solid transparent',
            color: tab === 'farms' ? 'var(--primary)' : 'var(--text-muted)',
            marginBottom: '-2px', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.95rem'
          }}
        >
          <Map size={18} /> Fincas ({farms.length})
        </button>
        <button
          onClick={() => setTab('users')}
          style={{
            padding: '1rem 2rem', fontWeight: '700', background: 'none', border: 'none', cursor: 'pointer',
            borderBottom: tab === 'users' ? '2.5px solid var(--primary)' : '2.5px solid transparent',
            color: tab === 'users' ? 'var(--primary)' : 'var(--text-muted)',
            marginBottom: '-2px', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.95rem'
          }}
        >
          <Users size={18} /> Usuarios ({users.length})
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px', gap: '0.5rem', color: 'var(--text-muted)' }}>
          <RefreshCw size={24} className="animate-spin" /> Cargando datos...
        </div>
      ) : (
        <div>
          {tab === 'farms' && (
            <div>
              {/* Search */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'var(--surface)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', marginBottom: '1.5rem', maxWidth: '400px' }}>
                <Search size={18} style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Buscar finca por nombre o dueño..."
                  value={searchFarm}
                  onChange={(e) => setSearchFarm(e.target.value)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-main)', width: '100%', outline: 'none', fontSize: '0.9rem' }}
                />
              </div>

              {/* Farms List */}
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {filteredFarms.length === 0 ? (
                  <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>No se encontraron fincas.</div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>Finca</th>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>Dueño</th>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>Plan Actual</th>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>Estadísticas</th>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)', textAlign: 'right' }}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredFarms.map(f => (
                          <tr key={f.id} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.01)'} onMouseLeave={(e) => e.currentTarget.style.background = 'none'}>
                            <td style={{ padding: '1.25rem 1.5rem' }}>
                              <div style={{ fontWeight: '700', color: 'var(--text-main)' }}>{f.name}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>ID: {f.id}</div>
                            </td>
                            <td style={{ padding: '1.25rem 1.5rem' }}>
                              {f.owner ? (
                                <div>
                                  <div style={{ fontWeight: '600', color: 'var(--text-main)' }}>{f.owner.name}</div>
                                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{f.owner.email}</div>
                                </div>
                              ) : (
                                <span style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>Sin dueño</span>
                              )}
                            </td>
                            <td style={{ padding: '1.25rem 1.5rem' }}>
                              <select
                                value={f.plan}
                                onChange={(e) => handleChangePlan(f.id, e.target.value)}
                                style={{
                                  padding: '0.4rem 0.8rem', borderRadius: 'var(--radius-md)', background: 'var(--background)',
                                  color: 'var(--text-main)', border: '1px solid var(--border)', fontWeight: '600', fontSize: '0.85rem', outline: 'none'
                                }}
                              >
                                <option value="Cultivo">Cultivo (Demo)</option>
                                <option value="Cafetal">Cafetal</option>
                                <option value="Productor">Productor</option>
                              </select>
                            </td>
                            <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.85rem' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <Radio size={14} style={{ opacity: 0.7 }} />
                                  <span><strong>{f._count.sensors}</strong> sensores</span>
                                </span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <Users size={14} style={{ opacity: 0.7 }} />
                                  <span><strong>{f._count.workers}</strong> trabajadores</span>
                                </span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                  <Database size={14} style={{ opacity: 0.7 }} />
                                  <span><strong>{f._count.environmentalData}</strong> lecturas IoT</span>
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                              <button
                                onClick={() => handleDeleteFarm(f.id, f.name)}
                                style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem',
                                  background: 'rgba(239,68,68,0.1)', color: 'var(--danger)', border: '1px solid var(--danger)',
                                  borderRadius: 'var(--radius-md)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600', transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--danger)'; e.currentTarget.style.color = '#fff'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.color = 'var(--danger)'; }}
                              >
                                <Trash2 size={14} /> Eliminar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div>
              {/* Search */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'var(--surface)', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', marginBottom: '1.5rem', maxWidth: '400px' }}>
                <Search size={18} style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Buscar usuario por nombre, email..."
                  value={searchUser}
                  onChange={(e) => setSearchUser(e.target.value)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-main)', width: '100%', outline: 'none', fontSize: '0.9rem' }}
                />
              </div>

              {/* Users List */}
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {filteredUsers.length === 0 ? (
                  <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>No se encontraron usuarios.</div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>Usuario</th>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>Rol</th>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>Finca Vinculada</th>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)' }}>Fecha Registro</th>
                          <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)', textAlign: 'right' }}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.map(u => (
                          <tr key={u.id} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.01)'} onMouseLeave={(e) => e.currentTarget.style.background = 'none'}>
                            <td style={{ padding: '1.25rem 1.5rem' }}>
                              <div style={{ fontWeight: '700', color: 'var(--text-main)' }}>{u.name}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>{u.email}</div>
                            </td>
                            <td style={{ padding: '1.25rem 1.5rem' }}>
                              <span style={{
                                padding: '0.25rem 0.6rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: '700',
                                background: u.role === 'ADMIN' ? 'rgba(59, 130, 246, 0.15)' : u.role === 'OWNER' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(148, 163, 184, 0.15)',
                                color: u.role === 'ADMIN' ? '#3b82f6' : u.role === 'OWNER' ? 'var(--primary)' : '#94a3b8'
                              }}>
                                {u.role === 'ADMIN' ? 'Administrador' : u.role === 'OWNER' ? 'Dueño' : 'Trabajador'}
                              </span>
                            </td>
                            <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.85rem' }}>
                              {u.role === 'ADMIN' ? (
                                <span style={{ color: 'var(--text-muted)' }}>Plataforma Completa</span>
                              ) : u.role === 'OWNER' ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                  {u.farmsOwned && u.farmsOwned.length > 0 ? (
                                    u.farmsOwned.map(fo => (
                                      <div key={fo.id} style={{ fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                        <Home size={14} style={{ opacity: 0.7 }} />
                                        <span>{fo.name}</span>
                                      </div>
                                    ))
                                  ) : (
                                    <span style={{ color: 'var(--text-muted)' }}>Ninguna</span>
                                  )}
                                </div>
                              ) : (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                  {u.farmWorker ? (
                                    <>
                                      <Home size={14} style={{ opacity: 0.7 }} />
                                      <span>{u.farmWorker.name}</span>
                                    </>
                                  ) : (
                                    <span style={{ color: 'var(--text-muted)' }}>Sin finca</span>
                                  )}
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                              {new Date(u.createdAt).toLocaleDateString('es-CO')}
                            </td>
                            <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                              {u.role !== 'ADMIN' && (
                                <button
                                  onClick={() => handleDeleteUser(u.id, u.name)}
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 0.9rem',
                                    background: 'rgba(239,68,68,0.1)', color: 'var(--danger)', border: '1px solid var(--danger)',
                                    borderRadius: 'var(--radius-md)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600', transition: 'all 0.2s'
                                  }}
                                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--danger)'; e.currentTarget.style.color = '#fff'; }}
                                  onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.color = 'var(--danger)'; }}
                                >
                                  <Trash2 size={14} /> Eliminar
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
