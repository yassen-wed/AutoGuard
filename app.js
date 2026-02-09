// State Management with Persistence
const appState = {
    currentView: 'home',
    user: JSON.parse(localStorage.getItem('user')) || {
        name: 'Driver',
        vehicle: 'Unknown Vehicle',
        phone: '',
        notifications: false
    },
    services: {
        tow: 'Flatbed Truck',
        wash: { package: 'Premium', price: 55 },
        maintenance: [],
        fuel: { type: 'Regular (87)', gallons: 10 }
    },
    history: JSON.parse(localStorage.getItem('history')) || [],
    paymentMethods: JSON.parse(localStorage.getItem('paymentMethods')) || []
};

// Init
document.addEventListener('DOMContentLoaded', () => {
    updateProfileUI();
    renderHistory();
    renderCards();
    if (appState.user.notifications) requestNotificationPermission();

    // Ripple Effect
    document.addEventListener('click', function (e) {
        if (e.target.matches('button, .action-item, .nav-item, .credit-card-item')) {
            const btn = e.target.closest('button, .action-item, .nav-item, .credit-card-item');
            const circle = document.createElement('span');
            const diameter = Math.max(btn.clientWidth, btn.clientHeight);
            const radius = diameter / 2;

            circle.style.width = circle.style.height = `${diameter}px`;
            circle.style.left = `${e.clientX - btn.getBoundingClientRect().left - radius}px`;
            circle.style.top = `${e.clientY - btn.getBoundingClientRect().top - radius}px`;
            circle.classList.add('ripple');

            const ripple = btn.getElementsByClassName('ripple')[0];
            if (ripple) ripple.remove();

            btn.appendChild(circle);
        }
    });
});

// Navigation Handler
function navigate(viewId) {
    // 1. Update UI State
    document.querySelectorAll('.view').forEach(el => {
        el.classList.remove('active');
        setTimeout(() => {
            if (!el.classList.contains('active')) el.style.display = 'none';
        }, 300);
    });

    const target = document.getElementById(viewId);
    target.style.display = 'block';

    requestAnimationFrame(() => {
        target.classList.add('active');
    });

    // 2. Update Bottom Nav
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

    if (viewId === 'home') document.querySelector('.nav-item:nth-child(1)').classList.add('active');
    else if (viewId === 'activity-page') document.querySelector('.nav-item:nth-child(2)').classList.add('active');
    else if (viewId === 'profile-page') document.querySelector('.nav-item:nth-child(5)').classList.add('active');

    appState.currentView = viewId;
    window.scrollTo(0, 0);
    lucide.createIcons();
}

// Interactions
function selectRadio(element) {
    document.querySelectorAll('.radio-card').forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
    element.querySelector('input').checked = true;
    appState.services.tow = element.querySelector('.radio-info span').innerText;
}

function toggleService(btn) {
    const parent = btn.closest('.service-item');
    const serviceName = parent.querySelector('h4').innerText;

    if (appState.services.maintenance.includes(serviceName)) {
        appState.services.maintenance = appState.services.maintenance.filter(s => s !== serviceName);
        btn.style.background = 'var(--primary)';
        btn.innerHTML = '<i data-lucide="plus"></i>';
    } else {
        appState.services.maintenance.push(serviceName);
        btn.style.background = 'var(--accent-green)';
        btn.innerHTML = '<i data-lucide="check"></i>';
    }
    lucide.createIcons();
}

function selectPackage(element) {
    document.querySelectorAll('.package-item').forEach(el => el.classList.remove('active'));
    element.classList.add('active');
    const pkg = element.querySelector('.pkg-header span').innerText;
    const price = element.querySelector('strong').innerText.replace('$', '');
    appState.services.wash = { package: pkg, price: parseInt(price) };
}

function updateFuelDisplay(val) {
    document.getElementById('fuel-val').innerText = val;
    appState.services.fuel.gallons = val;
}

