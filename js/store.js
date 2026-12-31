// Shared data: live copies of people, payments and settings, plus every write.
import {
  auth, db, secondaryAuth, collection, doc, onSnapshot, addDoc, updateDoc, setDoc, deleteDoc,
  getDocs, query, where, writeBatch, runTransaction, serverTimestamp,
  createUserWithEmailAndPassword, deleteUser,
} from "./firebase.js";
import { allocate, DEFAULT_FEE_HISTORY } from "./allocation.js";
import { currentMonth, usernameEmail } from "./util.js";

export const state = {
  user: null, // { uid, username, isAdmin }
  people: [],
  payments: [],
  feeHistory: DEFAULT_FEE_HISTORY,
  ready: false,
};

let stops = [];

export function startData(onChange, onError) {
  const pending = new Set(["people", "payments", "settings"]);
  // Offline, Firestore first answers from an empty cache. Wait for the server once.
  const listen = (name, ref, apply) => stops.push(onSnapshot(ref, { includeMetadataChanges: true }, (snap) => {
    if (pending.has(name) && snap.metadata.fromCache) return;
    pending.delete(name);
    apply(snap);
    state.ready = pending.size === 0;
    if (state.ready) onChange();
  }, onError));
  const list = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));

  listen("people", collection(db, "people"), (snap) => {
    state.people = list(snap).sort((a, b) => a.name.localeCompare(b.name, "ar"));
  });
  listen("payments", collection(db, "payments"), (snap) => { state.payments = list(snap); });
  listen("settings", doc(db, "settings", "main"), (snap) => {
    state.feeHistory = snap.data()?.feeHistory ?? DEFAULT_FEE_HISTORY;
  });
}

export function stopData() {
  stops.forEach((stop) => stop());
  stops = [];
  Object.assign(state, { people: [], payments: [], feeHistory: DEFAULT_FEE_HISTORY, ready: false });
}

/** Newest first. */
export const paymentsOf = (personId) => state.payments
  .filter((p) => p.personId === personId)
  .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));

export const allocationOf = (person) =>
  allocate(person, paymentsOf(person.id), state.feeHistory, currentMonth());

export const addPerson = ({ name, startMonth, endMonth }) =>
  addDoc(collection(db, "people"), { name, startMonth, endMonth, createdAt: serverTimestamp() });

export const updatePerson = (id, { name, startMonth, endMonth }) =>
  updateDoc(doc(db, "people", id), { name, startMonth, endMonth });

export async function deletePerson(id) {
  const found = await getDocs(query(collection(db, "payments"), where("personId", "==", id)));
  const refs = [...found.docs.map((d) => d.ref), doc(db, "people", id)];
  // A batch holds 500 writes. The person goes last, so a failure can simply be retried.
  const batches = [];
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((ref) => batch.delete(ref));
    batches.push(batch.commit());
  }
  await Promise.all(batches);
}

export const addPayment = ({ personId, amount, date, note }) =>
  addDoc(collection(db, "payments"), {
    personId, amount, date, note, createdBy: auth.currentUser.uid, createdAt: serverTimestamp(),
  });

export const updatePayment = (id, { personId, amount, date, note }) =>
  updateDoc(doc(db, "payments", id), { personId, amount, date, note });

export const deletePayment = (id) => deleteDoc(doc(db, "payments", id));

export const saveFeeHistory = (feeHistory) => setDoc(doc(db, "settings", "main"), { feeHistory });

export const watchUsers = (onList, onError) => onSnapshot(collection(db, "users"), (snap) => {
  onList(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.username.localeCompare(b.username)));
}, onError);

export const setUserActive = (uid, active) => updateDoc(doc(db, "users", uid), { active });

export async function createUser(username, password) {
  const second = secondaryAuth();
  try {
    const { user } = await createUserWithEmailAndPassword(second.auth, usernameEmail(username), password);
    try {
      // A transaction fails when offline instead of queueing, so the rollback below is reliable.
      await runTransaction(db, async (tx) => {
        tx.set(doc(db, "users", user.uid), { username, active: true, createdAt: serverTimestamp() });
      });
    } catch (error) {
      await deleteUser(user);
      throw error;
    }
  } finally {
    await second.dispose();
  }
}
