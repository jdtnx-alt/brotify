import axios from 'axios';

const QUEUE_KEY = 'brotify_offline_queue';
const CACHE_PREFIX = 'brotify_cache_';

// Helper to get queue
export function getSyncQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  } catch (e) {
    return [];
  }
}

// Helper to save queue
function saveSyncQueue(queue) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

// Helper to get cache key
function getCacheKey(url) {
  return CACHE_PREFIX + url.replace(/https?:\/\/[^\/]+/, '');
}

// Helper to read cache
export function getCache(url) {
  try {
    const data = localStorage.getItem(getCacheKey(url));
    return data ? JSON.parse(data) : null;
  } catch (e) {
    return null;
  }
}

// Helper to save cache
export function saveCache(url, data) {
  localStorage.setItem(getCacheKey(url), JSON.stringify(data));
}

// Perform optimistic cache updates for writes when offline
function performOptimisticUpdates(method, url, data) {
  const path = url.replace(/https?:\/\/[^\/]+/, '');

  if (method === 'post' && path.includes('/api/activities') && !path.includes('/report')) {
    // Creating a new activity
    const cacheUrl = url.replace(path, '/api/activities');
    const list = getCache(cacheUrl) || [];
    const newActivity = {
      id: 'temp-' + Math.random().toString(36).substr(2, 9),
      ...data,
      isCompleted: false,
      calculatedValue: 0,
      createdAt: new Date().toISOString(),
      worker: data.workerId ? { id: data.workerId, name: 'Trabajador (Sincronizando...)' } : null
    };
    
    // Attempt estimation using farm rates
    const farmCache = getCache(url.replace(path, '/api/farm'));
    if (farmCache) {
      if (data.type === 'Recolección de café') {
        const kg = parseFloat(data.amountCollectedKg) || 0;
        newActivity.calculatedValue = kg * (farmCache.payRatePerKg || 0);
      } else {
        const PRICE_FIELD_MAP = {
          'Riego': 'priceRiego', 'Fertilización': 'priceFertilizacion',
          'Fumigación': 'priceFumigacion', 'Poda': 'pricePoda',
          'Mantenimiento': 'priceMantenimiento', 'Chapeo / Control de malezas': 'priceChapeo',
          'Control de broca': 'priceControlBroca', 'Control de roya': 'priceControlRoya',
          'Manejo de sombra': 'priceManejoSombra', 'Siembra / Resiembra': 'priceSiembra',
          'Beneficio húmedo': 'priceBeneficioHumedo', 'Secado del café': 'priceSecado',
          'Abonada / Compostaje': 'priceAbonada',
        };
        const priceField = PRICE_FIELD_MAP[data.type];
        const rate = priceField ? (farmCache[priceField] || 0) : 0;
        const hours = parseFloat(data.durationHours) || 0;
        newActivity.calculatedValue = hours * rate;
      }
    }
    saveCache(cacheUrl, [newActivity, ...list]);
  }

  if (method === 'put' && path.includes('/api/activities/') && path.includes('/complete')) {
    // Completing an activity
    const activityId = path.split('/')[3];
    const cacheUrl = url.replace(path, '/api/activities');
    const list = getCache(cacheUrl) || [];
    const updatedList = list.map(act => act.id === activityId ? { ...act, isCompleted: true } : act);
    saveCache(cacheUrl, updatedList);
  }

  if (method === 'delete' && path.includes('/api/activities/')) {
    // Deleting an activity
    const activityId = path.split('/')[3];
    const cacheUrl = url.replace(path, '/api/activities');
    const list = getCache(cacheUrl) || [];
    const updatedList = list.filter(act => act.id !== activityId);
    saveCache(cacheUrl, updatedList);
  }

  if (method === 'put' && path.includes('/api/activities/') && path.includes('/weight')) {
    // Updating weight for an activity
    const activityId = path.split('/')[3];
    const cacheUrl = url.replace(path, '/api/activities');
    const list = getCache(cacheUrl) || [];
    
    // Get the farm configuration to calculate the value offline
    const farmCacheUrl = url.replace(path, '/api/farm');
    const farm = getCache(farmCacheUrl) || {};
    const rate = farm.payRatePerKg || 0;
    
    const kg = parseFloat(data.amountCollectedKg) || 0;
    const calculatedValue = kg * rate;

    const updatedList = list.map(act => 
      act.id === activityId 
        ? { ...act, amountCollectedKg: kg, calculatedValue } 
        : act
    );
    saveCache(cacheUrl, updatedList);
  }

  if (method === 'post' && path.includes('/api/activities/report')) {
    // Reporting a problem
    const cacheUrl = url.replace(path, '/api/activities/reports');
    const list = getCache(cacheUrl) || [];
    const newReport = {
      id: 'temp-' + Math.random().toString(36).substr(2, 9),
      message: data.message,
      createdAt: new Date().toISOString(),
      worker: { name: 'Yo' }
    };
    saveCache(cacheUrl, [newReport, ...list]);
  }
}

