import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyC0tp-vDLJIWktUbH0t3yA4XDlsH3fldt8',
  authDomain: 'ontology-6442e.firebaseapp.com',
  databaseURL: 'https://ontology-6442e-default-rtdb.firebaseio.com',
  projectId: 'ontology-6442e',
  storageBucket: 'ontology-6442e.firebasestorage.app',
  messagingSenderId: '109980804767',
  appId: '1:109980804767:web:c5ae276690ec5b3a2064aa',
  measurementId: 'G-WNE09C21H1',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const rtdb = getDatabase(firebaseApp);

export const analyticsPromise = isSupported().then((supported) =>
  supported ? getAnalytics(firebaseApp) : null
);
