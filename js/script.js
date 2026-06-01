// ============================================
// Virtual Herbal Garden - Main JavaScript
// ============================================

// ---- Global Plants Data ----
let PLANTS_DATA = [];

async function fetchPlants() {
  try {
    const response = await fetch('data/plants.json?v=' + new Date().getTime());
    if (!response.ok) throw new Error('Failed to fetch plant data');
    let plants = await response.json();
    
    // Merge with custom_plants from Firestore if initialized
    if (window.fsGetDocs && window.fsCollection && window.db) {
      try {
        const querySnapshot = await window.fsGetDocs(window.fsCollection(window.db, "custom_plants"));
        querySnapshot.forEach((doc) => {
          const customPlant = doc.data();
          if (customPlant.isDeleted) {
            plants = plants.filter(p => p.id !== customPlant.id);
          } else {
            const index = plants.findIndex(p => p.id === customPlant.id);
            if (index !== -1) {
              plants[index] = { ...plants[index], ...customPlant };
            } else {
              plants.unshift(customPlant);
            }
          }
        });
      } catch(e) {
        console.error("Firestore merge failed:", e);
      }
    }
    
    PLANTS_DATA = plants;
    return PLANTS_DATA;
  } catch (err) {
    console.error('Error fetching plants:', err);
    return [];
  }
}

// ---- Bookmark Feature ----
window.toggleBookmark = async function(event, plantId) {
  event.preventDefault(); 
  event.stopPropagation();
  
  if (!window.currentUser) {
    showToast('Please login to save plants!', '⚠️');
    return;
  }
  
  const btn = event.currentTarget;
  const isCurrentlySaved = window.userSavedPlants && window.userSavedPlants.includes(plantId);
  const userRef = window.fsDoc(window.db, 'users', window.currentUser.uid);
  
  try {
    if (isCurrentlySaved) {
      await window.fsSetDoc(userRef, { savedPlants: window.fsArrayRemove(plantId) }, { merge: true });
      window.userSavedPlants = window.userSavedPlants.filter(id => id !== plantId);
      btn.innerHTML = '☆';
      showToast('Removed from saved plants', '🗑️');
    } else {
      await window.fsSetDoc(userRef, { savedPlants: window.fsArrayUnion(plantId) }, { merge: true });
      if(!window.userSavedPlants) window.userSavedPlants = [];
      window.userSavedPlants.push(plantId);
      btn.innerHTML = '★';
      showToast('Added to saved plants!', '🌿');
    }
  } catch (err) {
    console.error("Bookmark error", err);
    showToast('Error saving plant', '❌');
  }
};

window.logSearchHistory = async function(query) {
  if (!window.currentUser || !query) return;
  try {
    const userRef = window.fsDoc(window.db, 'users', window.currentUser.uid);
    await window.fsSetDoc(userRef, { searchHistory: window.fsArrayUnion(query) }, { merge: true });
  } catch(e) {
    console.error("Search history error", e);
  }
};

// ---- Navigation ----
function initNavbar() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;
  
  const handleScroll = () => {
    navbar.classList.toggle('scrolled', window.scrollY > 50);
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
  
  // Hamburger menu
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');
  
  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      const isOpen = hamburger.classList.toggle('open');
      mobileMenu.classList.toggle('open', isOpen);
      hamburger.setAttribute('aria-expanded', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });
    // Close on link click
    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        hamburger.classList.remove('open');
        mobileMenu.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  // Active nav link
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a, .mobile-menu a').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPage || (currentPage === '' && href === 'index.html')) {
      link.classList.add('active');
    }
  });
}

// ---- Scroll Reveal Animations ----
function initReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        entry.target.style.transitionDelay = `${(i % 4) * 0.1}s`;
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -60px 0px' });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

