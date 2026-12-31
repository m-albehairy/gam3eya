// The Firebase web config is public by design. Access is controlled by firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyBGE3NXZtule6cxPembXf36fisSIfxJQkg",
  authDomain: "gam3eya-a181c.firebaseapp.com",
  projectId: "gam3eya-a181c",
  storageBucket: "gam3eya-a181c.firebasestorage.app",
  messagingSenderId: "141090013822",
  appId: "1:141090013822:web:25778b6faf217e710a0e2f",
};

// Written by scripts/setup-admin.mjs. Must match the UID in firestore.rules.
export const ADMIN_UID = "l8AQ9gp9qLam7wCtKZS4VQMGbDA2";

// Set only by local tests to point the app at the Firebase emulators.
export const EMULATORS = null;
