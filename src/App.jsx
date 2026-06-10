import { useState, useEffect } from 'react';
import { supabase } from './lib/supabaseClient';
import './index.css';


export default function App() {
  const [page, setPage] = useState('dashboard');
  const [barang, setBarang] = useState([]);
  const [transaksi, setTransaksi] = useState([]);
  const [loading, setLoading] = useState(false);
  const [txType, setTxType] = useState('masuk');
  const [txFilter, setTxFilter] = useState('all');

  // Modal states
  const [showTxModal, setShowTxModal] = useState(false);
  const [showBarangModal, setShowBarangModal] = useState(false);
  const [txForm, setTxForm] = useState({ barang_id: '', jumlah: '', catatan: '' });
  const [barangForm, setBarangForm] = useState({ nama: '', kategori: 'Diagnostik', satuan: 'pcs', stok: '', min_stok: '5' });

  // Fetch barang
  useEffect(() => {
    loadBarang();
    loadTransaksi();
  }, []);

  async function loadBarang() {
    setLoading(true);
    const { data, error } = await supabase.from('barang').select('*').order('created_at', { ascending: false });
    if (!error) setBarang(data || []);
    setLoading(false);
  }

  async function loadTransaksi() {
    const { data, error } = await supabase.from('transaksi').select('*').order('created_at', { ascending: false });
    if (!error) setTransaksi(data || []);
  }

  // Tambah barang
  async function handleTambahBarang(e) {
    e.preventDefault();
    if (!barangForm.nama.trim()) { alert('Nama barang tidak boleh kosong!'); return; }
    
    const { error } = await supabase.from('barang').insert([{
      nama: barangForm.nama,
      kategori: barangForm.kategori,
      satuan: barangForm.satuan,
      stok: parseInt(barangForm.stok) || 0,
      min_stok: parseInt(barangForm.min_stok) || 5,
    }]);

    if (!error) {
      setBarangForm({ nama: '', kategori: 'Diagnostik', satuan: 'pcs', stok: '', min_stok: '5' });
      setShowBarangModal(false);
      loadBarang();
    } else {
      alert('Error: ' + error.message);
    }
  }

  // Catat transaksi
  async function handleTranaksi(e) {
    e.preventDefault();
    if (!txForm.barang_id || !txForm.jumlah) { alert('Pilih barang dan masukkan jumlah!'); return; }
    
    const item = barang.find(b => b.id === txForm.barang_id);
    const jumlah = parseInt(txForm.jumlah);

    // Cek stok untuk keluar
    if (txType === 'keluar' && item.stok < jumlah) {
      alert('Stok tidak cukup! Tersedia: ' + item.stok + ' ' + item.satuan);
      return;
    }

    // Update stok
    const newStok = txType === 'masuk' ? item.stok + jumlah : item.stok - jumlah;
    await supabase.from('barang').update({ stok: newStok }).eq('id', txForm.barang_id);

    // Insert transaksi
    await supabase.from('transaksi').insert([{
      barang_id: txForm.barang_id,
      nama_barang: item.nama,
      tipe: txType,
      jumlah: jumlah,
      catatan: txForm.catatan || null,
    }]);

    setTxForm({ barang_id: '', jumlah: '', catatan: '' });
    setShowTxModal(false);
    loadBarang();
    loadTransaksi();
  }

  // Stats
  const statTotal = barang.length;
  const statOk = barang.filter(b => b.stok >= b.min_stok).length;
  const statLow = barang.filter(b => b.stok < b.min_stok && b.stok > 0).length;
  const statOut = barang.filter(b => b.stok === 0).length;

  // Filter barang bermasalah
  const badBarang = barang.filter(b => b.stok < b.min_stok);

  // Filter transaksi
  const filteredTx = txFilter === 'all' ? transaksi : transaksi.filter(t => t.tipe === txFilter);

  return (
    <div className="app">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-icon">🏥</div>
          <div>
            <div className="logo-name">MediStok</div>
            <div className="logo-sub">Stok Alat Kesehatan</div>
          </div>
        </div>
        <nav>
          <div className="nav-item" onClick={() => setPage('dashboard')} style={{background: page === 'dashboard' ? 'var(--accent-light)' : '', color: page === 'dashboard' ? 'var(--accent)' : ''}}>
            📊 Dashboard
          </div>
          <div className="nav-item" onClick={() => setPage('stok')} style={{background: page === 'stok' ? 'var(--accent-light)' : '', color: page === 'stok' ? 'var(--accent)' : ''}}>
            📦 Stok Barang
          </div>
          <div className="nav-item" onClick={() => setPage('riwayat')} style={{background: page === 'riwayat' ? 'var(--accent-light)' : '', color: page === 'riwayat' ? 'var(--accent)' : ''}}>
            🔄 Riwayat
          </div>
        </nav>
      </aside>

      {/* MAIN */}
      <main className="main">
        {/* DASHBOARD */}
        {page === 'dashboard' && (
          <div>
            <div className="topbar">
              <div>
                <div className="page-title">Dashboard</div>
                <div className="page-sub">Ringkasan kondisi stok barang</div>
              </div>
              <button className="btn btn-primary" onClick={() => setShowTxModal(true)}>＋ Catat Transaksi</button>
            </div>

            {badBarang.length > 0 && (
              <div className="alert alert-warn">
                ⚠️ <b>{badBarang.length} barang</b> stoknya menipis atau habis — segera lakukan pembelian
              </div>
            )}

            <div className="stats">
              <div className="stat">
                <div className="stat-label">Total Jenis Barang</div>
                <div className="stat-value">{statTotal}</div>
                <div className="stat-meta">Terdaftar di sistem</div>
              </div>
              <div className="stat ok">
                <div className="stat-label">Stok Normal</div>
                <div className="stat-value">{statOk}</div>
                <div className="stat-meta">Di atas batas minimum</div>
              </div>
              <div className="stat danger">
                <div className="stat-label">Stok Menipis/Habis</div>
                <div className="stat-value">{statLow + statOut}</div>
                <div className="stat-meta">Perlu restock</div>
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div className="card-title">⚠️ Barang Perlu Restock</div>
                <button className="btn btn-outline btn-sm" onClick={() => setPage('stok')}>Lihat Semua →</button>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Nama Barang</th>
                    <th>Kategori</th>
                    <th>Stok</th>
                    <th>Min. Stok</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {badBarang.length === 0 ? (
                    <tr><td colSpan="5" style={{textAlign: 'center', color: 'var(--muted)', padding: '20px'}}>✅ Semua stok normal</td></tr>
                  ) : (
                    badBarang.map(b => (
                      <tr key={b.id}>
                        <td><b>{b.nama}</b></td>
                        <td><span className="badge b-cat">{b.kategori}</span></td>
                        <td><span className="num">{b.stok}</span> {b.satuan}</td>
                        <td><span className="num">{b.min_stok}</span></td>
                        <td>
                          {b.stok === 0 ? <span className="badge b-out">Habis</span> : <span className="badge b-low">Menipis</span>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* STOK BARANG */}
        {page === 'stok' && (
          <div>
            <div className="topbar">
              <div>
                <div className="page-title">Stok Barang</div>
                <div className="page-sub">Semua barang alat kesehatan</div>
              </div>
              <div style={{display: 'flex', gap: '9px'}}>
                <button className="btn btn-outline" onClick={() => setShowBarangModal(true)}>＋ Barang Baru</button>
                <button className="btn btn-primary" onClick={() => setShowTxModal(true)}>＋ Catat Transaksi</button>
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div className="card-title">Daftar Barang</div>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Nama Barang</th>
                    <th>Kategori</th>
                    <th>Satuan</th>
                    <th>Stok</th>
                    <th>Min. Stok</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {barang.length === 0 ? (
                    <tr><td colSpan="6" style={{textAlign: 'center', color: 'var(--muted)', padding: '20px'}}>Belum ada barang terdaftar</td></tr>
                  ) : (
                    barang.map(b => (
                      <tr key={b.id}>
                        <td><b>{b.nama}</b></td>
                        <td><span className="badge b-cat">{b.kategori}</span></td>
                        <td>{b.satuan}</td>
                        <td><span className="num">{b.stok}</span></td>
                        <td><span className="num">{b.min_stok}</span></td>
                        <td>
                          {b.stok === 0 ? <span className="badge b-out">Habis</span> : b.stok < b.min_stok ? <span className="badge b-low">Menipis</span> : <span className="badge b-ok">Normal</span>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* RIWAYAT */}
        {page === 'riwayat' && (
          <div>
            <div className="topbar">
              <div>
                <div className="page-title">Riwayat Transaksi</div>
                <div className="page-sub">Log semua stok masuk & keluar</div>
              </div>
              <button className="btn btn-primary" onClick={() => setShowTxModal(true)}>＋ Catat Transaksi</button>
            </div>

            <div className="card">
              <div className="card-head">
                <div className="card-title">Log Aktivitas</div>
              </div>
              <div className="tabs">
                <div className="tab" onClick={() => setTxFilter('all')} style={{borderBottomColor: txFilter === 'all' ? 'var(--accent)' : 'transparent', color: txFilter === 'all' ? 'var(--accent)' : 'var(--muted)'}}>Semua</div>
                <div className="tab" onClick={() => setTxFilter('masuk')} style={{borderBottomColor: txFilter === 'masuk' ? 'var(--accent)' : 'transparent', color: txFilter === 'masuk' ? 'var(--accent)' : 'var(--muted)'}}>Masuk</div>
                <div className="tab" onClick={() => setTxFilter('keluar')} style={{borderBottomColor: txFilter === 'keluar' ? 'var(--accent)' : 'transparent', color: txFilter === 'keluar' ? 'var(--accent)' : 'var(--muted)'}}>Keluar</div>
              </div>
              <div style={{padding: '16px'}}>
                {filteredTx.length === 0 ? (
                  <div style={{textAlign: 'center', padding: '30px', color: 'var(--muted)'}}>Belum ada transaksi</div>
                ) : (
                  filteredTx.map(t => (
                    <div className="tx-row" key={t.id}>
                      <div className={`tx-ic ${t.tipe === 'masuk' ? 'ic-in' : 'ic-out'}`}>{t.tipe === 'masuk' ? '📥' : '📤'}</div>
                      <div>
                        <div className="tx-name">{t.nama_barang}</div>
                        <div className="tx-meta">{t.catatan || '—'} · {new Date(t.created_at).toLocaleDateString()}</div>
                      </div>
                      <div className={`tx-qty ${t.tipe === 'masuk' ? 'pos' : 'neg'}`}>
                        {t.tipe === 'masuk' ? '+' : '−'}{t.jumlah}
                        <div className="tx-sub">{t.tipe === 'masuk' ? 'Masuk' : 'Keluar'}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODAL TRANSAKSI */}
      {showTxModal && (
        <div className="overlay">
          <div className="modal">
            <div className="modal-title">Catat Transaksi</div>
            <div className="modal-sub">Pilih jenis transaksi dan barang</div>
            
            <div className="tx-toggle">
              <div className="tx-btn" onClick={() => setTxType('masuk')} style={{background: txType === 'masuk' ? 'var(--accent)' : 'var(--bg)', color: txType === 'masuk' ? '#fff' : 'var(--muted)'}}>📥 Stok Masuk</div>
              <div className="tx-btn" onClick={() => setTxType('keluar')} style={{background: txType === 'keluar' ? 'var(--red)' : 'var(--bg)', color: txType === 'keluar' ? '#fff' : 'var(--muted)'}}>📤 Stok Keluar</div>
            </div>

            <form onSubmit={handleTranaksi}>
              <div className="fg">
                <label>Pilih Barang</label>
                <select value={txForm.barang_id} onChange={(e) => setTxForm({...txForm, barang_id: e.target.value})}>
                  <option value="">-- Pilih Barang --</option>
                  {barang.map(b => (
                    <option key={b.id} value={b.id}>{b.nama} (stok: {b.stok} {b.satuan})</option>
                  ))}
                </select>
              </div>

              <div className="fg">
                <label>Jumlah</label>
                <input type="number" value={txForm.jumlah} onChange={(e) => setTxForm({...txForm, jumlah: e.target.value})} placeholder="Masukkan jumlah" min="1" />
              </div>

              <div className="fg">
                <label>Catatan (opsional)</label>
                <input type="text" value={txForm.catatan} onChange={(e) => setTxForm({...txForm, catatan: e.target.value})} placeholder="Contoh: dari supplier..." />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setShowTxModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH BARANG */}
      {showBarangModal && (
        <div className="overlay">
          <div className="modal">
            <div className="modal-title">Tambah Barang Baru</div>
            <div className="modal-sub">Daftarkan barang baru ke sistem stok</div>

            <form onSubmit={handleTambahBarang}>
              <div className="fg">
                <label>Nama Barang</label>
                <input type="text" value={barangForm.nama} onChange={(e) => setBarangForm({...barangForm, nama: e.target.value})} placeholder="Contoh: Masker Medis 3-ply" />
              </div>

              <div className="fg">
                <label>Kategori</label>
                <select value={barangForm.kategori} onChange={(e) => setBarangForm({...barangForm, kategori: e.target.value})}>
                  <option>Diagnostik</option>
                  <option>Habis Pakai</option>
                  <option>Perawatan Luka</option>
                  <option>Ortopedi</option>
                  <option>Sterilisasi</option>
                  <option>Lainnya</option>
                </select>
              </div>

              <div className="fg">
                <label>Satuan</label>
                <input type="text" value={barangForm.satuan} onChange={(e) => setBarangForm({...barangForm, satuan: e.target.value})} placeholder="pcs / box / unit" />
              </div>

              <div className="fg">
                <label>Jumlah Stok Awal</label>
                <input type="number" value={barangForm.stok} onChange={(e) => setBarangForm({...barangForm, stok: e.target.value})} placeholder="0" min="0" />
              </div>

              <div className="fg">
                <label>Minimum Stok (batas peringatan)</label>
                <input type="number" value={barangForm.min_stok} onChange={(e) => setBarangForm({...barangForm, min_stok: e.target.value})} placeholder="5" min="1" />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setShowBarangModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary">Tambah Barang</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}