// Core Booking Logic with Features
function processOrder(serviceType) {
    const btn = event.currentTarget;
    const originalContent = btn.innerHTML;
    const spinner = btn.querySelector('.spinner');
    const textSpan = btn.querySelector('span');

    // Payment Check
    if (appState.paymentMethods.length === 0) {
        if (confirm("No payment method found. Add one now?")) {
            navigate('payment-page');
            toggleAddCard();
        }
        return;
    }

    // Geo Check for Towing
    if (serviceType === 'Towing') {
        if ("geolocation" in navigator) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    console.log("Loc:", position.coords);
                    // Continue booking
                },
                (error) => {
                    alert("Location access needed for towing. Proceeding with manual input.");
                }
            );
        }
    }

    textSpan.style.display = 'none';
    spinner.style.display = 'block';
    btn.disabled = true;

    setTimeout(() => {
        spinner.style.display = 'none';
        textSpan.style.display = 'block';
        textSpan.innerText = 'Confirmed!';
        btn.style.background = 'var(--accent-green)';

        const card = appState.paymentMethods[0]; // Simple default
        showToast(`${serviceType} Request Sent! Paid with Visa •••• ${card.last4}`);
        addToHistory(serviceType);
        sendNotification(serviceType);

        setTimeout(() => {
            btn.disabled = false;
            btn.innerHTML = originalContent;
            btn.style.background = 'var(--primary)';
            navigate('home');
        }, 1500);

    }, 2000);
}

// History & Persistence
function addToHistory(service) {
    const entry = {
        id: Date.now(),
        service: service,
        date: new Date().toLocaleDateString(),
        status: 'Pending'
    };
    appState.history.unshift(entry);
    localStorage.setItem('history', JSON.stringify(appState.history));
    renderHistory();
}

function renderHistory() {
    const list = document.getElementById('activity-list');
    if (appState.history.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <i data-lucide="clipboard-list"></i>
                <p>No recent activity</p>
            </div>`;
    } else {
        list.innerHTML = appState.history.map(item => `
            <div class="activity-item">
                <div class="activity-info">
                    <h4>${item.service}</h4>
                    <p>${item.date}</p>
                </div>
                <span class="status-badge ${item.status.toLowerCase()}">${item.status}</span>
            </div>
        `).join('');
    }
    lucide.createIcons();
}

function clearHistory() {
    if (confirm("Clear all activity history?")) {
        appState.history = [];
        localStorage.removeItem('history');
        renderHistory();
        showToast("History Cleared");
    }
}

// Profile Logic
function updateProfileUI() {
    document.getElementById('display-name').innerText = appState.user.name;
    document.getElementById('display-vehicle').innerText = appState.user.vehicle || 'Unknown Vehicle';
    document.getElementById('display-phone').innerText = appState.user.phone || 'No Phone Linked';

    // Form values
    document.getElementById('edit-name').value = appState.user.name;
    document.getElementById('edit-vehicle').value = appState.user.vehicle;
    document.getElementById('edit-phone').value = appState.user.phone;

    // Header Avatar name update
    const initials = appState.user.name.split(' ').map(n => n[0]).join('').substring(0, 2);
    document.getElementById('profile-img').src = `https://ui-avatars.com/api/?name=${initials}&background=random`;
}

function toggleEditProfile() {
    const display = document.querySelector('.profile-info-display');
    const form = document.querySelector('.profile-edit-form');

    if (form.classList.contains('hidden')) {
        form.classList.remove('hidden');
        display.style.display = 'none';
    } else {
        form.classList.add('hidden');
        display.style.display = 'block';
    }
}

function saveProfile() {
    appState.user.name = document.getElementById('edit-name').value;
    appState.user.vehicle = document.getElementById('edit-vehicle').value;
    appState.user.phone = document.getElementById('edit-phone').value;

    localStorage.setItem('user', JSON.stringify(appState.user));
    updateProfileUI();
    toggleEditProfile();
    showToast("Profile Saved");
}

// Notifications
function requestNotificationPermission() {
    if (!("Notification" in window)) {
        alert("This browser does not support desktop notification");
    } else if (Notification.permission === "granted") {
        appState.user.notifications = true;
        localStorage.setItem('user', JSON.stringify(appState.user));
        showToast("Notifications Active");
    } else if (Notification.permission !== "denied") {
        Notification.requestPermission().then((permission) => {
            if (permission === "granted") {
                appState.user.notifications = true;
                localStorage.setItem('user', JSON.stringify(appState.user));
            }
        });
    }
}

function sendNotification(service) {
    if (appState.user.notifications && Notification.permission === "granted") {
        new Notification("AutoGuard Update", {
            body: `Your ${service} request has been confirmed!`,
            icon: "./icon-192.png"
        });
    }
}

// Toast
function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.innerText = msg;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3000);
}

// SOS Logic
const sosBtn = document.querySelector('.sos-btn-large');
let pressTimer;

