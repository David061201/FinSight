// ══════════════════════════════════════════════════════
// config.js — Firebase init
// ⚠️  En producción usar Firebase App Check para
//     proteger las keys contra uso no autorizado.
// ══════════════════════════════════════════════════════
 
const firebaseConfig = {
  apiKey:            "AIzaSyDWbGMCXpumj21JEryDx3XiRietEe2dN0M",
  authDomain:        "oppcartera-2a6ac.firebaseapp.com",
  projectId:         "oppcartera-2a6ac",
  storageBucket:     "oppcartera-2a6ac.firebasestorage.app",
  messagingSenderId: "229281462981",
  appId:             "1:229281462981:web:76438ac6028a0e0b01ceac",
  measurementId:     "G-YRMS6LBZ6K"
};
 
firebase.initializeApp(firebaseConfig);
 
const auth    = firebase.auth();
const db      = firebase.firestore();
const storage = firebase.storage();