// ---- Plant Card Generator ----
window.createPlantCardHTML = function(plant) {
  const tagsHtml = plant.tags
    .map(tag => `<span class="tag">${tag}</span>`)
    .join('');
    
  const isSaved = window.userSavedPlants && window.userSavedPlants.includes(plant.id);
  const bookmarkIcon = isSaved ? '★' : '☆';
  
  return `
    <div class="plant-card-image" role="img" aria-label="Illustration of ${plant.name.replace(/"/g, '&quot;')}" style="background: linear-gradient(135deg, ${plant.color}22, ${plant.color}44); ${plant.images && plant.images.length > 0 ? `background-image: url('${plant.images[0].replace(/'/g, "%27").replace(/"/g, "%22")}'); background-size: cover; background-position: center;` : ''}">
      <button class="bookmark-btn" data-id="${plant.id}" onclick="window.toggleBookmark(event, ${plant.id})" aria-label="Save plant" style="position:absolute; top:10px; right:10px; background:white; border:none; border-radius:50%; width:36px; height:36px; font-size:20px; cursor:pointer; color:var(--green-600); box-shadow:0 2px 5px rgba(0,0,0,0.2); z-index:10;">
        ${bookmarkIcon}
      </button>
      ${!plant.images || plant.images.length === 0 ? `<span aria-hidden="true" style="font-size: 4.5rem;">${plant.emoji || '🌿'}</span>` : ''}
      <span class="plant-card-category">${plant.category}</span>
    </div>
    <div class="plant-card-body">
      <h3>${plant.name}</h3>
      <p class="plant-card-botanical"><em>${plant.botanicalName}</em></p>
      <div class="plant-card-tags">${tagsHtml}</div>
      <a href="plant-details.html?id=${plant.id}" class="btn btn-primary" aria-label="View details about ${plant.name.replace(/"/g, '&quot;')}">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
        View Details
      </a>
    </div>
  `;
};

function createPlantCard(plant) {
  const card = document.createElement('div');
  card.className = 'plant-card reveal';
  card.setAttribute('role', 'article');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', `${plant.name} - ${plant.botanicalName}`);
  
  card.innerHTML = window.createPlantCardHTML(plant);

  // Keyboard navigation support
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      window.location.href = `plant-details.html?id=${plant.id}`;
    }
  });
  
  return card;
}

// ---- Toast Notification ----
function showToast(message, icon = '✦') {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<span class="toast-icon">${icon}</span> ${message}`;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// ---- HOME PAGE ----
async function initHomePage() {
  const featuredGrid = document.getElementById('featuredGrid');
  if (!featuredGrid) return;
  
  const plants = await fetchPlants();
  // Show first 6 as featured
  const featured = plants.slice(0, 6);
  
  featuredGrid.innerHTML = '';
  featured.forEach(plant => {
    featuredGrid.appendChild(createPlantCard(plant));
  });

  initReveal();

  // Hero search
  const heroSearch = document.getElementById('heroSearch');
  const heroSearchBtn = document.getElementById('heroSearchBtn');
  
  if (heroSearch) {
    const doSearch = async () => {
      const query = heroSearch.value.trim();
      if (query) {
        if (window.logSearchHistory) await window.logSearchHistory(query);
        window.location.href = `plants.html?search=${encodeURIComponent(query)}`;
      } else {
        window.location.href = 'plants.html';
      }
    };
    heroSearch.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
    if (heroSearchBtn) heroSearchBtn.addEventListener('click', doSearch);
  }

  // Animate counter numbers
  animateCounters();
}

