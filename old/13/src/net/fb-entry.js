// Source for fb.js: only the parts of Firebase this game uses. Rebuild with: npm run fb
export { initializeApp } from 'firebase/app';
export { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut } from 'firebase/auth';
export { getFirestore, doc, getDoc, setDoc, updateDoc, onSnapshot, runTransaction, writeBatch, collection, query, where, getDocs, getDocFromServer, getDocsFromServer, limit, serverTimestamp, deleteField } from 'firebase/firestore';
