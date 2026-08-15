// ══════════════════════════════════════════════════════
// config.js — Firebase init
// ⚠️  En producción usar Firebase App Check para
//     proteger las keys contra uso no autorizado.
// ══════════════════════════════════════════════════════
 
const firebaseConfig = {
  apiKey: "AIzaSyA_CJOGFNUPhZefrElbCdE5r8X3o6C3lwc",
  authDomain: "finsight-473b8.firebaseapp.com",
  projectId: "finsight-473b8",
  storageBucket: "finsight-473b8.firebasestorage.app",
  messagingSenderId: "14635973030",
  appId: "1:14635973030:web:051964ccaadcb145f1b767",
  measurementId: "G-TV9XXY7N47"
};
 
firebase.initializeApp(firebaseConfig);
 
const auth    = firebase.auth();
const db      = firebase.firestore();
const storage = firebase.storage();