// ---- PLANTS DIRECTORY PAGE ----
async function initPlantsPage() {
  const plantsGrid = document.getElementById('plantsGrid');
  if (!plantsGrid) return;

  const plants = await fetchPlants();
  let filteredPlants = [...plants];

  // Get URL search param
  const urlParams = new URLSearchParams(window.location.search);
  const urlSearch = urlParams.get('search') || '';

  // Search input
  const searchInput = document.getElementById('searchInput');
  const resultCount = document.getElementById('resultCount');
  
  if (searchInput && urlSearch) {
    searchInput.value = urlSearch;
    filteredPlants = filterPlants(plants, urlSearch, 'All');
  }

  // Filter buttons
  const filterBtns = document.querySelectorAll('.filter-btn');
  let activeCategory = 'All';
  let searchQuery = urlSearch;

  function filterPlants(source, query, category) {
    return source.filter(p => {
      const matchesQuery = !query || 
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.botanicalName.toLowerCase().includes(query.toLowerCase()) ||
        p.tags.some(t => t.toLowerCase().includes(query.toLowerCase()));
      const matchesCategory = category === 'All' || p.category === category;
      return matchesQuery && matchesCategory;
    });
  }

  let currentPage = 1;
  const PAGE_SIZE = 12;

  function renderPlants(plantsToShow, append = false) {
    if (!append) plantsGrid.innerHTML = '';
    
    if (plantsToShow.length === 0) {
      plantsGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🌿</div>
          <h3>No plants found</h3>
          <p>Try adjusting your search or filter criteria</p>
        </div>`;
    } else {
      const start = (currentPage - 1) * PAGE_SIZE;
      const end = start + PAGE_SIZE;
      const pagePlants = plantsToShow.slice(start, end);

      pagePlants.forEach(plant => {
        plantsGrid.appendChild(createPlantCard(plant));
      });

      let loadMoreBtn = document.getElementById('loadMoreBtn');
      if (!loadMoreBtn) {
         loadMoreBtn = document.createElement('button');
         loadMoreBtn.id = 'loadMoreBtn';
         loadMoreBtn.className = 'btn btn-outline';
         loadMoreBtn.style = 'margin: 2rem auto; display: block; grid-column: 1 / -1; width: 100%; max-width: 300px;';
         loadMoreBtn.textContent = 'Load More Plants';
         loadMoreBtn.addEventListener('click', () => {
             currentPage++;
             renderPlants(filterPlants(plants, searchQuery, activeCategory), true);
         });
         plantsGrid.parentNode.insertBefore(loadMoreBtn, plantsGrid.nextSibling);
      }
      loadMoreBtn.style.display = end < plantsToShow.length ? 'block' : 'none';
    }
    
    if (resultCount && !append) {
      resultCount.textContent = `${plantsToShow.length} plant${plantsToShow.length !== 1 ? 's' : ''} found`;
    }

    initReveal();
  }

  function update() {
    currentPage = 1;
    const results = filterPlants(plants, searchQuery, activeCategory);
    renderPlants(results, false);
  }

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      update();
    });
    searchInput.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter') {
        const query = e.target.value.trim();
        if (query && window.logSearchHistory) {
          await window.logSearchHistory(query);
        }
      }
    });
  }

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      activeCategory = btn.dataset.category;
      update();
    });
  });

  renderPlants(filteredPlants);
}

// ---- PLANT DETAILS PAGE ----
async function initPlantDetailsPage() {
  const detailContent = document.getElementById('plantDetailContent');
  if (!detailContent) return;

  const urlParams = new URLSearchParams(window.location.search);
  const plantId = parseInt(urlParams.get('id'));

  const plants = await fetchPlants();
  const plant = plants.find(p => p.id === plantId);

  if (!plant) {
    detailContent.innerHTML = `
      <div class="container" style="padding: 5rem 2rem; text-align: center;">
        <div style="font-size: 4rem; margin-bottom: 1rem;">🌿</div>
        <h2>Plant not found</h2>
        <p style="margin: 1rem 0 2rem; color: var(--text-light);">The plant you're looking for doesn't exist.</p>
        <a href="plants.html" class="btn btn-primary">Browse All Plants</a>
      </div>`;
    return;
  }

  // Update page title
  document.title = `${plant.name} | Virtual Herbal Garden`;

  // Render hero section
  const heroSection = document.getElementById('plantDetailHero');
  if (heroSection) {
    heroSection.innerHTML = `
      <div class="container">
        <div class="plant-detail-grid">
          <div class="plant-detail-info">
            <nav aria-label="Breadcrumb">
              <ol class="breadcrumb" style="display:flex;align-items:center;gap:8px;color:rgba(255,255,255,0.4);font-size:0.85rem;margin-bottom:1.5rem;list-style:none;">
                <li><a href="index.html">Home</a></li>
                <li class="breadcrumb-sep" aria-hidden="true">›</li>
                <li><a href="plants.html">Plants</a></li>
                <li class="breadcrumb-sep" aria-hidden="true">›</li>
                <li aria-current="page" style="color:rgba(255,255,255,0.7)">${plant.name}</li>
              </ol>
            </nav>
            <div class="plant-category-pill" role="text" aria-label="Category: ${plant.category}">
              <span aria-hidden="true">✦</span> ${plant.category}
            </div>
            <h1>${plant.name}</h1>
            <p class="botanical" aria-label="Botanical name: ${plant.botanicalName}"><em>${plant.botanicalName}</em></p>
            <p>${plant.description}</p>
            <div class="detail-tags" role="list" aria-label="Plant characteristics">
              ${plant.tags.map(t => `<span class="detail-tag" role="listitem">${t}</span>`).join('')}
            </div>
          </div>
          <div class="plant-detail-visual" aria-hidden="true">
            <div class="plant-main-image" style="background: linear-gradient(135deg, ${plant.color}bb, ${plant.color}66); ${plant.images && plant.images.length > 0 ? `background-image: url('${plant.images[0].replace(/'/g, "%27").replace(/"/g, "%22")}'); background-size: cover; background-position: center;` : ''}">
              ${!plant.images || plant.images.length === 0 ? `<span style="font-size:8rem;">${plant.emoji || '🌿'}</span>` : ''}
            </div>
            ${plant.images && plant.images.length > 1 ? `
            <div class="plant-image-gallery">
              ${plant.images.map((img, i) => `
                <div class="gallery-thumb ${i===0?'active':''}" role="button" aria-label="View ${plant.name} image ${i+1}" style="background-image: url('${img.replace(/'/g, "%27").replace(/"/g, "%22")}'); background-size: cover; background-position: center;" onclick="document.querySelector('.plant-main-image').style.backgroundImage = 'url(\\'${img.replace(/'/g, "%27").replace(/"/g, "%22")}\\')'; document.querySelectorAll('.gallery-thumb').forEach(t=>t.classList.remove('active')); this.classList.add('active');">
                </div>`).join('')}
            </div>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  // Render detail content
  const medicinalList = plant.medicinalUses
    .map(use => `<div class="medicinal-item"><p>${use}</p></div>`)
    .join('');

  detailContent.innerHTML = `
    <div class="container">
      <a href="plants.html" class="back-btn" aria-label="Go back to plants directory">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
        Back to Plants
      </a>
      <div class="detail-grid">
        <div class="detail-main">
          <div class="detail-section reveal">
            <h3><span aria-hidden="true">⚕️</span> Medicinal Uses</h3>
            <div class="medicinal-list" role="list" aria-label="Medicinal uses of ${plant.name}">
              ${medicinalList}
            </div>
          </div>
          <div class="detail-section reveal">
            <h3><span aria-hidden="true">🌍</span> Habitat & Distribution</h3>
            <p class="habitat-text">${plant.habitat}</p>
          </div>
          <div class="detail-section reveal">
            <h3><span aria-hidden="true">🌱</span> Cultivation Methods</h3>
            <p class="cultivation-text">${plant.cultivation}</p>
          </div>
        </div>
        <div class="detail-sidebar">
          <div class="quick-facts reveal" role="complementary" aria-label="Quick facts about ${plant.name}">
            <h3>Quick Facts</h3>
            <div class="quick-fact-item">
              <span class="qf-label">Common Name</span>
              <span class="qf-value">${plant.name}</span>
            </div>
            <div class="quick-fact-item">
              <span class="qf-label">Botanical Name</span>
              <span class="qf-value" style="font-style:italic;font-family:var(--font-display)">${plant.botanicalName}</span>
            </div>
            <div class="quick-fact-item">
              <span class="qf-label">Category</span>
              <span class="qf-value">${plant.category}</span>
            </div>
            <div class="quick-fact-item">
              <span class="qf-label">Conservation Status</span>
              <span class="qf-value">${plant.conservation_status || 'Not Evaluated'}</span>
            </div>
            ${plant.taxonomy ? `
            <div class="quick-fact-item">
              <span class="qf-label">Taxonomy</span>
              <span class="qf-value" style="font-size: 0.85rem;">Family: ${plant.taxonomy.family}<br>Order: ${plant.taxonomy.order}<br>Class: ${plant.taxonomy.class}</span>
            </div>` : ''}
            <div class="quick-fact-item">
              <span class="qf-label">Medicinal Benefits</span>
              <span class="qf-value">${plant.medicinalUses.length} documented uses</span>
            </div>
            <div class="quick-fact-item">
              <span class="qf-label">Tags</span>
              <span class="qf-value">${plant.tags.join(' · ')}</span>
            </div>
          </div>
          <div style="margin-top:1.5rem;">
            <a href="plants.html" class="btn btn-outline" style="width:100%;justify-content:center;margin-bottom:0.7rem;">Browse All Plants</a>
          </div>
        </div>
      </div>
    </div>
  `;

  initReveal();
}

// ---- ABOUT PAGE ----
function initAboutPage() {
  const statsContainer = document.getElementById('aboutStats');
  if (statsContainer) {
    animateCounters();
  }
}

// ---- Counter Animation ----
function animateCounters() {
  const counters = document.querySelectorAll('[data-count]');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseInt(el.dataset.count);
        const duration = 1500;
        const start = performance.now();
        
        const tick = (now) => {
          const elapsed = now - start;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3); // cubic ease out
          el.textContent = Math.floor(eased * target).toLocaleString();
          if (progress < 1) requestAnimationFrame(tick);
          else el.textContent = target.toLocaleString() + (el.dataset.suffix || '');
        };
        requestAnimationFrame(tick);
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.5 });
  
  counters.forEach(c => observer.observe(c));
}

// ---- Page Router ----
function initPage() {
  initNavbar();
  
  const page = window.location.pathname.split('/').pop() || 'index.html';
  
  if (page === 'index.html' || page === '') {
    initHomePage();
  } else if (page === 'plants.html') {
    initPlantsPage();
  } else if (page === 'plant-details.html') {
    initPlantDetailsPage();
  } else if (page === 'about.html') {
    initAboutPage();
    initReveal();
  }
  
  // Init reveal for all pages
  setTimeout(initReveal, 100);
}

// ---- Bootstrap ----
document.addEventListener('DOMContentLoaded', initPage);

// ---- Recent Searches Sync ----
window.renderRecentSearches = function() {
  if (!window.userSearchHistory || window.userSearchHistory.length === 0) return;
  
  // Get last 5 searches
  const latest = [...window.userSearchHistory].reverse().slice(0, 5);
  const tagsHtml = latest.map(q => `<a href="plants.html?q=${encodeURIComponent(q)}" class="recent-search-tag">${q}</a>`).join('');
  
  const heroContainer = document.getElementById('recent-searches-hero');
  if (heroContainer) heroContainer.innerHTML = tagsHtml;
  
  const dirContainer = document.getElementById('recent-searches-dir');
  if (dirContainer) dirContainer.innerHTML = tagsHtml;
};

document.addEventListener('authStateChanged', (e) => {
  if (window.renderRecentSearches) window.renderRecentSearches();
});
