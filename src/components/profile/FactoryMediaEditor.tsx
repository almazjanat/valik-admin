import { useCallback, useEffect, useState } from 'react';
import { api } from '../../utils/axiosConfig';

type Media = { id: number; file: string; title: string; media_type: 'photo' | 'video' };

export default function FactoryMediaEditor({ vendorId }: { vendorId: string | number }) {
  const [items, setItems] = useState<Media[]>([]);
  const [mapUrl, setMapUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const load = useCallback(async () => {
    const [media, vendor] = await Promise.all([api.get<Media[]>(`/vendor/factory-media/${vendorId}/`), api.get(`/vendor/api/vendor/${vendorId}/`)]);
    setItems(Array.isArray(media.data) ? media.data : []);
    setMapUrl(vendor.data.factory_map_url || '');
  }, [vendorId]);
  useEffect(() => { load().catch(() => setMessage('Не удалось загрузить информацию о заводе.')); }, [load]);
  const action = async (work: () => Promise<unknown>, success: string) => {
    setBusy(true); setMessage('');
    try { await work(); await load(); setMessage(success); return true; }
    catch { setMessage('Не удалось сохранить. Проверьте формат файла и доступ к серверу.'); return false; }
    finally { setBusy(false); }
  };
  const upload = async () => {
    if (!file) return;
    const body = new FormData(); body.append('file', file); body.append('title', title);
    const success = await action(() => api.post(`/vendor/factory-media/${vendorId}/`, body), 'Медиа добавлено.');
    if (success) { setFile(null); setTitle(''); }
  };
  return <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
    <h2 className="text-xl font-bold">О заводе</h2>
    <label className="block text-sm font-medium">Ссылка на карте<input type="url" value={mapUrl} onChange={(event) => setMapUrl(event.target.value)} placeholder="https://2gis.kz/..." className="mt-2 w-full rounded-xl border p-3"/></label>
    <button type="button" disabled={busy} onClick={() => action(() => api.patch(`/vendor/profile/update/${vendorId}/`, { factory_map_url: mapUrl }), 'Ссылка сохранена.')} className="rounded-xl bg-orange-600 px-4 py-2 text-white disabled:opacity-50">Сохранить геолокацию</button>
    <div className="grid gap-4 sm:grid-cols-3">{items.map((item) => <div key={item.id} className="rounded-xl border p-3 space-y-2">{item.media_type === 'video' ? <video controls preload="metadata" src={item.file} className="aspect-video w-full rounded-lg"/> : <img src={item.file} alt={item.title || 'Завод'} className="aspect-video w-full rounded-lg object-cover"/>}<p>{item.title}</p><button type="button" disabled={busy} onClick={() => { if (window.confirm('Удалить это медиа?')) action(() => api.delete(`/vendor/factory-media/item/${item.id}/`), 'Медиа удалено.'); }} className="text-sm text-red-600">Удалить</button></div>)}</div>
    <label className="block text-sm">Фото или видео завода (до 40 МБ)<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" onChange={(event) => { const value = event.target.files?.[0] || null; if (value && value.size > 40*1024*1024) { setMessage('Максимум 40 МБ.'); return; } setFile(value); }} className="mt-2 block w-full"/></label>
    <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="Подпись к фото или видео" className="w-full rounded-xl border p-3"/>
    <button type="button" disabled={busy || !file} onClick={upload} className="rounded-xl bg-orange-600 px-4 py-2 text-white disabled:opacity-50">{busy ? 'Сохраняем…' : 'Добавить медиа'}</button>
    {message && <p role="status" className="text-sm text-slate-600">{message}</p>}
  </section>;
}
