import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { 
  getAuth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut 
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { 
  getFirestore, 
  doc, 
  getDoc, 
  setDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAVN7-7ZkDIeHa6_GW9ivirENVwAIi9rhY",
  authDomain: "herbal-garden-e414e.firebaseapp.com",
  projectId: "herbal-garden-e414e",
  storageBucket: "herbal-garden-e414e.firebasestorage.app",
  messagingSenderId: "909840068398",
  appId: "1:909840068398:web:2213c37efd6b80e1afd4bf",
  measurementId: "G-0202078LYF"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Expose to window for global access across scripts
window.db = db;
window.auth = auth;
window.currentUser = null;
window.fsDoc = doc;
window.fsGetDoc = getDoc;
window.fsSetDoc = setDoc;
window.fsUpdateDoc = updateDoc;
window.fsArrayUnion = arrayUnion;
window.fsArrayRemove = arrayRemove;
window.fsCollection = collection;
window.fsGetDocs = getDocs;

// Helper Functions
window.loginWithEmail = async (email, password) => {
  try {
    await signInWithEmailAndPassword(auth, email, password);
    // Reload happens automatically or handled by UI
  } catch (error) {
    console.error("Login failed:", error);
    alert("Authentication failed: " + error.message);
    throw error;
  }
};

window.registerWithEmail = async (email, password, name) => {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    const user = result.user;
    
    // Set display name
    await updateProfile(user, { displayName: name });
    
    // Ensure user document exists in Firestore
    const userRef = doc(db, 'users', user.uid);
    await setDoc(userRef, {
      displayName: name,
      email: user.email,
      photoURL: null,
      savedPlants: [],
      searchHistory: [],
      createdAt: new Date()
    });
    
  } catch (error) {
    console.error("Registration failed:", error);
    alert("Registration failed: " + error.message);
    throw error;
  }
};

window.logout = async () => {
  try {
    await signOut(auth);
    window.location.reload();
  } catch (error) {
    console.error("Logout failed:", error);
  }
};

// Listen for auth state changes
onAuthStateChanged(auth, async (user) => {
  window.currentUser = user;
  
  if (user) {
    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        window.userSavedPlants = userDoc.data().savedPlants || [];
        window.userSearchHistory = userDoc.data().searchHistory || [];
      } else {
        window.userSavedPlants = [];
        window.userSearchHistory = [];
      }
    } catch (e) {
      window.userSavedPlants = [];
      window.userSearchHistory = [];
    }
  } else {
    window.userSavedPlants = [];
    window.userSearchHistory = [];
  }
  
  // Update Navbar UI dynamically
  const navLinks = document.querySelector('.nav-links');
  if (navLinks) {
    // Remove existing auth links if they exist
    const existingAuth = document.querySelector('.nav-auth');
    if (existingAuth) existingAuth.remove();

    const authDiv = document.createElement('div');
    authDiv.className = 'nav-auth';
    
    if (user) {
      authDiv.innerHTML = `
        <a href="account.html" class="user-profile-link" aria-label="Go to Account">
          <img src="${user.photoURL || 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>👤</text></svg>'}" alt="Profile" class="user-avatar" />
          <span>Account</span>
        </a>
      `;
    } else {
      authDiv.innerHTML = `
        <a href="account.html" class="btn btn-ghost">Login</a>
      `;
    }
    navLinks.appendChild(authDiv);
  }

  // Dispatch custom event so other scripts (like account.js or script.js) know auth is ready
  document.dispatchEvent(new CustomEvent('authStateChanged', { detail: user }));
});
