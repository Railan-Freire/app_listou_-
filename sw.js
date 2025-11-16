// Configurações do Service Worker
const CACHE_NAME = 'listou-app-v2.1';
const APP_VERSION = '2.1.0';

// URLs para cache durante a instalação
const urlsToCache = [
  '/',
  '/index.html',
  '/style.css',
  '/script.js',
  '/manifest.json',
  
  // Ícones principais
  '/icons/icon-72x72.png',
  '/icons/icon-96x96.png',
  '/icons/icon-128x128.png',
  '/icons/icon-144x144.png',
  '/icons/icon-152x152.png',
  '/icons/icon-192x192.png',
  '/icons/icon-384x384.png',
  '/icons/icon-512x512.png',

  // CDNs externas (cache crítico)
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://www.gstatic.com/firebasejs/9.6.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/9.6.1/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore-compat.js'
];

// ==================== INSTALAÇÃO ====================
self.addEventListener('install', event => {
  console.log('🔄 Service Worker do Listou! instalando...');
  
  // Força a ativação imediata
  self.skipWaiting();

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('📦 Cache aberto:', CACHE_NAME);
        
        // Adiciona URLs críticas ao cache
        return cache.addAll(urlsToCache)
          .then(() => {
            console.log('✅ Cache pré-carregado com sucesso');
          })
          .catch(error => {
            console.warn('⚠️ Alguns recursos não foram cacheados:', error);
          });
      })
  );
});

// ==================== ATIVAÇÃO ====================
self.addEventListener('activate', event => {
  console.log('🎉 Service Worker do Listou! ativado');
  
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          // Remove caches antigos de versões anteriores
          if (cacheName !== CACHE_NAME) {
            console.log('🗑️ Removendo cache antigo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
    .then(() => {
      // Toma o controle de todas as abas abertas
      return self.clients.claim();
    })
    .then(() => {
      console.log('🎯 Service Worker pronto para controlar abas');
    })
  );
});

// ==================== INTERCEPTAÇÃO DE REQUISIÇÕES ====================
self.addEventListener('fetch', event => {
  // Ignora requisições não GET
  if (event.request.method !== 'GET') return;

  // Ignora requisições do Chrome extensions
  if (event.request.url.startsWith('chrome-extension://')) return;

  // Estratégia: Cache First, depois Network
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        // Se encontrou no cache, retorna
        if (cachedResponse) {
          return cachedResponse;
        }

        // Se não encontrou, busca na rede
        return fetch(event.request)
          .then(networkResponse => {
            // Se a requisição foi bem-sucedida, adiciona ao cache
            if (networkResponse && networkResponse.status === 200) {
              const responseToCache = networkResponse.clone();
              
              caches.open(CACHE_NAME)
                .then(cache => {
                  // Cache apenas de recursos importantes
                  if (shouldCache(event.request)) {
                    cache.put(event.request, responseToCache);
                  }
                });
            }
            
            return networkResponse;
          })
          .catch(error => {
            console.log('🌐 Rede indisponível:', error);
            
            // Fallback para páginas - retorna a página inicial
            if (event.request.destination === 'document') {
              return caches.match('/index.html');
            }
            
            // Fallback para ícones
            if (event.request.url.includes('/icons/')) {
              return caches.match('/icons/icon-192x192.png');
            }
            
            // Retorna resposta de erro genérica
            return new Response('🔌 Conecte-se à internet para usar o Listou!', {
              status: 408,
              headers: { 'Content-Type': 'text/plain' }
            });
          });
      })
  );
});

// ==================== FUNÇÕES AUXILIARES ====================

// Verifica se o recurso deve ser cacheado
function shouldCache(request) {
  const url = request.url;
  
  // Cache de recursos do próprio app
  if (url.includes('/icons/') || 
      url.includes('/style.css') || 
      url.includes('/script.js') ||
      url === self.location.origin + '/') {
    return true;
  }
  
  // Cache de CDNs importantes
  if (url.includes('cdn.jsdelivr.net/npm/chart.js') ||
      url.includes('gstatic.com/firebasejs/')) {
    return true;
  }
  
  return false;
}

// ==================== SINCRONIZAÇÃO EM BACKGROUND ====================
self.addEventListener('sync', event => {
  console.log('🔄 Sincronização em background:', event.tag);
  
  if (event.tag === 'background-sync') {
    event.waitUntil(doBackgroundSync());
  }
});

function doBackgroundSync() {
  // Futura implementação para sincronizar dados com Firebase
  // quando a conexão voltar
  return Promise.resolve();
}

// ==================== NOTIFICAÇÕES PUSH ====================
self.addEventListener('push', event => {
  if (!event.data) return;
  
  const data = event.data.json();
  const options = {
    body: data.body || 'Nova atualização no Listou!',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/'
    },
    actions: [
      {
        action: 'open',
        title: 'Abrir App'
      },
      {
        action: 'close',
        title: 'Fechar'
      }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title || 'Listou!', options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  
  if (event.action === 'open') {
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then(clientList => {
        for (const client of clientList) {
          if (client.url === '/' && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow('/');
        }
      })
    );
  }
});

// ==================== MENSAGENS ====================
self.addEventListener('message', event => {
  console.log('📨 Mensagem recebida no Service Worker:', event.data);
  
  switch (event.data.type) {
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;
      
    case 'GET_VERSION':
      event.ports[0].postMessage({ version: APP_VERSION });
      break;
      
    case 'CACHE_CLEAR':
      caches.delete(CACHE_NAME)
        .then(() => {
          event.ports[0].postMessage({ success: true });
        });
      break;
  }
});

console.log('🚀 Service Worker do Listou! carregado');