import { getDoc, doc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

document.addEventListener('authStateChanged', async (e) => {
  const user = e.detail;
  
  const unauthView = document.getElementById('unauthenticated-view');
  const authView = document.getElementById('authenticated-view');
  
  if (user) {
    unauthView.style.display = 'none';
    authView.style.display = 'block';
    
    // Populate user profile
    document.getElementById('account-avatar').src = user.photoURL || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">👤</text></svg>';
    document.getElementById('account-name').textContent = user.displayName || 'Herbal Garden User';
    document.getElementById('account-email').textContent = user.email;
    
    // Fetch data from Firestore
    await loadUserData(user.uid);
  } else {
    unauthView.style.display = 'block';
    authView.style.display = 'none';
  }
});

async function loadUserData(uid) {
  const userRef = doc(window.db, 'users', uid);
  
  try {
    const userDoc = await getDoc(userRef);
    if (userDoc.exists()) {
      const data = userDoc.data();
      
      // Load History
      renderHistory(data.searchHistory || []);
      
      // Load Saved Plants
      // We must fetch all plants first to cross-reference the IDs
      await renderSavedPlants(data.savedPlants || []);
    }
  } catch (err) {
    console.error("Error fetching user data:", err);
  }
}

function renderHistory(history) {
  const list = document.getElementById('search-history-list');
  if (!history || history.length === 0) {
    list.innerHTML = '<li>No recent searches found.</li>';
    return;
  }
  
  // Sort descending or reverse array to show latest first
  const latestHistory = [...history].reverse();
  
  list.innerHTML = latestHistory.map(query => `
    <li>
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
      <a href="plants.html?q=${encodeURIComponent(query)}">${query}</a>
    </li>
  `).join('');
}

async function renderSavedPlants(savedPlantIds) {
  const grid = document.getElementById('saved-plants-grid');
  
  if (!savedPlantIds || savedPlantIds.length === 0) {
    grid.innerHTML = '<p style="grid-column: 1/-1">You haven\'t saved any plants yet.</p>';
    return;
  }
  
  grid.innerHTML = '<p>Loading plants...</p>';
  
  // Ensure window.fetchPlants (from script.js) is available
  if (typeof window.fetchPlants === 'function') {
    const allPlants = await window.fetchPlants();
    const savedPlantsData = allPlants.filter(p => savedPlantIds.includes(p.id));
    
    grid.innerHTML = '';
    
    if (savedPlantsData.length === 0) {
      grid.innerHTML = '<p style="grid-column: 1/-1">You haven\'t saved any plants yet.</p>';
      return;
    }
    
    savedPlantsData.forEach(plant => {
      // Assuming createPlantCard returns an HTML string or element
      const cardHTML = window.createPlantCardHTML(plant);
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = cardHTML;
      grid.appendChild(tempDiv.firstElementChild);
    });
    
  } else {
    grid.innerHTML = '<p style="color:red">Error: Could not load plant database.</p>';
  }
}

window.toggleAuthView = function(view) {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabs = document.querySelectorAll('.auth-tab');
  
  tabs.forEach(t => t.classList.remove('active'));
  
  if (view === 'login') {
    loginForm.classList.add('active');
    registerForm.classList.remove('active');
    tabs[0].classList.add('active');
  } else {
    loginForm.classList.remove('active');
    registerForm.classList.add('active');
    tabs[1].classList.add('active');
  }
};
