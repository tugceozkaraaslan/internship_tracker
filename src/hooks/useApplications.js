import { useEffect, useMemo, useRef, useState } from 'react';
import { createApplicationApi } from '../services/applicationApi.js';
import { clearApplications, loadApplications, saveApplications } from '../services/applicationStorage.js';

const apiMode = import.meta.env.VITE_DATA_MODE === 'api';

export default function useApplications(notify, getAccessToken, onUnauthorized) {
  const api = useMemo(() => createApplicationApi(
    import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000', getAccessToken, onUnauthorized,
  ), [getAccessToken, onUnauthorized]);
  const [initial] = useState(() => {
    if (apiMode) return { applications: [], error: false };
    try { return { applications: loadApplications(), error: false }; }
    catch { return { applications: [], error: true }; }
  });
  const [applications, setApplications] = useState(initial.applications);
  const [storageError, setStorageError] = useState(initial.error);
  const [loading, setLoading] = useState(apiMode);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!apiMode) return;
    const controller = new AbortController();
    api.list(controller.signal)
      .then(records => {
        if (!controller.signal.aborted) setApplications(records);
      })
      .catch(error => {
        if (!controller.signal.aborted) setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [api, loadAttempt]);

  function commitLocal(next, message) {
    if (storageError) {
      notify('Önce kayıtları yeniden okumayı veya yerel verileri sıfırlamayı deneyin.', 'error');
      return false;
    }
    try {
      saveApplications(next);
      setApplications(next);
      notify(message, 'success');
      return true;
    } catch {
      notify('Kayıt yapılamadı. Tarayıcı depolama iznini ve boş alanı kontrol edip tekrar deneyin. Değişiklikler kaydedilmedi.', 'error');
      return false;
    }
  }

  async function runApiMutation(request, apply, message, id) {
    if (inFlight.current || loading || loadError) return false;
    inFlight.current = true;
    setSaving(true);
    try {
      const result = await request();
      setApplications(current => apply(current, result));
      notify(message, 'success');
      return true;
    } catch (error) {
      if (error.status === 404 && id) {
        setApplications(current => current.filter(item => item.id !== id));
      }
      notify(error.message, 'error');
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  function save(values, id) {
    const message = id ? 'Başvuru başarıyla güncellendi.' : 'Yeni başvuru başarıyla eklendi.';
    const apply = (current, record) => id
      ? current.map(item => item.id === id ? record : item)
      : [...current, record];
    if (apiMode) {
      return runApiMutation(() => id ? api.update(id, values) : api.create(values), apply, message, id);
    }
    return commitLocal(apply(applications, { ...values, id: id || crypto.randomUUID() }), message);
  }

  function remove(id) {
    const message = 'Başvuru başarıyla silindi.';
    const apply = current => current.filter(item => item.id !== id);
    if (apiMode) return runApiMutation(() => api.remove(id), apply, message, id);
    return commitLocal(apply(applications), message);
  }

  function retry() {
    if (apiMode) {
      setLoading(true);
      setLoadError('');
      setLoadAttempt(previous => previous + 1);
      return;
    }
    try {
      setApplications(loadApplications());
      setStorageError(false);
      notify('Yerel kayıtlar başarıyla okundu.', 'success');
    } catch { notify('Kayıtlar okunamadı. Depolama iznini kontrol edin. Bozuk veriler için sıfırlama seçeneğini kullanabilirsiniz.', 'error'); }
  }

  function reset() {
    if (apiMode) return false;
    try {
      clearApplications();
      setApplications([]);
      setStorageError(false);
      notify('Yerel başvuru verileri sıfırlandı.', 'success');
      return true;
    } catch { notify('Yerel veriler sıfırlanamadı. Tarayıcı depolama iznini kontrol edin.', 'error'); return false; }
  }

  function loadDemo(records) {
    return !apiMode && commitLocal(records, 'Beş kurgusal örnek kayıt eklendi.');
  }

  return { apiMode, applications, storageError, loading, loadError, saving, save, remove, retry, reset, loadDemo };
}
