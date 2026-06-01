let allAdminPlants = [];
let displayedPlantsCount = 0;
const ADMIN_PAGE_SIZE = 20;

// Security: Allow only the user who provided the config, or handle via basic rules.
// For now, if they are logged in, they are admin. We can tighten this.

document.addEventListener('authStateChanged', async (e) => {
  const user = e.detail;
  const lockedView = document.getElementById('admin-locked');
  const panelView = document.getElementById('admin-panel');

  // Replace this with your actual email address
  const ADMIN_EMAIL = 'admin@gmail.com';

  if (user && user.email === ADMIN_EMAIL) {
    lockedView.style.display = 'none';
    panelView.style.display = 'block';

    // Load the full dataset (merged with custom_plants)
    const plantsGrid = document.getElementById('admin-table-body');
    plantsGrid.innerHTML = '<tr><td colspan="5">Loading database...</td></tr>';

    if (typeof window.fetchPlants === 'function') {
      allAdminPlants = await window.fetchPlants();
      
      updateAdminStats(allAdminPlants);
      
      renderAdminTable(allAdminPlants.slice(0, ADMIN_PAGE_SIZE));
      displayedPlantsCount = ADMIN_PAGE_SIZE;
    } else {
      plantsGrid.innerHTML = '<tr><td colspan="6">Error: fetchPlants not found.</td></tr>';
    }
  } else {
    lockedView.style.display = 'block';
    panelView.style.display = 'none';
  }
});

function updateAdminStats(plants) {
  document.getElementById('stat-total').textContent = plants.length.toLocaleString();
  
  const customCount = plants.filter(p => p.createdAt || p.updatedAt).length;
  document.getElementById('stat-custom').textContent = customCount.toLocaleString();
  
  const imageCount = plants.reduce((acc, p) => acc + (p.images ? p.images.length : 0), 0);
  document.getElementById('stat-images').textContent = imageCount.toLocaleString();
}

function renderAdminTable(plantsToRender, append = false) {
  const tbody = document.getElementById('admin-table-body');
  if (!append) tbody.innerHTML = '';

  plantsToRender.forEach(plant => {
    const tr = document.createElement('tr');

    // Distinguish custom/overridden plants
    const status = (plant.createdAt || plant.updatedAt) ? '<span class="tag" style="background:var(--green-100); color:var(--green-900);">Edited / Custom</span>' : 'Local Data';

    tr.innerHTML = `
      <td>${plant.id}</td>
      <td><strong>${plant.name}</strong></td>
      <td><em>${plant.botanicalName}</em></td>
      <td>${plant.category || 'General'}</td>
      <td>${status}</td>
      <td class="actions-cell">
        <button class="btn btn-primary" style="padding:4px 8px; font-size:0.9rem;" onclick="window.editPlant(${plant.id})">Edit</button>
        <button class="btn btn-ghost" style="padding:4px 8px; font-size:0.9rem; color:red;" onclick="window.deletePlant(${plant.id})">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

window.searchAdminPlants = function () {
  const query = document.getElementById('admin-search').value.toLowerCase();
  const filtered = allAdminPlants.filter(p =>
    p.name.toLowerCase().includes(query) ||
    p.botanicalName.toLowerCase().includes(query) ||
    p.id.toString() === query
  );
  renderAdminTable(filtered.slice(0, ADMIN_PAGE_SIZE));
  displayedPlantsCount = ADMIN_PAGE_SIZE;
};

window.loadMoreAdminPlants = function () {
  const query = document.getElementById('admin-search').value.toLowerCase();
  let source = allAdminPlants;
  if (query) {
    source = allAdminPlants.filter(p =>
      p.name.toLowerCase().includes(query) ||
      p.botanicalName.toLowerCase().includes(query)
    );
  }

  const nextBatch = source.slice(displayedPlantsCount, displayedPlantsCount + ADMIN_PAGE_SIZE);
  renderAdminTable(nextBatch, true);
  displayedPlantsCount += ADMIN_PAGE_SIZE;
};

// Modal Logic
window.openEditorModal = function (plant = null) {
  const modal = document.getElementById('editorModal');
  const form = document.getElementById('plantForm');

  if (plant) {
    document.getElementById('modalTitle').textContent = 'Edit Plant: ' + plant.name;
    document.getElementById('plantId').value = plant.id;
    document.getElementById('plantName').value = plant.name;
    document.getElementById('plantBotanicalName').value = plant.botanicalName;
    document.getElementById('plantCategory').value = plant.category || '';
    document.getElementById('plantTags').value = (plant.tags || []).join(', ');
    document.getElementById('plantDescription').value = plant.description || '';
    document.getElementById('plantUses').value = (plant.medicinalUses || []).map(u => u.use).join(', ');
    document.getElementById('plantImages').value = (plant.images || []).join(', ');
  } else {
    document.getElementById('modalTitle').textContent = 'Add New Plant';
    form.reset();
    document.getElementById('plantId').value = '';
  }

  modal.classList.add('show');
};

window.closeEditorModal = function () {
  document.getElementById('editorModal').classList.remove('show');
};

window.editPlant = function (id) {
  const plant = allAdminPlants.find(p => p.id === id);
  if (plant) window.openEditorModal(plant);
};

window.deletePlant = async function (id) {
  if (confirm(`Are you sure you want to delete Plant #${id}? It will be hidden from the website.`)) {
    try {
      const docRef = window.fsDoc(window.db, 'custom_plants', id.toString());
      await window.fsSetDoc(docRef, { id: id, isDeleted: true }, { merge: true });
      alert('Plant deleted successfully!');
      window.location.reload();
    } catch (e) {
      console.error(e);
      alert('Error deleting plant');
    }
  }
};

window.savePlant = async function (e) {
  e.preventDefault();

  const submitBtn = e.target.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.textContent = "Saving to Database...";
    submitBtn.disabled = true;
  }

  try {
    const idVal = document.getElementById('plantId').value;
    const id = idVal ? parseInt(idVal) : Math.floor(Math.random() * 90000) + 10000;

    const payload = {
      id: id,
      name: document.getElementById('plantName').value.trim(),
      botanicalName: document.getElementById('plantBotanicalName').value.trim(),
      category: document.getElementById('plantCategory').value.trim(),
      tags: document.getElementById('plantTags').value.split(',').map(t => t.trim()).filter(Boolean),
      description: document.getElementById('plantDescription').value.trim(),
      medicinalUses: document.getElementById('plantUses').value.split(',').map(u => ({ use: u.trim() })).filter(u => u.use),
      images: document.getElementById('plantImages').value.split(',').map(i => i.trim()).filter(Boolean),
      updatedAt: new Date().toISOString()
    };

    const docRef = window.fsDoc(window.db, 'custom_plants', id.toString());
    
    // Add a 5 second timeout to the Firestore write so it doesn't hang forever
    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Database connection timed out. Check your Firestore Security Rules and internet connection.")), 5000));
    
    await Promise.race([
      window.fsSetDoc(docRef, payload, { merge: true }),
      timeoutPromise
    ]);

    alert('Plant saved successfully!');
    window.closeEditorModal();
    window.location.reload();

  } catch (err) {
    console.error("Save Error:", err);
    alert('Error: ' + err.message);
  } finally {
    if (submitBtn) {
      submitBtn.textContent = "Save Changes";
      submitBtn.disabled = false;
    }
  }
};