// Custom wrapper to replace standard axios calls
export async function offlineRequest(config) {
  const { method = 'get', url, data } = config;
  const normalizedMethod = method.toLowerCase();
  const isOnline = navigator.onLine;

  if (normalizedMethod === 'get') {
    if (isOnline) {
      try {
        const res = await axios(config);
        saveCache(url, res.data);
        return res;
      } catch (e) {
        // Fallback to cache on network issue
        const cached = getCache(url);
        if (cached) {
          return { data: cached, headers: {}, status: 200, statusText: 'OK', config };
        }
        throw e;
      }
    } else {
      // Offline: read from cache
      const cached = getCache(url);
      if (cached) {
        return { data: cached, headers: {}, status: 200, statusText: 'OK', config };
      }
      throw new Error('Sin conexión a Internet y sin datos locales para esta sección.');
    }
  } else {
    // Write requests
    if (isOnline) {
      try {
        const res = await axios(config);
        return res;
      } catch (e) {
        if (e.message === 'Network Error' || !navigator.onLine) {
          let plan = 'Cultivo';
          try {
            const farmCached = localStorage.getItem('brotify_cache_/api/farm') || localStorage.getItem('brotify_cache_/api/farm');
            if (farmCached) {
              plan = JSON.parse(farmCached).plan || 'Cultivo';
            }
          } catch (err) {}

          if (plan === 'Cultivo' && getSyncQueue().length >= 5) {
            window.dispatchEvent(new CustomEvent('paywall-triggered', {
              detail: 'El plan gratuito (Cultivo) permite un máximo de 5 registros sin conexión. Actualice su plan para sincronización ilimitada.'
            }));
            throw new Error('Límite de cola offline excedido (máximo 5 registros en plan gratuito).');
          }

          queueWriteRequest(config);
          performOptimisticUpdates(normalizedMethod, url, data);
          return { data: { message: 'Guardado localmente. Se sincronizará al recuperar conexión.', offline: true }, status: 202, statusText: 'Accepted', config };
        }
        throw e;
      }
    } else {
      let plan = 'Cultivo';
      try {
        const farmCached = localStorage.getItem('brotify_cache_/api/farm') || localStorage.getItem('brotify_cache_/api/farm');
        if (farmCached) {
          plan = JSON.parse(farmCached).plan || 'Cultivo';
        }
      } catch (err) {}

      if (plan === 'Cultivo' && getSyncQueue().length >= 5) {
        window.dispatchEvent(new CustomEvent('paywall-triggered', {
          detail: 'El plan gratuito (Cultivo) permite un máximo de 5 registros sin conexión. Actualice su plan para sincronización ilimitada.'
        }));
        throw new Error('Límite de cola offline excedido (máximo 5 registros en plan gratuito).');
      }

      queueWriteRequest(config);
      performOptimisticUpdates(normalizedMethod, url, data);
      return { data: { message: 'Guardado localmente. Se sincronizará al recuperar conexión.', offline: true }, status: 202, statusText: 'Accepted', config };
    }
  }
}

function queueWriteRequest(config) {
  const queue = getSyncQueue();
  queue.push({
    id: 'req-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
    method: config.method || 'post',
    url: config.url,
    data: config.data,
    headers: {
      Authorization: config.headers?.Authorization || (localStorage.getItem('token') ? `Bearer ${localStorage.getItem('token')}` : undefined)
    }
  });
  saveSyncQueue(queue);
  
  window.dispatchEvent(new CustomEvent('offline-queue-changed'));
}

let isSyncing = false;

// Synchronize all pending requests
export async function syncOfflineRequests() {
  if (isSyncing) return;
  
  const queue = getSyncQueue();
  if (queue.length === 0) return;

  isSyncing = true;
  console.log(`[Offline Sync] Sincronizando ${queue.length} peticiones...`);
  
  // Clear the queue in localStorage while processing to prevent concurrent sync operations from duplicating requests
  saveSyncQueue([]);

  const remainingQueue = [];

  for (const req of queue) {
    try {
      const latestToken = localStorage.getItem('token');
      if (latestToken && req.headers) {
        req.headers.Authorization = `Bearer ${latestToken}`;
      }
      
      await axios({
        method: req.method,
        url: req.url,
        data: req.data,
        headers: req.headers
      });
      console.log(`[Offline Sync] Petición sincronizada: ${req.method.toUpperCase()} ${req.url}`);
    } catch (e) {
      console.error(`[Offline Sync] Error al sincronizar petición:`, e);
      if (e.message === 'Network Error' || !navigator.onLine) {
        remainingQueue.push(req);
      }
    }
  }

  // Prepend remaining failed requests to any new requests queued during this execution
  const currentQueue = getSyncQueue();
  saveSyncQueue([...remainingQueue, ...currentQueue]);
  isSyncing = false;

  window.dispatchEvent(new CustomEvent('offline-queue-changed'));
  
  if (queue.length > remainingQueue.length) {
    window.dispatchEvent(new CustomEvent('offline-sync-completed'));
  }
}

// Listen to network status changes
window.addEventListener('online', () => {
  syncOfflineRequests();
});
