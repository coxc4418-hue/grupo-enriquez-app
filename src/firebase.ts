import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import {
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDlf9_dsXIj-_jPyD0GmtF2TF8hbTy4URw',
  authDomain: 'grupo-enriquez-pe.firebaseapp.com',
  projectId: 'grupo-enriquez-pe',
  storageBucket: 'grupo-enriquez-pe.firebasestorage.app',
  messagingSenderId: '972946884892',
  appId: '1:972946884892:web:9519ff829cafd4838952d9',
};

export const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});

// Offline-first Firestore cache: allows working 100% without internet in plant
// and auto-syncs all queued writes as soon as the tablet/phone reconnects.
let localCache;
try {
  localCache = persistentLocalCache({ tabManager: persistentMultipleTabManager() });
} catch {
  localCache = memoryLocalCache();
}
export const db = initializeFirestore(app, {
  localCache,
  ignoreUndefinedProperties: true,
});

// Instancia secundaria para que el Admin cree cuentas de Pesadores sin cerrar su sesión
const secondaryApp = initializeApp(firebaseConfig, 'admin-user-creator');
export const secondaryAuth = initializeAuth(secondaryApp, {
  persistence: browserLocalPersistence,
});
