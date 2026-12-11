import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyC0tp-vDLJIWktUbH0t3yA4XDlsH3fldt8',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'ontology-6442e.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL || 'https://ontology-6442e-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'ontology-6442e',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'ontology-6442e.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '109980804767',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:109980804767:web:c5ae276690ec5b3a2064aa',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-WNE09C21H1',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const rtdb = getDatabase(firebaseApp);

export const analyticsPromise = isSupported().then((supported) =>
  supported ? getAnalytics(firebaseApp) : null
);
