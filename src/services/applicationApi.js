const fieldLabels = {
  company: 'şirket adı', position: 'pozisyon', country: 'ülke', date: 'tarih',
  status: 'durum', url: 'ilan bağlantısı', notes: 'notlar',
};

class ApplicationApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function errorMessage(response) {
  if (response.status === 401) return 'Oturum doğrulanamadı. Yeniden giriş yapın.';
  if (response.status === 404) return 'Başvuru sunucuda bulunamadı.';
  if (response.status === 422) {
    const body = await response.json().catch(() => null);
    const fields = Array.isArray(body?.detail)
      ? body.detail.map(issue => fieldLabels[issue?.loc?.[1]]).filter(Boolean)
      : [];
    return fields.length
      ? `Sunucu şu alanları kabul etmedi: ${[...new Set(fields)].join(', ')}.`
      : 'Sunucu başvuru verilerini kabul etmedi. Alanları kontrol edin.';
  }
  return `Sunucu isteği tamamlayamadı (HTTP ${response.status}).`;
}

function payload(values) {
  const allowed = [...Object.keys(fieldLabels), 'isDemo'];
  return Object.fromEntries(allowed.filter(key => Object.hasOwn(values, key)).map(key => [key, values[key]]));
}

export function createApplicationApi(baseUrl, getAccessToken, onUnauthorized) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    const token = await getAccessToken?.();
    if (getAccessToken && !token) {
      onUnauthorized?.(null);
      throw new ApplicationApiError('Oturum sona erdi. Yeniden giriş yapın.', 401);
    }
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    let response;
    try {
      response = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
        method,
        signal,
        headers,
        body: body ? JSON.stringify(payload(body)) : undefined,
      });
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new ApplicationApiError('API bağlantısı kurulamadı. FastAPI sunucusunu ve API adresini kontrol edin.');
    }

    if (response.status === 401) onUnauthorized?.(token);
    if (response.status === 503) {
      const error = await response.clone().json().catch(() => null);
      if (error?.detail?.code === 'AUTH_UNAVAILABLE') onUnauthorized?.(token, error.detail.message);
    }
    if (!response.ok) throw new ApplicationApiError(await errorMessage(response), response.status);
    if (response.status === 204) return;
    try {
      return await response.json();
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new ApplicationApiError('Sunucudan okunabilir bir yanıt alınamadı.');
    }
  }

  const itemPath = id => `/applications/${encodeURIComponent(id)}`;
  return {
    list: signal => request('/applications', { signal }),
    create: values => request('/applications', { method: 'POST', body: values }),
    update: (id, values) => request(itemPath(id), { method: 'PATCH', body: values }),
    remove: id => request(itemPath(id), { method: 'DELETE' }),
  };
}