sosBtn.addEventListener('mousedown', startSOS);
sosBtn.addEventListener('touchstart', startSOS);
sosBtn.addEventListener('mouseup', cancelSOS);
sosBtn.addEventListener('mouseleave', cancelSOS);
sosBtn.addEventListener('touchend', cancelSOS);

function startSOS(e) {
    e.preventDefault();
    sosBtn.style.transform = 'scale(0.95)';

    pressTimer = setTimeout(() => {
        sosBtn.style.background = 'white';
        sosBtn.style.color = 'var(--accent-red)';
        sosBtn.innerText = '911';

        // loc status
        const locStatus = document.getElementById('sos-loc-status');
        locStatus.innerText = "Acquiring GPS location...";

        if ("geolocation" in navigator) {
            navigator.geolocation.getCurrentPosition(pos => {
                locStatus.innerText = `Lat: ${pos.coords.latitude.toFixed(4)}, Lon: ${pos.coords.longitude.toFixed(4)}`;
            });
        }

        setTimeout(() => {
            alert("CONNECTING TO EMERGENCY SERVICES...");
            sosBtn.style.background = '';
            sosBtn.style.color = '';
            sosBtn.innerText = 'SOS';
            sosBtn.style.transform = 'scale(1)';
            locStatus.innerText = "";
        }, 2000);
    }, 3000);
}

function cancelSOS() {
    clearTimeout(pressTimer);
    sosBtn.style.transform = 'scale(1)';
}

// Payment Logic
function renderCards() {
    const list = document.getElementById('card-list');
    if (appState.paymentMethods.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <i data-lucide="credit-card"></i>
                <p>No payment methods saved</p>
            </div>`;
    } else {
        list.innerHTML = appState.paymentMethods.map((card, index) => `
            <div class="credit-card-item ${index === 0 ? 'selected' : ''}" onclick="selectCard(${index})">
                <div class="card-details">
                    <span class="card-brand">${card.brand}</span>
                    <span class="card-last4">•••• ${card.last4}</span>
                    <span class="card-brand">Exp: ${card.expiry}</span>
                </div>
                <button class="delete-card-btn" onclick="deleteCard(${index}, event)"><i data-lucide="trash-2"></i></button>
            </div>
        `).join('');
    }
    lucide.createIcons();
}

function toggleAddCard() {
    const form = document.getElementById('add-card-form');
    const btn = document.querySelector('.dashed-btn');

    if (form.classList.contains('hidden')) {
        form.classList.remove('hidden');
        btn.style.display = 'none';
    } else {
        form.classList.add('hidden');
        btn.style.display = 'flex';
    }
}

function updateCardPreview() {
    const num = document.getElementById('card-num-input').value || '•••• •••• •••• ••••';
    const name = document.getElementById('card-name-input').value || 'DRIVER NAME';
    const expiry = document.getElementById('card-expiry-input').value || 'MM/YY';

    document.querySelector('.card-number').innerText = num;
    document.querySelector('.card-name').innerText = name.toUpperCase();
    document.querySelector('.card-expiry').innerText = expiry;
}

function saveNewCard() {
    const num = document.getElementById('card-num-input').value;
    const name = document.getElementById('card-name-input').value;
    const expiry = document.getElementById('card-expiry-input').value;

    if (num.length < 16 || !name || !expiry) {
        alert("Please fill in valid card details");
        return;
    }

    const newCard = {
        brand: 'Visa', // Simulation
        last4: num.slice(-4),
        expiry: expiry,
        id: Date.now()
    };

    appState.paymentMethods.push(newCard);
    localStorage.setItem('paymentMethods', JSON.stringify(appState.paymentMethods));

    renderCards();
    toggleAddCard();
    showToast("Card Added Successfully");

    // Clear form
    document.getElementById('card-num-input').value = '';
    document.getElementById('card-name-input').value = '';
    document.getElementById('card-expiry-input').value = '';
    document.getElementById('card-cvc-input').value = '';
}

function deleteCard(index, event) {
    event.stopPropagation();
    if (confirm("Remove this card?")) {
        appState.paymentMethods.splice(index, 1);
        localStorage.setItem('paymentMethods', JSON.stringify(appState.paymentMethods));
        renderCards();
        showToast("Card Removed");
    }
}

function selectCard(index) {
    document.querySelectorAll('.credit-card-item').forEach((el, i) => {
        if (i === index) el.classList.add('selected');
        else el.classList.remove('selected');
    });
}