/**
 * CARE CONNECT - CORE INTERACTIVITY ENGINE
 * Highly optimized SPA routing, state management, animations, and crisis simulators.
 */

document.addEventListener('DOMContentLoaded', () => {

    // ==========================================
    // 1. GLOBAL STATE & VARIABLES
    // ==========================================
    const state = {
        currentTheme: localStorage.getItem('careconnect-theme') || 'light',
        currentView: 'home-view',
        activeSosInterval: null,
        sosTimeout: null,
        sosHoldDuration: 3000, // 3 seconds to hold
        sosHoldTimer: null,
        sosProgress: 0,
        isTrackingActive: false,
        sosTrackingMapState: {
            map: null,
            userMarker: null,
            ambulanceMarker: null,
            hospitalMarker: null,
            routeLine: null,
            watchId: null,
            nearestHospital: null,
            ambulanceRef: null
        },
        patientCoords: null,
        ambulanceCoords: { lat: 11.0180, lng: 76.9540 },
        ambulancePulseTimer: null,
        ambulanceFetchTimer: null,
        liveMapState: {
            map: null,
            userMarker: null,
            routeLine: null,
            hospitalMarkers: [],
            selectedHospital: null,
            watchId: null
        },
        trackingInterval: null,
        testimonialIndex: 0,
        audioContext: null,
        sirenOscillator: null,
        sirenGains: null,
        sirenInterval: null,
        sirenActive: false
    };

    // DOM Elements Cache
    const preloader = document.getElementById('preloader');
    const header = document.querySelector('.navbar-header');
    const themeToggleBtn = document.getElementById('theme-toggle');
    const navLinksList = document.querySelector('.nav-links');
    const mobileNavToggle = document.querySelector('.mobile-nav-toggle');
    const navBackdrop = document.getElementById('nav-backdrop');
    const viewSections = document.querySelectorAll('.view-section');
    
    // ==========================================
    // 2. PRELOADER & SETUP
    // ==========================================
    // Simulate initial telemetry initialization
    setTimeout(() => {
        if (preloader) {
            preloader.classList.add('fade-out');
            setTimeout(() => preloader.remove(), 600);
        }
        initCounterAnimations();
    }, 1500);

    // Set Saved Theme
    document.body.className = state.currentTheme + '-mode';

    // Sticky Navbar scroll detector
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('sticky');
        } else {
            header.classList.remove('sticky');
        }
    });

    // ==========================================
    // 3. SPA ROUTING SYSTEM (VIEWS SWAP)
    // ==========================================
    function switchView(targetViewId) {
        if (!targetViewId) return;
        
        // Remove active class from all sections
        viewSections.forEach(section => {
            section.classList.remove('active-view');
        });

        // Add active class to target section
        const targetSection = document.getElementById(targetViewId);
        if (targetSection) {
            targetSection.classList.add('active-view');
            state.currentView = targetViewId;
            
            // Sync navigation active indicator
            const navAnchors = document.querySelectorAll('.nav-links a');
            navAnchors.forEach(anchor => {
                const parentLi = anchor.parentElement;
                if (anchor.getAttribute('data-view') === targetViewId) {
                    parentLi.classList.add('active');
                } else {
                    parentLi.classList.remove('active');
                }
            });

            // Close mobile menu if active
            closeMobileMenu();
            const barsIcon = mobileNavToggle.querySelector('i');
            if (barsIcon) {
                barsIcon.className = 'fa-solid fa-bars';
            }

            // Trigger scroll to top on switch
            window.scrollTo({ top: 0, behavior: 'smooth' });

            // Specific View Activations
            if (targetViewId === 'home-view') {
                setTimeout(initCounterAnimations, 300);
            }
            
            showToast(`Connected to ${targetSection.querySelector('h1')?.textContent.split(' | ')[0] || targetViewId.replace('-view','').toUpperCase()}`, 'info');
        }
    }

    // Intercept clicks on links that control view swaps
    document.body.addEventListener('click', (e) => {
        const link = e.target.closest('[data-view]');
        if (link) {
            e.preventDefault();
            const viewId = link.getAttribute('data-view');
            
            // Handle specific sub-navigation filter overrides
            const docFilter = link.getAttribute('data-filter');
            if (docFilter) {
                // Pre-filter doctors tab
                const docSpecTabs = document.querySelectorAll('.spec-tab');
                docSpecTabs.forEach(t => {
                    if(t.getAttribute('data-spec') === docFilter) {
                        t.click();
                    }
                });
            }
            
            switchView(viewId);
        }
    });

    function closeMobileMenu() {
        if (navLinksList) navLinksList.classList.remove('mobile-active');
        document.body.classList.remove('nav-open');
        if (mobileNavToggle) {
            const icon = mobileNavToggle.querySelector('i');
            if (icon) icon.className = 'fa-solid fa-bars';
        }
    }

    function openMobileMenu() {
        if (navLinksList) navLinksList.classList.add('mobile-active');
        document.body.classList.add('nav-open');
        if (mobileNavToggle) {
            const icon = mobileNavToggle.querySelector('i');
            if (icon) icon.className = 'fa-solid fa-xmark';
        }
    }

    // Mobile Navbar Menu Toggle
    if (mobileNavToggle) {
        mobileNavToggle.addEventListener('click', () => {
            if (navLinksList.classList.contains('mobile-active')) {
                closeMobileMenu();
            } else {
                openMobileMenu();
            }
        });
    }

    if (navBackdrop) {
        navBackdrop.addEventListener('click', closeMobileMenu);
    }

    document.querySelectorAll('.nav-links a').forEach((link) => {
        link.addEventListener('click', () => {
            if (window.innerWidth < 1024) closeMobileMenu();
        });
    });

    // ==========================================
    // 4. THEME TOGGLER INTERACTION
    // ==========================================
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            if (state.currentTheme === 'light') {
                state.currentTheme = 'dark';
                document.body.className = 'dark-mode';
                showToast('Dark Mode Activated', 'success');
            } else {
                state.currentTheme = 'light';
                document.body.className = 'light-mode';
                showToast('Light Mode Activated', 'success');
            }
            localStorage.setItem('careconnect-theme', state.currentTheme);
        });
    }

    // ==========================================
    // 5. STATS ROLL-UP COUNTER ANIMATION
    // ==========================================
    function initCounterAnimations() {
        const counters = document.querySelectorAll('.counter');
        const speed = 200; // lower number = faster speed

        counters.forEach(counter => {
            const updateCount = () => {
                const target = parseFloat(counter.getAttribute('data-target'));
                const count = parseFloat(counter.innerText);
                
                // Determine increment size (integers vs decimals)
                const isDecimal = target % 1 !== 0;
                const increment = isDecimal ? target / speed : Math.ceil(target / speed);
                
                if (count < target) {
                    const newCount = isDecimal ? (count + increment).toFixed(1) : count + increment;
                    counter.innerText = newCount;
                    setTimeout(updateCount, 10);
                } else {
                    counter.innerText = target;
                }
            };
            counter.innerText = '0';
            updateCount();
        });
    }

    // Use intersection observer to restart counters when dashboard scrolls into view
    const observerOptions = { threshold: 0.1 };
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                initCounterAnimations();
            }
        });
    }, observerOptions);

    const statsDashboard = document.querySelector('.stats-dashboard');
    if (statsDashboard) {
        observer.observe(statsDashboard);
    }

    const revealElements = document.querySelectorAll('.reveal-on-scroll');
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });

    revealElements.forEach((element) => revealObserver.observe(element));

    // ==========================================
    // 6. LIVE HOSPITAL MAP & ROUTE TRACKING
    // ==========================================
    function toRad(value) {
        return value * (Math.PI / 180);
    }

    function haversineKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = toRad(lat2 - lat1);
        const dLon = toRad(lon2 - lon1);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(a));
    }

    function createMarkerIcon(type) {
        const size = type === 'user' ? [28, 28] : [22, 22];
        const className = type === 'user' ? 'map-pin-user-icon' : 'map-pin-hospital-icon';
        return L.divIcon({
            html: `<span class="${className}" style="display:block;width:${size[0]}px;height:${size[1]}px;"></span>`,
            className: 'leaflet-marker-custom',
            iconSize: size,
            iconAnchor: [size[0] / 2, size[1] / 2]
        });
    }

    function getNearbyHospitals(lat, lng) {
        // Check if coords are close to Coimbatore (default coordinates or offset)
        const isNearCoimbatore = Math.abs(lat - 11.0168) < 0.25 && Math.abs(lng - 76.9558) < 0.25;
        
        let seedHospitals = [];
        if (isNearCoimbatore) {
            seedHospitals = [
                { name: 'Kovai Medical Center & Hospital (KMCH)', phone: '0422-4322000', icu: 'ICU Beds: 12 Free (82% occupied)', lat: 11.0428, lng: 77.0425, spec: 'Cardiology, Emergency ER, Trauma Room, ICU' },
                { name: 'Ganga Medical Centre & Hospital', phone: '0422-2223000', icu: 'ICU Beds: 8 Free (75% occupied)', lat: 11.0223, lng: 76.9515, spec: 'Orthopedic ER, Plastic Surgery, Trauma Center' },
                { name: 'PSG Hospitals', phone: '0422-2570170', icu: 'ICU Beds: 20 Free (60% occupied)', lat: 11.0401, lng: 77.0285, spec: 'Pediatric ER, Cardiac ICU, Trauma & Triage' },
                { name: 'KG Hospital', phone: '0422-2212121', icu: 'ICU Beds: 15 Free (68% occupied)', lat: 11.0022, lng: 76.9658, spec: 'Advanced Critical Care, Cardiology, Trauma Wing' },
                { name: 'Sri Ramakrishna Hospital', phone: '0422-4500000', icu: 'ICU Beds: 6 Free (85% occupied)', lat: 11.0201, lng: 76.9745, spec: 'Multi-speciality ER, Oncology, ICU Unit' }
            ];
        } else {
            // Relative generator for custom tracked positions
            seedHospitals = [
                { name: 'Local Trauma & General Hospital', phone: '1800-555-0111', icu: 'ICU Beds: 4 Free (88% occupied)', lat: lat + 0.015, lng: lng + 0.010, spec: 'Trauma ER, ICU, General Medicine' },
                { name: 'St. Mary Specialty Care Hospital', phone: '1800-555-0112', icu: 'ICU Beds: 9 Free (65% occupied)', lat: lat - 0.012, lng: lng + 0.018, spec: 'Neurology, Stroke Center, Burns Wing' },
                { name: 'Metro Cardiac & ICU Clinic', phone: '1800-555-0113', icu: 'ICU Beds: 14 Free (50% occupied)', lat: lat + 0.022, lng: lng - 0.008, spec: 'Advanced Cardiac Care, Thoracic ER' },
                { name: 'Community Medical Center', phone: '1800-555-0114', icu: 'ICU Beds: 11 Free (70% occupied)', lat: lat - 0.018, lng: lng - 0.015, spec: 'Pediatric ER, ICU, General Trauma' }
            ];
        }

        return seedHospitals.map((hospital, index) => ({
            ...hospital,
            distance: haversineKm(lat, lng, hospital.lat, hospital.lng).toFixed(1),
            eta: Math.max(4, Math.ceil(haversineKm(lat, lng, hospital.lat, hospital.lng) * 2.2)),
            id: index + 1
        })).sort((a, b) => a.distance - b.distance);
    }

    function renderHospitalCards(hospitals) {
        const list = document.getElementById('hospitals-list');
        if (!list) return;

        list.innerHTML = hospitals.map((hospital) => `
            <article class="hospital-item glass-card" data-id="${hospital.id}" data-distance="${hospital.distance}" data-name="${hospital.name}" data-phone="${hospital.phone}" data-icu="${hospital.icu}" data-lat="${hospital.lat}" data-lng="${hospital.lng}">
                <div class="card-header-badge">
                    <span class="badge-status ${Number(hospital.distance) < 4 ? 'safe' : 'alert'}">${hospital.icu}</span>
                    <span class="badge-dist"><i class="fa-solid fa-location-arrow"></i> ${hospital.distance} km</span>
                </div>
                <h3>${hospital.name}</h3>
                <p class="hospital-specialties"><i class="fa-solid fa-heart-pulse"></i> ICU • Trauma • Emergency Imaging</p>
                <p class="hospital-address"><i class="fa-solid fa-map-pin"></i> ${hospital.distance} km from your current position</p>
                <div class="hospital-footer-actions">
                    <a href="tel:${hospital.phone}" class="btn btn-sm btn-outline"><i class="fa-solid fa-phone"></i> Call ER</a>
                    <button class="btn btn-sm btn-primary get-route-btn" type="button">Directions</button>
                </div>
            </article>
        `).join('');
    }

    function updateRouteOverlay(hospital) {
        const routeOverlay = document.getElementById('route-overlay-details');
        if (!routeOverlay) return;
        routeOverlay.innerHTML = `
            <h6 style="color: var(--emergency);"><i class="fa-solid fa-route"></i> Route to ${hospital.name}</h6>
            <p>Distance: ${hospital.distance} km • ETA: ${hospital.eta} min • Phone: ${hospital.phone}</p>
        `;
    }

    function drawRouteToHospital(hospital) {
        const { map, userMarker, routeLine } = state.liveMapState;
        if (!map || !userMarker || !hospital) return;

        if (routeLine) map.removeLayer(routeLine);

        state.liveMapState.routeLine = L.polyline([
            [userMarker.getLatLng().lat, userMarker.getLatLng().lng],
            [hospital.lat, hospital.lng]
        ], {
            color: '#38bdf8',
            weight: 4,
            opacity: 0.95,
            dashArray: '8, 6'
        }).addTo(map);

        map.fitBounds([[userMarker.getLatLng().lat, userMarker.getLatLng().lng], [hospital.lat, hospital.lng]], { padding: [40, 40] });
        updateRouteOverlay(hospital);
        showToast(`Route updated to ${hospital.name}`, 'success');
    }

    function updateLiveMap(lat, lng) {
        const map = state.liveMapState.map;
        if (!map) return;

        if (!state.liveMapState.userMarker) {
            state.liveMapState.userMarker = L.marker([lat, lng], { icon: createMarkerIcon('user') }).addTo(map);
        } else {
            state.liveMapState.userMarker.setLatLng([lat, lng]);
        }

        const isCoimbatoreDefault = Math.abs(lat - 11.0168) < 0.001 && Math.abs(lng - 76.9558) < 0.001;
        state.liveMapState.userMarker.bindPopup(isCoimbatoreDefault ? 'Default: Coimbatore City Center' : 'Your Live Coordinates');
        map.setView([lat, lng], 13);

        const hospitals = getNearbyHospitals(lat, lng);
        renderHospitalCards(hospitals);

        state.liveMapState.hospitalMarkers.forEach(marker => map.removeLayer(marker));
        state.liveMapState.hospitalMarkers = hospitals.map((hospital) => {
            const marker = L.marker([hospital.lat, hospital.lng], { icon: createMarkerIcon('hospital') }).addTo(map);
            marker.bindPopup(`<strong>${hospital.name}</strong><br/>Distance: ${hospital.distance} km<br/>${hospital.icu}<br/>Phone: ${hospital.phone}<br/><button class="btn btn-sm btn-primary route-chip" data-hospital-id="${hospital.id}">Directions</button>`);
            marker.on('click', () => {
                state.liveMapState.selectedHospital = hospital;
                drawRouteToHospital(hospital);
            });
            return marker;
        });

        if (state.liveMapState.selectedHospital) {
            const selected = hospitals.find(h => h.name === state.liveMapState.selectedHospital.name);
            if (selected) drawRouteToHospital(selected);
        }
    }

    function initSosLiveMap() {
        const mapEl = document.getElementById('sos-live-map');
        if (!mapEl || typeof L === 'undefined') return;

        if (!state.sosTrackingMapState.map) {
            state.sosTrackingMapState.map = L.map('sos-live-map', {
                zoomControl: true,
                preferCanvas: true,
                zoomAnimation: true
            }).setView([11.0168, 76.9558], 13);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; OpenStreetMap contributors'
            }).addTo(state.sosTrackingMapState.map);
        }
    }

    function createAmbulanceIcon() {
        return L.divIcon({
            html: '<span class="ambulance-live-marker"></span>',
            className: 'leaflet-marker-custom',
            iconSize: [28, 28],
            iconAnchor: [14, 14]
        });
    }

    function createPatientIcon() {
        return L.divIcon({
            html: '<span class="patient-live-marker"></span>',
            className: 'leaflet-marker-custom',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        });
    }

    function calculateDistanceKm(lat1, lng1, lat2, lng2) {
        const R = 6371;
        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(a));
    }

    function updateTrackingDashboard(ambulanceLat, ambulanceLng, patientLat, patientLng) {
        const distance = calculateDistanceKm(patientLat, patientLng, ambulanceLat, ambulanceLng);
        const eta = Math.max(3, Math.ceil(distance * 2.4));
        const speed = Math.max(18, Math.round(distance * 18 + 18));

        const etaVal = document.getElementById('tracking-eta-val');
        const distVal = document.getElementById('tracking-distance-val');
        const crewId = document.getElementById('tracking-crew-id');
        const crewContact = document.getElementById('tracking-crew-contact');

        if (etaVal) etaVal.textContent = `${eta} mins`;
        if (distVal) distVal.textContent = `Distance: ${distance.toFixed(1)} km`;
        if (crewId) crewId.textContent = `Crew ID: ER-Ambulance #12 • Speed ${speed} km/h`;
        if (crewContact) crewContact.innerHTML = `<i class="fa-solid fa-phone"></i> +91 422 432 2000`;
    }

    function drawEmergencyRoute(patientLat, patientLng, ambulanceLat, ambulanceLng) {
        const map = state.sosTrackingMapState.map;
        if (!map) return;

        if (state.sosTrackingMapState.routeLine) map.removeLayer(state.sosTrackingMapState.routeLine);

        state.sosTrackingMapState.routeLine = L.polyline([[patientLat, patientLng], [ambulanceLat, ambulanceLng]], {
            color: '#f43f5e',
            weight: 5,
            opacity: 0.95,
            dashArray: '7, 6'
        }).addTo(map);

        map.fitBounds([[patientLat, patientLng], [ambulanceLat, ambulanceLng]], { padding: [45, 45] });
    }

    function updateSosTrackingMap(patientLat, patientLng, ambulanceLat = state.ambulanceCoords.lat, ambulanceLng = state.ambulanceCoords.lng) {
        const map = state.sosTrackingMapState.map;
        if (!map) return;

        if (!state.sosTrackingMapState.userMarker) {
            state.sosTrackingMapState.userMarker = L.marker([patientLat, patientLng], { icon: createPatientIcon() }).addTo(map);
        } else {
            state.sosTrackingMapState.userMarker.setLatLng([patientLat, patientLng]);
        }

        if (!state.sosTrackingMapState.ambulanceMarker) {
            state.sosTrackingMapState.ambulanceMarker = L.marker([ambulanceLat, ambulanceLng], { icon: createAmbulanceIcon() }).addTo(map);
        } else {
            state.sosTrackingMapState.ambulanceMarker.setLatLng([ambulanceLat, ambulanceLng]);
        }

        state.sosTrackingMapState.userMarker.bindPopup('Patient GPS • Live location');
        state.sosTrackingMapState.ambulanceMarker.bindPopup('Ambulance ER-12 • Firebase live feed');

        drawEmergencyRoute(patientLat, patientLng, ambulanceLat, ambulanceLng);
        updateTrackingDashboard(ambulanceLat, ambulanceLng, patientLat, patientLng);

        const trackingStatus = document.getElementById('tracking-status-text');
        if (trackingStatus) trackingStatus.textContent = 'Patient and ambulance markers are live on Coimbatore map. Route and ETA update every refresh.';
    }

    function simulateAmbulanceFeed(patientLat, patientLng) {
        const baseLat = patientLat || 11.0168;
        const baseLng = patientLng || 76.9558;
        const driftLat = Math.sin(Date.now() / 1400) * 0.0013;
        const driftLng = Math.cos(Date.now() / 1200) * 0.0011;

        state.ambulanceCoords = {
            lat: baseLat + 0.006 + driftLat,
            lng: baseLng - 0.003 + driftLng
        };

        updateSosTrackingMap(baseLat, baseLng, state.ambulanceCoords.lat, state.ambulanceCoords.lng);
    }

    function fetchAmbulanceFeed(patientLat, patientLng) {
        const url = (window.FIREBASE_RTDB_URL || 'https://careconnect-demo-default-rtdb.firebaseio.com')
            .replace(/\/+$/, '') + '/ambulance/active.json?ts=' + Date.now();

        fetch(url)
            .then(res => res.ok ? res.json() : null)
            .then(data => {
                if (data && typeof data.lat === 'number' && typeof data.lng === 'number') {
                    state.ambulanceCoords = { lat: data.lat, lng: data.lng };
                    updateSosTrackingMap(patientLat, patientLng, data.lat, data.lng);
                } else {
                    simulateAmbulanceFeed(patientLat, patientLng);
                }
            })
            .catch(() => simulateAmbulanceFeed(patientLat, patientLng));
    }

    function toRad(value) {
        return value * (Math.PI / 180);
    }

    function haversineKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const dLat = toRad(lat2 - lat1);
        const dLon = toRad(lon2 - lon1);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(a));
    }

    function createSosIcon(type) {
        const size = type === 'user' ? [30, 30] : [24, 24];
        const className = type === 'user' ? 'map-pin-user-icon' : 'map-pin-hospital-icon';
        return L.divIcon({
            html: `<span class="${className}" style="display:block;width:${size[0]}px;height:${size[1]}px;"></span>`,
            className: 'leaflet-marker-custom',
            iconSize: size,
            iconAnchor: [size[0] / 2, size[1] / 2]
        });
    }

    function getSosHospitals(lat, lng) {
        const candidates = [
            { name: 'Northcare Trauma Center', phone: '1800-555-0111', icu: 'ICU 82% occupied', lat: lat + 0.018, lng: lng + 0.012 },
            { name: 'Metro Emergency Hospital', phone: '1800-555-0112', icu: 'ICU 65% occupied', lat: lat - 0.015, lng: lng + 0.025 },
            { name: 'Harbor Critical Care', phone: '1800-555-0113', icu: 'ICU 48% occupied', lat: lat + 0.028, lng: lng - 0.010 },
            { name: 'Summit Cardiac Institute', phone: '1800-555-0114', icu: 'ICU 58% occupied', lat: lat - 0.024, lng: lng - 0.020 }
        ];

        return candidates.map((hospital) => ({
            ...hospital,
            distance: haversineKm(lat, lng, hospital.lat, hospital.lng),
            eta: Math.max(4, Math.ceil(haversineKm(lat, lng, hospital.lat, hospital.lng) * 2.2))
        })).sort((a, b) => a.distance - b.distance);
    }

    function updateSosTrackingMap(lat, lng) {
        const map = state.sosTrackingMapState.map;
        if (!map) return;

        if (!state.sosTrackingMapState.userMarker) {
            state.sosTrackingMapState.userMarker = L.marker([lat, lng], { icon: createSosIcon('user') }).addTo(map);
        } else {
            state.sosTrackingMapState.userMarker.setLatLng([lat, lng]);
        }

        state.sosTrackingMapState.userMarker.bindPopup('You are here • Live GPS');

        const hospitals = getSosHospitals(lat, lng);
        state.sosTrackingMapState.nearestHospital = hospitals[0];

        if (state.sosTrackingMapState.hospitalMarker) map.removeLayer(state.sosTrackingMapState.hospitalMarker);
        if (state.sosTrackingMapState.routeLine) map.removeLayer(state.sosTrackingMapState.routeLine);

        state.sosTrackingMapState.hospitalMarker = L.marker([hospitals[0].lat, hospitals[0].lng], { icon: createSosIcon('hospital') }).addTo(map);
        state.sosTrackingMapState.hospitalMarker.bindPopup(`<strong>${hospitals[0].name}</strong><br/>ICU: ${hospitals[0].icu}<br/>Phone: ${hospitals[0].phone}`);

        state.sosTrackingMapState.routeLine = L.polyline([[lat, lng], [hospitals[0].lat, hospitals[0].lng]], {
            color: '#38bdf8',
            weight: 4,
            opacity: 0.95,
            dashArray: '6, 5'
        }).addTo(map);

        map.fitBounds([[lat, lng], [hospitals[0].lat, hospitals[0].lng]], { padding: [50, 50] });

        const etaVal = document.getElementById('tracking-eta-val');
        const distVal = document.getElementById('tracking-distance-val');
        if (etaVal) etaVal.textContent = `${hospitals[0].eta} mins`;
        if (distVal) distVal.textContent = `Distance: ${hospitals[0].distance.toFixed(1)} km`;
        if (trackingStatus) trackingStatus.textContent = `Ambulance route active to ${hospitals[0].name}. Live GPS position updating.`;
    }

    function initLiveTrackingMap() {
        const mapEl = document.getElementById('live-map');
        if (!mapEl || typeof L === 'undefined') return;

        // Default Coimbatore coords
        const coimbatoreCoords = [11.0168, 76.9558];

        if (!state.liveMapState.map) {
            state.liveMapState.map = L.map('live-map', { 
                zoomControl: true, 
                preferCanvas: true 
            }).setView(coimbatoreCoords, 13);
            
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; OpenStreetMap contributors'
            }).addTo(state.liveMapState.map);
        }

        // Initialize display centered on Coimbatore without locating automatically
        updateLiveMap(coimbatoreCoords[0], coimbatoreCoords[1]);
    }

    function trackUserLocation() {
        if (!navigator.geolocation) {
            showToast('Geolocation is not supported on this browser. Displaying Coimbatore region.', 'warning');
            updateLiveMap(11.0168, 76.9558);
            return;
        }

        showToast('Requesting GPS permission...', 'info');

        navigator.geolocation.getCurrentPosition((position) => {
            const { latitude, longitude } = position.coords;
            updateLiveMap(latitude, longitude);
            showToast('Live tracking active. Map centered relative to your coordinates.', 'success');
        }, (error) => {
            console.warn('Geolocation error:', error);
            showToast('Location access denied. Automatically centered on Coimbatore city center.', 'warning');
            updateLiveMap(11.0168, 76.9558);
        }, { enableHighAccuracy: true, timeout: 10000 });
    }

    document.getElementById('live-map-locate-btn')?.addEventListener('click', () => {
        trackUserLocation();
    });

    document.getElementById('live-map-nearest-btn')?.addEventListener('click', () => {
        const hospitals = document.querySelectorAll('.hospital-item');
        if (!hospitals.length) return;
        const nearest = [...hospitals].sort((a, b) => parseFloat(a.getAttribute('data-distance')) - parseFloat(b.getAttribute('data-distance')))[0];
        nearest?.click();
    });

    document.body.addEventListener('click', (event) => {
        const card = event.target.closest('.hospital-item');
        if (card) {
            document.querySelectorAll('.hospital-item').forEach(item => item.classList.remove('active-hosp'));
            card.classList.add('active-hosp');
            state.liveMapState.selectedHospital = {
                id: Number(card.getAttribute('data-id')),
                name: card.getAttribute('data-name'),
                phone: card.getAttribute('data-phone'),
                icu: card.getAttribute('data-icu'),
                lat: parseFloat(card.getAttribute('data-lat')),
                lng: parseFloat(card.getAttribute('data-lng')),
                distance: card.getAttribute('data-distance'),
                eta: Math.max(4, Math.ceil(parseFloat(card.getAttribute('data-distance')) * 2.2))
            };
            drawRouteToHospital(state.liveMapState.selectedHospital);
        }

        if (event.target.closest('.route-chip')) {
            event.preventDefault();
            const id = Number(event.target.closest('.route-chip').getAttribute('data-hospital-id'));
            const hospital = document.querySelector(`.hospital-item[data-id="${id}"]`);
            hospital?.click();
        }

        if (event.target.classList.contains('get-route-btn')) {
            event.preventDefault();
            event.target.closest('.hospital-item')?.click();
        }
    });

    initLiveTrackingMap();

    const filterTabs = document.querySelectorAll('.filter-tab');
    filterTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            filterTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            const filterType = tab.getAttribute('data-filter');

            document.querySelectorAll('.hospital-item').forEach(card => {
                const occupancy = parseInt(card.getAttribute('data-icu')?.match(/\d+/)?.[0] || '0');
                const distance = parseFloat(card.getAttribute('data-distance'));

                if (filterType === 'all') {
                    card.style.display = 'block';
                } else if (filterType === 'low-occupancy') {
                    if (occupancy < 80) {
                        card.style.display = 'block';
                    } else {
                        card.style.display = 'none';
                    }
                } else if (filterType === 'close') {
                    if (distance <= 5.0) {
                        card.style.display = 'block';
                    } else {
                        card.style.display = 'none';
                    }
                }
            });
        });
    });

    // ==========================================
    // 7. TESTIMONIAL SLIDER CAROUSEL
    // ==========================================
    const testSlides = document.querySelectorAll('.test-slide');
    const testDots = document.querySelectorAll('.testimonial-dots .dot');

    function showTestimonial(index) {
        testSlides.forEach((slide, i) => {
            slide.classList.remove('active');
            testDots[i].classList.remove('active');
        });
        
        testSlides[index].classList.add('active');
        testDots[index].classList.add('active');
        state.testimonialIndex = index;

        // Animate slide shifts
        const container = document.querySelector('.testimonial-container');
        if (container) {
            container.style.transform = `translateX(-${index * 100}%)`;
        }
    }

    testDots.forEach(dot => {
        dot.addEventListener('click', () => {
            const index = parseInt(dot.getAttribute('data-index'));
            showTestimonial(index);
        });
    });

    // Auto loop slide
    setInterval(() => {
        let nextIndex = state.testimonialIndex + 1;
        if (nextIndex >= testSlides.length) {
            nextIndex = 0;
        }
        if(testSlides.length > 0) {
            showTestimonial(nextIndex);
        }
    }, 5000);

    // ==========================================
    // 8. FAQS COLLAPSIBLE ACCORDION
    // ==========================================
    const faqItems = document.querySelectorAll('.faq-item');

    faqItems.forEach(item => {
        const question = item.querySelector('.faq-question');
        question.addEventListener('click', () => {
            const isOpen = item.classList.contains('faq-open');
            
            // Close other FAQs
            faqItems.forEach(f => f.classList.remove('faq-open'));
            
            if (!isOpen) {
                item.classList.add('faq-open');
            }
        });
    });

    // ==========================================
    // 9. CRISIS SOS PANIC TRIGGERS & TRACKING
    // ==========================================
    const sosPanicBtn = document.getElementById('sos-panic-btn');
    const sosCountdownText = document.getElementById('sos-countdown-feedback');
    const stopAlarmBtn = document.getElementById('stop-alarm-btn');
    const emergencyPopup = document.getElementById('emergency-popup');
    const closeEmergencyPopupBtn = document.getElementById('close-emergency-popup');
    const trackingPanel = document.getElementById('ambulance-tracking-panel');
    const trackingStatus = document.getElementById('tracking-status-text');
    const cancelSosBtn = document.getElementById('cancel-sos-btn');
    const locateMeBtn = document.getElementById('locate-me-btn');
    const liveLocationInput = document.getElementById('live-location');
    const sosForm = document.getElementById('sos-request-form');

    // Simulate location retrieval
    if (locateMeBtn && liveLocationInput) {
        locateMeBtn.addEventListener('click', () => {
            liveLocationInput.value = "Acquiring secure GPS satellite lock...";
            showToast('Querying GPS coordinates...', 'info');
            setTimeout(() => {
                liveLocationInput.value = "Lat: 40.7128° N, Lng: 74.0060° W | 120 Federal Plaza, NY";
                showToast('Precise location secured via telemetry.', 'success');
            }, 1200);
        });
    }

    function ensureAudioContext() {
        if (!state.audioContext) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            state.audioContext = new AudioCtx();
        }
        if (state.audioContext.state === 'suspended') {
            state.audioContext.resume();
        }
        return state.audioContext;
    }

    function stopAmbulanceSiren() {
        if (state.sirenInterval) {
            clearInterval(state.sirenInterval);
            state.sirenInterval = null;
        }

        const nodes = Array.isArray(state.sirenOscillator) ? state.sirenOscillator : [state.sirenOscillator];
        nodes.forEach(node => {
            if (!node) return;
            try { node.stop(); } catch (err) {}
            try { node.disconnect(); } catch (err) {}
        });

        if (state.sirenGains) {
            state.sirenGains.forEach(gain => {
                try { gain.disconnect(); } catch (err) {}
            });
        }

        state.sirenOscillator = null;
        state.sirenGains = null;
        state.sirenActive = false;
        if (sosPanicBtn) {
            sosPanicBtn.classList.remove('sos-active');
            sosPanicBtn.setAttribute('aria-pressed', 'false');
        }
        if (sosCountdownText) {
            sosCountdownText.textContent = '';
        }
    }

    function startAmbulanceSiren() {
        stopAmbulanceSiren();

        const context = ensureAudioContext();
        if (!context) return;

        const now = context.currentTime;
        const highOsc = context.createOscillator();
        const lowOsc = context.createOscillator();
        const highGain = context.createGain();
        const lowGain = context.createGain();
        const tremolo = context.createOscillator();
        const tremoloGain = context.createGain();

        highOsc.type = 'sawtooth';
        lowOsc.type = 'square';
        highOsc.frequency.setValueAtTime(880, now);
        lowOsc.frequency.setValueAtTime(650, now);

        highGain.gain.setValueAtTime(0.0001, now);
        lowGain.gain.setValueAtTime(0.0001, now);
        highGain.gain.exponentialRampToValueAtTime(0.018, now + 0.03);
        lowGain.gain.exponentialRampToValueAtTime(0.014, now + 0.03);

        tremolo.type = 'sine';
        tremolo.frequency.value = 4.5;
        tremoloGain.gain.value = 180;

        highOsc.connect(highGain);
        lowOsc.connect(lowGain);
        highGain.connect(context.destination);
        lowGain.connect(context.destination);

        tremolo.connect(tremoloGain);
        tremoloGain.connect(highOsc.frequency);
        tremoloGain.connect(lowOsc.frequency);

        highOsc.start(now);
        lowOsc.start(now);
        tremolo.start(now);

        state.sirenOscillator = [highOsc, lowOsc, tremolo];
        state.sirenGains = [highGain, lowGain, tremoloGain];
        state.sirenActive = true;

        if (sosPanicBtn) {
            sosPanicBtn.classList.add('sos-active');
            sosPanicBtn.setAttribute('aria-pressed', 'true');
        }

        state.sirenInterval = setInterval(() => {
            const current = highOsc.frequency.value;
            const target = current > 900 ? 700 : 1100;
            highOsc.frequency.linearRampToValueAtTime(target, context.currentTime + 0.18);
            lowOsc.frequency.linearRampToValueAtTime(target * 0.72, context.currentTime + 0.18);
        }, 180);
    }

    function showEmergencyPopup() {
        if (emergencyPopup) {
            emergencyPopup.classList.remove('hidden');
            emergencyPopup.classList.add('show');
        }
        showToast('Emergency Alert Sent Successfully!', 'danger');
    }

    function hideEmergencyPopup() {
        if (emergencyPopup) {
            emergencyPopup.classList.remove('show');
            setTimeout(() => emergencyPopup.classList.add('hidden'), 220);
        }
    }

    if (closeEmergencyPopupBtn) {
        closeEmergencyPopupBtn.addEventListener('click', hideEmergencyPopup);
    }

    if (emergencyPopup) {
        emergencyPopup.addEventListener('click', (e) => {
            if (e.target === emergencyPopup) hideEmergencyPopup();
        });
    }

    if (stopAlarmBtn) {
        stopAlarmBtn.addEventListener('click', () => {
            stopAmbulanceSiren();
            hideEmergencyPopup();
            showToast('Ambulance siren stopped.', 'warning');
        });
    }

    // Click-to-Activate SOS Alarm
    if (sosPanicBtn) {
        sosPanicBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (!state.sirenActive) {
                startAmbulanceSiren();
                if (navigator.vibrate) navigator.vibrate([180, 90, 180, 90, 260]);
                showEmergencyPopup();
            } else {
                stopAmbulanceSiren();
                showToast('Siren already active. Use Stop Alarm to pause it.', 'info');
            }
            triggerEmergencyProtocol('CLICK_SOS');
        });

        sosPanicBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            sosPanicBtn.click();
        }, { passive: false });
    }

    // Form submission rescue dispatch
    if (sosForm) {
        sosForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const category = document.getElementById('emergency-category').value;
            const location = liveLocationInput.value;
            const contact = document.getElementById('contact-phone').value;
            
            triggerEmergencyProtocol("FORM_SUBMISSION", { category, location, contact });
        });
    }

    // Emergency Protocol Activation
    function triggerEmergencyProtocol(triggerType, data = null) {
        state.isTrackingActive = true;
        
        // Reset countdown feedbacks
        if (sosCountdownText) sosCountdownText.textContent = 'PROTOCOL INITIATED';
        if (sosPanicBtn) {
            sosPanicBtn.classList.add('sos-active');
            sosPanicBtn.disabled = false;
        }

        showToast('CRITICAL: Emergency Alert Transmitted!', 'danger');
        
        // Show tracking dashboard panel
        if (trackingPanel) {
            trackingPanel.classList.remove('hidden');
            trackingPanel.scrollIntoView({ behavior: 'smooth' });
        }

        initSosLiveMap();
        if (navigator.geolocation) {
            if (state.sosTrackingMapState.watchId !== null) navigator.geolocation.clearWatch(state.sosTrackingMapState.watchId);
            state.sosTrackingMapState.watchId = navigator.geolocation.watchPosition((position) => {
                const { latitude, longitude } = position.coords;
                state.patientCoords = { lat: latitude, lng: longitude };
                fetchAmbulanceFeed(latitude, longitude);
                if (trackingStatus) trackingStatus.textContent = 'Live GPS lock active. Ambulance route recalculating with every movement.';
            }, () => {
                if (trackingStatus) trackingStatus.textContent = 'GPS signal limited. Showing default Coimbatore route.';
                state.patientCoords = { lat: 11.0168, lng: 76.9558 };
                fetchAmbulanceFeed(11.0168, 76.9558);
            }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
        }

        clearInterval(state.ambulanceFetchTimer);
        state.ambulanceFetchTimer = setInterval(() => {
            if (state.patientCoords) fetchAmbulanceFeed(state.patientCoords.lat, state.patientCoords.lng);
        }, 4000);

        // Simulate step status bar progression
        const stepReceived = document.getElementById('step-received');
        const stepDispatched = document.getElementById('step-dispatched');
        const stepEnroute = document.getElementById('step-enroute');
        const stepArrived = document.getElementById('step-arrived');
        
        const etaVal = document.getElementById('tracking-eta-val');
        const distVal = document.getElementById('tracking-distance-val');
        
        // Step 1: Received
        stepReceived.className = 'status-step active';
        trackingStatus.textContent = "SOS coordinates locked. Dispatching nearest unit...";

        // Step 2: Dispatched after 2.5 seconds
        setTimeout(() => {
            if (!state.isTrackingActive) return;
            stepReceived.className = 'status-step complete';
            stepDispatched.className = 'status-step active';
            trackingStatus.textContent = "Ambulance crew dispatched. Advanced Trauma Crew ID ER-12.";
            etaVal.textContent = "Live route calculating";
            distVal.textContent = "Distance: updating";
            showToast('Ambulance ER-12 Dispatched!', 'info');
        }, 2500);

        // Step 3: En route after 5 seconds + start moving marker
        setTimeout(() => {
            if (!state.isTrackingActive) return;
            stepDispatched.className = 'status-step complete';
            stepEnroute.className = 'status-step active';
            trackingStatus.textContent = "Ambulance en route. Speed 64 km/h. Stand by to meet responders.";
            showToast('Ambulance is now en route to your location.', 'success');
            
            if (state.sosTrackingMapState.nearestHospital) {
                const hospital = state.sosTrackingMapState.nearestHospital;
                etaVal.textContent = `${hospital.eta} mins`;
                distVal.textContent = `Distance: ${hospital.distance.toFixed(1)} km`;
                trackingStatus.textContent = `Ambulance en route to ${hospital.name}. Live tracking updates every few seconds.`;
            }
        }, 6000);
    }

    // Cancel Active SOS
    if (cancelSosBtn) {
        cancelSosBtn.addEventListener('click', () => {
            state.isTrackingActive = false;
            clearInterval(state.trackingInterval);
            if (state.sosTrackingMapState.watchId !== null) {
                navigator.geolocation?.clearWatch(state.sosTrackingMapState.watchId);
                state.sosTrackingMapState.watchId = null;
            }
            const map = state.sosTrackingMapState.map;
            if (map) {
                if (state.sosTrackingMapState.userMarker) map.removeLayer(state.sosTrackingMapState.userMarker);
                if (state.sosTrackingMapState.hospitalMarker) map.removeLayer(state.sosTrackingMapState.hospitalMarker);
                if (state.sosTrackingMapState.routeLine) map.removeLayer(state.sosTrackingMapState.routeLine);
                state.sosTrackingMapState.userMarker = null;
                state.sosTrackingMapState.hospitalMarker = null;
                state.sosTrackingMapState.routeLine = null;
                state.sosTrackingMapState.nearestHospital = null;
            }
            
            if (trackingPanel) {
                trackingPanel.classList.add('hidden');
            }
            stopAmbulanceSiren();
            if (sosPanicBtn) {
                sosPanicBtn.disabled = false;
            }
            if (sosCountdownText) {
                sosCountdownText.textContent = '';
            }

            // Reset step elements
            document.querySelectorAll('.status-step').forEach(step => {
                step.className = 'status-step';
            });
            const marker = document.getElementById('ambulance-marker');
            if (marker) {
                marker.setAttribute('transform', 'translate(120, 60)');
            }

            showToast('Emergency rescue request terminated.', 'warning');
        });
    }

    // ==========================================
    // 10. DOCTORS ROSTER - FILTER & SCHEDULER
    // ==========================================
    const doctorSearch = document.getElementById('doctor-search-input');
    const doctorGridItems = document.querySelectorAll('.doctor-card-item');
    const docSpecTabs = document.querySelectorAll('.spec-tab');
    
    // Search input handler
    if (doctorSearch) {
        doctorSearch.addEventListener('input', () => {
            const query = doctorSearch.value.toLowerCase();
            filterDoctors(query, getActiveSpecFilter());
        });
    }

    // Spec Tabs Click handler
    docSpecTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            docSpecTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const spec = tab.getAttribute('data-spec');
            const query = doctorSearch ? doctorSearch.value.toLowerCase() : '';
            filterDoctors(query, spec);
        });
    });

    function getActiveSpecFilter() {
        const activeTab = document.querySelector('.spec-tab.active');
        return activeTab ? activeTab.getAttribute('data-spec') : 'all';
    }

    function filterDoctors(searchQuery, specFilter) {
        doctorGridItems.forEach(card => {
            const docName = card.querySelector('h3').innerText.toLowerCase();
            const docSpec = card.getAttribute('data-spec').toLowerCase();
            const hospital = card.querySelector('.hospital-affiliation').innerText.toLowerCase();
            
            const matchesSearch = docName.includes(searchQuery) || hospital.includes(searchQuery);
            const matchesSpec = specFilter === 'all' || docSpec === specFilter;
            
            if (matchesSearch && matchesSpec) {
                card.style.display = 'flex';
            } else {
                card.style.display = 'none';
            }
        });
    }

    // Doctor Booking Appointment Modal Logic
    const bookingModal = document.getElementById('booking-modal');
    const closeBookingBtn = document.getElementById('close-booking-modal');
    const bookingForm = document.getElementById('appointment-booking-form');
    const modalDocName = document.getElementById('modal-doctor-name');
    const modalFeeSum = document.getElementById('modal-consultation-fee');
    const slotBtns = document.querySelectorAll('.slot-btn');
    let selectedSlot = '02:00 PM';

    document.body.addEventListener('click', (e) => {
        if (e.target.classList.contains('book-consultation-btn')) {
            const docName = e.target.getAttribute('data-doc');
            const fee = e.target.getAttribute('data-fee');
            
            if (modalDocName && modalFeeSum && bookingModal) {
                modalDocName.textContent = docName;
                modalFeeSum.textContent = fee;
                bookingModal.classList.add('active-modal');
            }
        }
    });

    if (closeBookingBtn) {
        closeBookingBtn.addEventListener('click', () => {
            bookingModal.classList.remove('active-modal');
        });
    }

    slotBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            slotBtns.forEach(s => s.classList.remove('active'));
            btn.classList.add('active');
            selectedSlot = btn.getAttribute('data-time');
        });
    });

    if (bookingForm) {
        bookingForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const date = document.getElementById('booking-date').value;
            const doc = modalDocName.textContent;
            
            bookingModal.classList.remove('active-modal');
            showToast(`Appointment confirmed with ${doc} for ${date} at ${selectedSlot}.`, 'success');
        });
    }

    // Direct video now trigger
    document.body.addEventListener('click', (e) => {
        if (e.target.closest('.direct-call-btn')) {
            const docName = e.target.closest('.direct-call-btn').getAttribute('data-doc');
            showToast(`Calling secure telehealth servers to patch ${docName}...`, 'info');
            setTimeout(() => {
                showToast(`Unable to establish webcam connection: Telehealth server simulation active.`, 'warning');
            }, 2000);
        }
    });

    // ==========================================
    // 11. SERVICES MODAL POPUP
    // ==========================================
    const serviceModal = document.getElementById('service-modal');
    const closeServiceBtn = document.getElementById('close-service-modal');
    const serviceTitle = document.getElementById('service-modal-title');
    const serviceDesc = document.getElementById('service-modal-desc');
    const serviceActionBtn = document.getElementById('service-modal-action-btn');

    const serviceData = {
        'Ambulance Booking': {
            desc: 'Secure advanced cardiac ICU ambulances immediately. Features mechanical ventilation, automated medication pumps, telemetry linked directly with trauma room, and certified emergency paramedics.',
            view: 'emergency-view',
            btnText: 'Book Ambulance Now'
        },
        'Doctor Consultation': {
            desc: 'Connect with a certified virtual specialist via high-definition video link. Receive instant diagnosis, digital prescription sheets, first-aid assessment, and referrals to local trauma hubs.',
            view: 'doctors-view',
            btnText: 'Open Clinician Roster'
        },
        'Emergency Assistance': {
            desc: 'Access interactive triage checklists. Voice instructions for primary resuscitation, tourniquet tightening, stroke evaluation (FAST scale), and stabilization procedures for severe spinal accidents.',
            view: 'emergency-view',
            btnText: 'Open Emergency Console'
        },
        'Online Medical Support': {
            desc: 'Store encryption-secured copies of your clinical history, records of allergies, current prescriptions, and blood group data. Coordinates records seamlessly with dispatch paramedics during an SOS event.',
            view: 'contact-view',
            btnText: 'Query Support Team'
        },
        '24/7 Helpline': {
            desc: 'Dial direct VOIP links connected to trauma nurses. Includes triage scoring systems that help determine severity of symptoms prior to ambulance dispatch.',
            view: 'contact-view',
            btnText: 'View Hotlines'
        },
        'Nearby Hospital Finder': {
            desc: 'Search our real-time coverage directory for partner hospital resources. Displays live occupancy indices, trauma room queue lengths, available ICU ventilators, and automated route calculations.',
            view: 'home-view',
            btnText: 'Open Dashboard Map'
        }
    };

    document.body.addEventListener('click', (e) => {
        if (e.target.classList.contains('service-detail-trigger')) {
            const serviceKey = e.target.getAttribute('data-service');
            const data = serviceData[serviceKey];
            
            if (data && serviceModal) {
                serviceTitle.textContent = serviceKey;
                serviceDesc.textContent = data.desc;
                serviceActionBtn.setAttribute('data-view', data.view);
                serviceActionBtn.textContent = data.btnText;
                
                serviceModal.classList.add('active-modal');
            }
        }
    });

    if (closeServiceBtn) {
        closeServiceBtn.addEventListener('click', () => {
            serviceModal.classList.remove('active-modal');
        });
    }

    if (serviceActionBtn) {
        serviceActionBtn.addEventListener('click', () => {
            serviceModal.classList.remove('active-modal');
        });
    }

    // Close Modals on overlay click
    window.addEventListener('click', (e) => {
        if (e.target === bookingModal) bookingModal.classList.remove('active-modal');
        if (e.target === serviceModal) serviceModal.classList.remove('active-modal');
    });

    // ==========================================
    // 12. CONTACT FEEDBACK FORM SUBMISSION
    // ==========================================
    const contactForm = document.getElementById('contact-feedback-form');
    if (contactForm) {
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('contact-name').value;
            const subject = document.getElementById('contact-subject').value;
            
            showToast(`Message sent successfully. Thank you, ${name}!`, 'success');
            contactForm.reset();
        });
    }

    // ==========================================
    // 13. TOAST NOTIFICATION MODULE
    // ==========================================
    function showToast(message, type = 'info') {
        const toastContainer = document.getElementById('toast-container');
        if (!toastContainer) return;
        
        // Icons mapping based on type
        const icons = {
            info: 'fa-circle-info',
            success: 'fa-circle-check',
            warning: 'fa-triangle-exclamation',
            danger: 'fa-circle-radiation'
        };

        const toast = document.createElement('div');
        toast.className = `toast-message toast-${type}`;
        
        toast.innerHTML = `
            <i class="fa-solid ${icons[type] || 'fa-info'}"></i>
            <span>${message}</span>
        `;
        
        toastContainer.appendChild(toast);
        
        // Remove toast after 4s
        setTimeout(() => {
            toast.style.animation = 'toastFadeIn 0.3s ease reverse forwards';
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

});
async function getCurrentLocation() {

    const locationText = document.getElementById("locationText");

    if (!navigator.geolocation) {
        locationText.innerHTML = "Geolocation is not supported.";
        return;
    }

    locationText.innerHTML = "Fetching live location...";

    navigator.geolocation.getCurrentPosition(
        async (position) => {

            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;

            try {

                const response = await fetch(
                    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
                );

                const data = await response.json();

                locationText.innerHTML = `
                    <strong>Latitude:</strong> ${latitude.toFixed(6)} <br>
                    <strong>Longitude:</strong> ${longitude.toFixed(6)} <br>
                    <strong>Address:</strong> ${data.display_name}
                `;

            } catch (error) {

                locationText.innerHTML = `
                    Latitude: ${latitude.toFixed(6)} <br>
                    Longitude: ${longitude.toFixed(6)}
                `;
            }

        },

        (error) => {

            locationText.innerHTML =
                "Location access denied or unavailable.";

            console.error(error);
        },

        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        }
    );
}
document.getElementById("ambulanceBtn").addEventListener("click", function () {
    alert("🚑 Ambulance Request Sent Successfully!");
});
