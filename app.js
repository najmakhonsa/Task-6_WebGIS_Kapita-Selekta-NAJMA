// =====================================
// Translations (English, Indonesia, Japanese)
// =====================================
const i18n = {
    en: {
        title: "Shibuya Hangout Guide 🌃",
        subtitle: "Welcome to Shibuya! We've scanned the map to find the best spots for you to eat, shop, and get around.",
        filterTitle: "Interactive Filters",
        insights: "Area Insights",
        insightDesc: "Here is what we found in this boundary:",
        food: "Food & Cafes",
        shops: "Stores & Shops",
        transport: "Transit Stops",
        place: "Place",
        store: "Store"
    },
    id: {
        title: "Panduan Nongkrong Shibuya 🌃",
        subtitle: "Selamat datang di Shibuya! Kami telah memindai peta untuk menemukan tempat makan, belanja, & transportasi terbaik.",
        filterTitle: "Filter Peta",
        insights: "Wawasan Area",
        insightDesc: "Berikut yang kami temukan di area ini:",
        food: "Makanan & Kafe",
        shops: "Toko & Belanja",
        transport: "Halte & Stasiun",
        place: "Tempat",
        store: "Toko"
    },
    ja: {
        title: "渋谷お出かけガイド 🌃",
        subtitle: "渋谷へようこそ！食事、買い物、移動に最適なスポットをマップから見つけました。",
        filterTitle: "フィルター",
        insights: "エリア分析",
        insightDesc: "このエリアで見つかったもの：",
        food: "食事＆カフェ",
        shops: "お店＆ショッピング",
        transport: "駅＆バス停",
        place: "場所",
        store: "店舗"
    }
};

let currentLang = 'en';

function updateLanguage() {
    const texts = document.querySelectorAll('[data-i18n]');
    texts.forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (i18n[currentLang][key]) {
            el.innerText = i18n[currentLang][key];
        }
    });
}

document.getElementById('lang-select').addEventListener('change', (e) => {
    currentLang = e.target.value;
    updateLanguage();
    // We need to refresh popups, the easiest way is to re-render the data
    renderFeatures();
});


// =====================================
// Map Initialization
// =====================================
const map = L.map('map', { zoomControl: false }).setView([35.6580, 139.7016], 14);
L.control.zoom({ position: 'bottomright' }).addTo(map);

L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
}).addTo(map);

const colors = {
    lifestyle: '#34d399', // Neon Green (Food/Shop)
    transport: '#60a5fa', // Neon Blue
    boundary: '#475569'   // Slate
};

// =====================================
// State Management
// =====================================
let rawData = null; // Store GeoJSON to avoid re-fetching
let boundaryLayer = null;

// Layer Groups for filtering
const layers = {
    food: L.layerGroup().addTo(map),
    shop: L.layerGroup().addTo(map),
    transport: L.layerGroup().addTo(map)
};

// Filter States
const activeFilters = {
    food: true,
    shop: true,
    transport: true
};

// Insight Counters
let insightCounts = {
    food: 0,
    shop: 0,
    transport: 0
};

// =====================================
// Helpers
// =====================================
function getFriendlyCategory(props) {
    if (props.railway || props.public_transport || props.station) return 'transport';
    if (props.shop) return 'shop';
    if (props.amenity && ['restaurant', 'cafe', 'fast_food', 'food_court', 'ice_cream'].includes(props.amenity)) return 'food';
    return null;
}

function formatText(text) {
    if (!text) return "";
    return text.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

// =====================================
// Data Rendering
// =====================================
function renderFeatures() {
    if (!rawData) return;

    // Clear old layers
    layers.food.clearLayers();
    layers.shop.clearLayers();
    layers.transport.clearLayers();

    // Reset counts
    insightCounts = { food: 0, shop: 0, transport: 0 };

    L.geoJSON(rawData, {
        filter: function(feature) {
            const cat = getFriendlyCategory(feature.properties || {});
            if (!cat) return false;
            
            // Only render if the filter is active
            if (!activeFilters[cat]) return false;

            // Update insight counts for ACTIVE features
            insightCounts[cat]++;
            return true;
        },

        pointToLayer: function(feature, latlng) {
            const cat = getFriendlyCategory(feature.properties);
            const color = (cat === 'transport') ? colors.transport : colors.lifestyle;
            return L.circleMarker(latlng, {
                radius: 5.5,
                fillColor: color,
                color: '#0f172a',
                weight: 1.5,
                opacity: 1,
                fillOpacity: 0.95
            });
        },

        style: function(feature) {
            const cat = getFriendlyCategory(feature.properties);
            const color = (cat === 'transport') ? colors.transport : colors.lifestyle;
            return {
                color: color,
                weight: 1.5,
                fillColor: color,
                fillOpacity: 0.15 
            };
        },

        onEachFeature: function(feature, layer) {
            const p = feature.properties;
            const name = p.name || p["name:en"] || i18n[currentLang].place;
            const cat = getFriendlyCategory(p);
            
            let icon = "📍";
            let typeName = i18n[currentLang].place;

            if (cat === 'shop') {
                icon = "🛍️";
                typeName = formatText(p.shop) + " " + i18n[currentLang].store;
            } else if (cat === 'food') {
                icon = "🍔";
                typeName = formatText(p.amenity);
            } else if (cat === 'transport') {
                icon = "🚆";
                typeName = i18n[currentLang].transport;
            }

            const popupHTML = `
                <div class="custom-popup">
                    <div class="popup-icon">${icon}</div>
                    <div class="popup-info">
                        <h4>${name}</h4>
                        <p>${typeName}</p>
                    </div>
                </div>
            `;
            
            // Add to corresponding layer group instead of map directly
            layer.bindPopup(popupHTML);
            layers[cat].addLayer(layer);
        }
    });

    // Update UI Dashboard
    document.getElementById('stat-food').innerText = insightCounts.food;
    document.getElementById('stat-shop').innerText = insightCounts.shop;
    document.getElementById('stat-transport').innerText = insightCounts.transport;
}

// =====================================
// Fetch Data Initially
// =====================================
async function loadData() {
    try {
        const boundaryRes = await fetch('data/clipping_boundary.geojson');
        if (boundaryRes.ok) {
            const boundaryData = await boundaryRes.json();
            boundaryLayer = L.geoJSON(boundaryData, {
                style: {
                    color: colors.boundary,
                    weight: 2,
                    dashArray: '6, 8',
                    fillColor: 'transparent'
                },
                interactive: false 
            }).addTo(map);
            map.fitBounds(boundaryLayer.getBounds(), { padding: [50, 50], animate: true });
        }

        const dataRes = await fetch('data/Shibuya.geojson');
        if (dataRes.ok) {
            rawData = await dataRes.json();
            renderFeatures();
        }
    } catch (error) {
        console.error("Failed to load map data:", error);
    }
}

// =====================================
// Filter Interaction Logic
// =====================================
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const target = e.currentTarget;
        const filterKey = target.getAttribute('data-filter');
        
        // Toggle State
        activeFilters[filterKey] = !activeFilters[filterKey];
        
        // Toggle UI Class
        if (activeFilters[filterKey]) {
            target.classList.add('active');
        } else {
            target.classList.remove('active');
        }
        
        // Re-render Data
        renderFeatures();
    });
});

// Init
updateLanguage();
loadData();
