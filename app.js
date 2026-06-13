// ─────────────────────────────────────────────────────────
// CONFIGURACIÓN
// ─────────────────────────────────────────────────────────
const SERVER_URL = "https://eva-server-production-c2a0.up.railway.app";
const DEVICE_ID  = "EVA-001";

// ─────────────────────────────────────────────────────────
// CONEXIÓN AL SERVIDOR
// ─────────────────────────────────────────────────────────
const socket = io(SERVER_URL);

socket.on('connect', () => {
    console.log('Conectado al servidor');
    document.getElementById('status-bar').textContent = 'Conectando al dispositivo...';
    socket.emit('subscribe', { device_id: DEVICE_ID });
    socket.emit('to_device', { type: 'get_init' });
});

socket.on('disconnect', () => {
    console.log('Desconectado del servidor');
    document.getElementById('status-bar').textContent = 'Sin conexión';
});

// ─────────────────────────────────────────────────────────
// MENSAJES DEL UNO Q (vía servidor)
// ─────────────────────────────────────────────────────────
socket.on('from_device', (data) => {
    if (data.type === 'ui_update') {
        updateStatusBar(data.txt, data.m);
        updateMasterToggle(data.m);

        updateDeviceCard({ cardId:'card-plug1', toggleId:'btn-plug1', stateId:'ac1-state', iconId:'ac1-svg', powerId:'ac1-power', plug:'plug1', isOn:data.p1, isDisabled:!data.m, type:'ac', onState:'Activa · 120V', offState:'Inactiva', power: data.w_ac1, colorOn:'#007AFF', colorOff:'#8E8E93' });
        updateDeviceCard({ cardId:'card-plug2', toggleId:'btn-plug2', stateId:'ac2-state', iconId:'ac2-svg', powerId:'ac2-power', plug:'plug2', isOn:data.p2, isDisabled:!data.m, type:'ac', onState:'Activa · 120V', offState:'Inactiva', power: data.w_ac2, colorOn:'#007AFF', colorOff:'#8E8E93' });
        updateDeviceCard({ cardId:'card-plug3', toggleId:'btn-plug3', stateId:'dc1-state', iconId:'dc1-svg', powerId:'dc1-power', plug:'plug3', isOn:data.p3, isDisabled:!data.m, type:'dc', onState:'Activa · USB-A',  offState:'Inactiva', power: data.w_dc1, colorOn:'#FF9F0A', colorOff:'#8E8E93' });
        updateDeviceCard({ cardId:'card-plug4', toggleId:'btn-plug4', stateId:'dc2-state', iconId:'dc2-svg', powerId:'dc2-power', plug:'plug4', isOn:data.p4, isDisabled:!data.m, type:'dc', onState:'Activa · USB-C',  offState:'Inactiva', power: data.w_dc2, colorOn:'#FF9F0A', colorOff:'#8E8E93' });

        updateMasterSub(data.m, data.p1, data.p2, data.p3, data.p4);
    }
});

// ─────────────────────────────────────────────────────────
// ACCIONES DEL USUARIO → SERVIDOR
// ─────────────────────────────────────────────────────────
function toggle(id) {
    socket.emit('to_device', { type: 'toggle_switch', id: id });
}

// ─────────────────────────────────────────────────────────
// TIMERS DE TIEMPO ENCENDIDO
// ─────────────────────────────────────────────────────────
const uptimeStart     = { plug1: null, plug2: null, plug3: null, plug4: null };
const uptimeIntervals = { plug1: null, plug2: null, plug3: null, plug4: null };
const uptimeElementId = { plug1:'ac1-uptime', plug2:'ac2-uptime', plug3:'dc1-uptime', plug4:'dc2-uptime' };

const timerIcon = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>`;
const wattIcon  = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`;

