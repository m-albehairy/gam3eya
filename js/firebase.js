import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, initializeAuth, inMemoryPersistence, connectAuthEmulator,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, connectFirestoreEmulator } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseConfig, EMULATORS } from "./config.js";

export * from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
export * from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
if (EMULATORS) {
  connectAuthEmulator(auth, EMULATORS.auth, { disableWarnings: true });
  connectFirestoreEmulator(db, EMULATORS.firestoreHost, EMULATORS.firestorePort);
}

/** A second app instance, so creating an account does not replace the admin's session. */
export function secondaryAuth() {
  const second = initializeApp(firebaseConfig, `secondary-${Date.now()}`);
  const secondAuth = initializeAuth(second, { persistence: inMemoryPersistence });
  if (EMULATORS) connectAuthEmulator(secondAuth, EMULATORS.auth, { disableWarnings: true });
  return { auth: secondAuth, dispose: () => deleteApp(second) };
}