function startUptime(plug) {
    if (uptimeIntervals[plug]) return;
    uptimeStart[plug] = Date.now();
    uptimeIntervals[plug] = setInterval(() => {
        const elapsed = Math.floor((Date.now() - uptimeStart[plug]) / 1000);
        const h = String(Math.floor(elapsed / 3600)).padStart(2,'0');
        const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2,'0');
        const s = String(elapsed % 60).padStart(2,'0');
        const el = document.getElementById(uptimeElementId[plug]);
        if (el) el.innerHTML = `${timerIcon} ${h}:${m}:${s}`;
    }, 1000);
}

function stopUptime(plug) {
    if (uptimeIntervals[plug]) {
        clearInterval(uptimeIntervals[plug]);
        uptimeIntervals[plug] = null;
        uptimeStart[plug] = null;
    }
    const el = document.getElementById(uptimeElementId[plug]);
    if (el) el.innerHTML = `${timerIcon} 00:00:00`;
}

// ─────────────────────────────────────────────────────────
// RECONOCIMIENTO DE VOZ
// ─────────────────────────────────────────────────────────
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.lang = 'es-MX';
    recognition.onstart = () => {
        document.getElementById('mic-btn').classList.add('active');
        document.getElementById('voice-status').textContent = 'Escuchando...';
    };
    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        console.log('Voz:', transcript);
        socket.emit('to_device', { type: 'voice_command', cmd: transcript });
    };
    recognition.onend = () => {
        document.getElementById('mic-btn').classList.remove('active');
        document.getElementById('voice-status').textContent = 'Toca para hablar';
    };
    recognition.onerror = (event) => {
        console.error('Error voz:', event.error);
        document.getElementById('mic-btn').classList.remove('active');
        document.getElementById('voice-status').textContent = 'Toca para hablar';
    };
    window.startVoice = () => recognition.start();
} else {
    window.startVoice = () => {};
}

// ─────────────────────────────────────────────────────────
// HELPERS DE UI (sin cambios)
// ─────────────────────────────────────────────────────────
function updateStatusBar(txt, isActive) {
    const pill = document.querySelector('.status-pill');
    document.getElementById('status-bar').textContent = txt;
    isActive ? pill.classList.remove('blocked') : pill.classList.add('blocked');
}

function updateMasterToggle(isOn) {
    const btn = document.getElementById('btn-master');
    isOn ? btn.classList.add('on') : btn.classList.remove('on');
}

function updateMasterSub(masterOn, p1, p2, p3, p4) {
    const sub = document.getElementById('master-sub');
    if (!masterOn) { sub.textContent = 'Sistema pausado'; return; }
    const count = [p1,p2,p3,p4].filter(Boolean).length;
    if (count === 4)      sub.textContent = 'Todas las salidas activas';
    else if (count === 0) sub.textContent = 'Sin salidas activas';
    else                  sub.textContent = `${count} salida${count>1?'s':''} activa${count>1?'s':''}`;
}

function updateDeviceCard(cfg) {
    const card    = document.getElementById(cfg.cardId);
    const toggle  = document.getElementById(cfg.toggleId);
    const stateEl = document.getElementById(cfg.stateId);
    const iconEl  = document.getElementById(cfg.iconId);
    const powerEl = document.getElementById(cfg.powerId);
    if (!card) return;

    cfg.isDisabled ? card.classList.add('disabled') : card.classList.remove('disabled');
    card.classList.remove('active-ac','active-dc');
    if (cfg.isOn) card.classList.add(`active-${cfg.type}`);

    if (toggle) {
        toggle.classList.remove('on-ac','on-dc');
        if (cfg.isOn) toggle.classList.add(`on-${cfg.type}`);
    }

    if (stateEl) stateEl.textContent = cfg.isOn ? cfg.onState : cfg.offState;
    if (iconEl)  iconEl.setAttribute('stroke', cfg.isOn ? cfg.colorOn : cfg.colorOff);

    if (powerEl) {
        const watts = cfg.isOn ? `${cfg.power.toFixed(1)} W` : '0 W';
        powerEl.innerHTML = `${wattIcon} ${watts}`;
    }

    cfg.isOn ? startUptime(cfg.plug) : stopUptime(cfg.plug);
}