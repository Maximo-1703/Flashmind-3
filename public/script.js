
// ============================================================
// FLASHMIND — script.js v2.0
// ============================================================
 
// ── 1. FIREBASE CONFIG ──────────────────────────────────────
const firebaseConfig = {
  apiKey:            "AIzaSyBncHEwgO9lROsiE7VMmZX4QoHJO1z_tgQ",
  authDomain:        "flashmind-8c964.firebaseapp.com",
  projectId:         "flashmind-8c964",
  storageBucket:     "flashmind-8c964.firebasestorage.app",
  messagingSenderId: "354760717460",
  appId:             "1:354760717460:web:985452a2df91b989cfb081",
  measurementId:     "G-CMX6GJH9R8"
};
 
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db   = firebase.firestore();
 
// ── 2. GENERADOR DE FLASHMIND ID ────────────────────────────
function generarFlashmindId() {
  const año    = new Date().getFullYear();
  const chars  = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin caracteres confusos
  let codigo   = '';
  for (let i = 0; i < 6; i++) {
    codigo += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `FM-${año}-${codigo}`;  // ej: FM-2026-K3ZT8R
}
 
// Garantizar unicidad en Firestore
async function generarIdUnico() {
  let id;
  let existe = true;
  let intentos = 0;
  while (existe && intentos < 10) {
    id = generarFlashmindId();
    const snap = await db.collection('usuarios')
      .where('flashmindId', '==', id).limit(1).get();
    existe = !snap.empty;
    intentos++;
  }
  return id;
}
 
// ── 3. AUTENTICACIÓN ────────────────────────────────────────
 
// --- LOGIN ---
async function manejarLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-password').value;
 
  if (!email || !pass) {
    mostrarMensaje('Completa todos los campos.', 'error'); return;
  }
 
  setLoadingBtn('btn-login', true);
 
  try {
    const cred = await auth.signInWithEmailAndPassword(email, pass);
    // Actualizar último acceso
    await db.collection('usuarios').doc(cred.user.uid)
      .update({ ultimo_acceso: new Date() })
      .catch(() => {}); // silenciar si el doc no existe aún
    mostrarMensaje('¡Bienvenido de nuevo! 👋', 'ok');
    toggleModal(false);
  } catch (err) {
    const msg = traducirErrorAuth(err.code);
    mostrarMensaje(msg, 'error');
  } finally {
    setLoadingBtn('btn-login', false);
  }
}
 
// --- REGISTRO ---
async function manejarRegistro() {
  const nombre   = document.getElementById('reg-nombre').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const pass     = document.getElementById('reg-password').value;
  const pass2    = document.getElementById('reg-password2').value;
 
  if (!nombre || !email || !pass || !pass2) {
    mostrarMensaje('Completa todos los campos.', 'error'); return;
  }
  if (pass.length < 6) {
    mostrarMensaje('La contraseña debe tener al menos 6 caracteres.', 'error'); return;
  }
  if (pass !== pass2) {
    mostrarMensaje('Las contraseñas no coinciden.', 'error'); return;
  }
 
  setLoadingBtn('btn-registro', true);
 
  try {
    // Crear usuario en Firebase Auth
    const cred = await auth.createUserWithEmailAndPassword(email, pass);
 
    // Actualizar displayName en Auth
    await cred.user.updateProfile({ displayName: nombre });
 
    // Generar FlashmindID único
    const flashmindId = await generarIdUnico();
 
    // Crear perfil administrativo completo en Firestore
    const perfil = {
      uid:             cred.user.uid,
      flashmindId:     flashmindId,
      nombre:          nombre,
      correo:          email,
      rol:             'estudiante',      // 'estudiante' | 'docente' | 'admin'
      avatar_inicial:  nombre.charAt(0).toUpperCase(),
      puntos:          0,
      nivel:           1,
      clases:          [],
      archivos_subidos: 0,
      flashcards_creadas: 0,
      evaluaciones_hechas: 0,
      racha_dias:      0,
      fecha_registro:  new Date(),
      ultimo_acceso:   new Date(),
      activo:          true,
      notificaciones:  true,
      plan:            'gratuito'         // 'gratuito' | 'premium'
    };
 
    await db.collection('usuarios').doc(cred.user.uid).set(perfil);
 
    mostrarMensaje(`¡Cuenta creada! Tu ID: ${flashmindId} 🎉`, 'ok');
    toggleModal(false);
 
    // Mostrar tarjeta de bienvenida con el ID
    mostrarBienvenida(nombre, flashmindId);
 
  } catch (err) {
    mostrarMensaje(traducirErrorAuth(err.code), 'error');
  } finally {
    setLoadingBtn('btn-registro', false);
  }
}
 
// Traducir códigos de error de Firebase a mensajes claros en español
function traducirErrorAuth(code) {
  const errores = {
    'auth/invalid-email':              'El correo no tiene un formato válido.',
    'auth/user-disabled':              'Esta cuenta ha sido desactivada.',
    'auth/user-not-found':             'No existe una cuenta con ese correo.',
    'auth/wrong-password':             'Contraseña incorrecta. Inténtalo de nuevo.',
    'auth/invalid-credential':         'Correo o contraseña incorrectos.',
    'auth/invalid-login-credentials':  'Correo o contraseña incorrectos.',
    'auth/email-already-in-use':       'Ese correo ya está registrado. Inicia sesión.',
    'auth/weak-password':              'Contraseña muy débil. Usa al menos 6 caracteres.',
    'auth/too-many-requests':          'Demasiados intentos. Espera unos minutos.',
    'auth/network-request-failed':     'Sin conexión. Verifica tu internet.',
    'auth/operation-not-allowed':      'Método de login no habilitado en Firebase.',
    'auth/popup-closed-by-user':       'Se canceló el inicio de sesión.',
  };
  return errores[code] || `Error inesperado (${code}). Inténtalo de nuevo.`;
}
 
// ── 4. ESTADO DE SESIÓN ─────────────────────────────────────
auth.onAuthStateChanged(async (user) => {
  const loginBtn   = document.getElementById('loginBtn');
  const registerBtn = document.getElementById('registerBtn');
 
  if (user) {
    // Cargar perfil desde Firestore
    let perfil = null;
    try {
      const snap = await db.collection('usuarios').doc(user.uid).get();
      if (snap.exists) perfil = snap.data();
    } catch(e) {}
 
    actualizarNavbar(user, perfil);
  } else {
    // Sin sesión — mostrar botones de auth
    if (loginBtn) {
      loginBtn.textContent = 'Iniciar Sesión';
      loginBtn.onclick     = () => abrirModal('login');
    }
    if (registerBtn) {
      registerBtn.style.display = 'inline-flex';
      registerBtn.textContent   = 'Crear Cuenta';
      registerBtn.onclick       = () => abrirModal('registro');
    }
    // Quitar círculo de perfil si existe
    const circle = document.querySelector('.profile-circle');
    if (circle) {
      const img = document.createElement('img');
      img.src       = 'imgs/anonymous.png';
      img.className = 'profile-pic';
      img.alt       = 'Perfil';
      circle.replaceWith(img);
    }
  }
});
 
function actualizarNavbar(user, perfil) {
  const loginBtn    = document.getElementById('loginBtn');
  const registerBtn = document.getElementById('registerBtn');
 
  // Ocultar "Crear Cuenta", transformar "Iniciar Sesión" en "Cerrar Sesión"
  if (registerBtn) registerBtn.style.display = 'none';
  if (loginBtn) {
    loginBtn.textContent = 'Cerrar sesión';
    loginBtn.onclick = () => {
      auth.signOut().then(() => location.reload());
    };
  }
 
  // Reemplazar imagen anónima con círculo de perfil
  const nombreMostrar = perfil?.nombre || user.email.split('@')[0];
  const inicial       = nombreMostrar.charAt(0).toUpperCase();
 
  let profileEl = document.querySelector('.profile-circle') || document.querySelector('.profile-pic');
  if (profileEl) {
    if (!profileEl.classList.contains('profile-circle')) {
      const circle = document.createElement('div');
      circle.className = 'profile-circle';
      circle.title     = `${nombreMostrar} · ${perfil?.flashmindId || ''}`;
      circle.onclick   = () => abrirPanelPerfil(user, perfil);
      circle.style.cssText = `
        width:40px;height:40px;border-radius:50%;
        background:linear-gradient(135deg,#c84b4b,#ffbd59);
        display:flex;align-items:center;justify-content:center;
        font-weight:700;font-size:17px;color:#fff;cursor:pointer;
        border:2px solid rgba(255,255,255,0.3);flex-shrink:0;
        transition:transform 0.2s,box-shadow 0.2s;
        box-shadow:0 4px 14px rgba(200,75,75,0.35);
      `;
      circle.onmouseenter = () => circle.style.transform = 'scale(1.08)';
      circle.onmouseleave = () => circle.style.transform = 'scale(1)';
      circle.textContent = inicial;
      profileEl.replaceWith(circle);
    } else {
      profileEl.textContent = inicial;
      profileEl.onclick = () => abrirPanelPerfil(user, perfil);
    }
  }
}
 
// ── 5. PANEL DE PERFIL ──────────────────────────────────────
function abrirPanelPerfil(user, perfil) {
  let panel = document.getElementById('profilePanel');
  if (panel) { panel.remove(); return; } // toggle
 
  const nombre    = perfil?.nombre    || user.email.split('@')[0];
  const fmId      = perfil?.flashmindId || '—';
  const rol       = perfil?.rol        || 'estudiante';
  const puntos    = perfil?.puntos     ?? 0;
  const nivel     = perfil?.nivel      ?? 1;
  const plan      = perfil?.plan       || 'gratuito';
  const fechaReg  = perfil?.fecha_registro?.toDate
    ? perfil.fecha_registro.toDate().toLocaleDateString('es-CL')
    : '—';
  const inicial   = nombre.charAt(0).toUpperCase();
 
  panel = document.createElement('div');
  panel.id = 'profilePanel';
  panel.style.cssText = `
    position:fixed;top:70px;right:16px;width:300px;
    background:rgba(28,27,29,0.97);backdrop-filter:blur(20px);
    border:1px solid rgba(255,255,255,0.12);border-radius:20px;
    padding:24px;z-index:2000;box-shadow:0 20px 60px rgba(0,0,0,0.5);
    color:#fff;font-family:'DM Sans',sans-serif;
    animation:slideDown 0.2s ease;
  `;
 
  // Agregar animación al documento si no existe
  if (!document.getElementById('profilePanelStyle')) {
    const st = document.createElement('style');
    st.id = 'profilePanelStyle';
    st.textContent = `
      @keyframes slideDown{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
    `;
    document.head.appendChild(st);
  }
 
  const rolColor = { admin:'#ffbd59', docente:'#0097b2', estudiante:'#34d399' }[rol] || '#aaa';
  const planBadge = plan === 'premium'
    ? `<span style="background:linear-gradient(90deg,#ffbd59,#ff8c42);color:#000;padding:2px 10px;border-radius:20px;font-size:11px;font-weight:700;">⭐ PREMIUM</span>`
    : `<span style="background:rgba(255,255,255,0.1);color:#aaa;padding:2px 10px;border-radius:20px;font-size:11px;">GRATUITO</span>`;
 
  panel.innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px;">
      <div style="width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#c84b4b,#ffbd59);
        display:flex;align-items:center;justify-content:center;font-weight:700;font-size:22px;
        box-shadow:0 6px 20px rgba(200,75,75,0.4);flex-shrink:0;">${inicial}</div>
      <div>
        <div style="font-weight:700;font-size:16px;">${nombre}</div>
        <div style="font-size:12px;color:#aaa;margin-top:2px;">${user.email}</div>
        <div style="margin-top:5px;">${planBadge}</div>
      </div>
    </div>
 
    <div style="background:rgba(255,255,255,0.05);border-radius:12px;padding:14px;margin-bottom:14px;">
      <div style="font-size:11px;color:#888;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em;">FlashmindID</div>
      <div style="font-family:'Space Mono',monospace;font-size:15px;font-weight:700;color:#ffbd59;
        display:flex;align-items:center;gap:8px;">
        ${fmId}
        <button onclick="navigator.clipboard.writeText('${fmId}').then(()=>mostrarMensaje('ID copiado ✓','ok'))"
          style="background:none;border:1px solid rgba(255,189,89,0.3);color:#ffbd59;cursor:pointer;
          border-radius:6px;padding:2px 8px;font-size:11px;transition:0.2s;"
          onmouseenter="this.style.background='rgba(255,189,89,0.15)'"
          onmouseleave="this.style.background='none'">Copiar</button>
      </div>
    </div>
 
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
      <div style="background:rgba(255,255,255,0.05);border-radius:10px;padding:12px;text-align:center;">
        <div style="font-size:22px;font-weight:700;color:#ffbd59;">${puntos}</div>
        <div style="font-size:11px;color:#888;margin-top:2px;">Puntos</div>
      </div>
      <div style="background:rgba(255,255,255,0.05);border-radius:10px;padding:12px;text-align:center;">
        <div style="font-size:22px;font-weight:700;color:#0097b2;">Nv.${nivel}</div>
        <div style="font-size:11px;color:#888;margin-top:2px;">Nivel</div>
      </div>
    </div>
 
    <div style="font-size:12px;color:#666;display:flex;justify-content:space-between;margin-bottom:16px;">
      <span>Rol: <span style="color:${rolColor};font-weight:600;">${rol.charAt(0).toUpperCase()+rol.slice(1)}</span></span>
      <span>Desde: ${fechaReg}</span>
    </div>
 
    <button onclick="auth.signOut().then(()=>location.reload())"
      style="width:100%;padding:10px;border-radius:10px;border:1px solid rgba(200,75,75,0.4);
      background:rgba(200,75,75,0.15);color:#ff7070;font-weight:600;cursor:pointer;
      font-family:'DM Sans',sans-serif;font-size:14px;transition:0.2s;"
      onmouseenter="this.style.background='rgba(200,75,75,0.28)'"
      onmouseleave="this.style.background='rgba(200,75,75,0.15)'">
      Cerrar sesión
    </button>
  `;
 
  document.body.appendChild(panel);
 
  // Cerrar al clic fuera
  setTimeout(() => {
    document.addEventListener('click', function cerrar(e) {
      if (!panel.contains(e.target) && !document.querySelector('.profile-circle')?.contains(e.target)) {
        panel.remove();
        document.removeEventListener('click', cerrar);
      }
    });
  }, 100);
}
 
// ── 6. MODAL DE AUTH ────────────────────────────────────────
function abrirModal(modo = 'login') {
  const modal = document.getElementById('authModal');
  if (!modal) return;
  modal.style.display = 'flex';
  cambiarModoModal(modo);
}
 
function toggleModal(show) {
  const modal = document.getElementById('authModal');
  if (modal) modal.style.display = show ? 'flex' : 'none';
}
 
function cambiarModoModal(modo) {
  const panelLogin    = document.getElementById('panel-login');
  const panelRegistro = document.getElementById('panel-registro');
  const tabLogin      = document.getElementById('tab-login');
  const tabRegistro   = document.getElementById('tab-registro');
 
  if (modo === 'login') {
    panelLogin.style.display    = 'flex';
    panelRegistro.style.display = 'none';
    tabLogin.classList.add('active');
    tabRegistro.classList.remove('active');
  } else {
    panelLogin.style.display    = 'none';
    panelRegistro.style.display = 'flex';
    tabRegistro.classList.add('active');
    tabLogin.classList.remove('active');
  }
}
 
window.addEventListener('click', (e) => {
  const modal = document.getElementById('authModal');
  if (e.target === modal) toggleModal(false);
});
 
// ── 7. TARJETA DE BIENVENIDA ────────────────────────────────
function mostrarBienvenida(nombre, flashmindId) {
  const card = document.createElement('div');
  card.style.cssText = `
    position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);
    background:rgba(28,27,29,0.98);backdrop-filter:blur(24px);
    border:1px solid rgba(255,189,89,0.3);border-radius:24px;
    padding:36px 40px;z-index:3000;box-shadow:0 24px 80px rgba(0,0,0,0.6);
    color:#fff;font-family:'DM Sans',sans-serif;text-align:center;
    min-width:300px;animation:slideDown 0.3s ease;
  `;
  card.innerHTML = `
    <div style="font-size:48px;margin-bottom:12px;">🎉</div>
    <h2 style="font-size:22px;margin:0 0 6px;">¡Bienvenido, ${nombre}!</h2>
    <p style="color:#aaa;font-size:14px;margin:0 0 20px;">Tu cuenta Flashmind está lista</p>
    <div style="background:rgba(255,189,89,0.1);border:1px solid rgba(255,189,89,0.3);
      border-radius:12px;padding:14px;margin-bottom:22px;">
      <div style="font-size:11px;color:#888;margin-bottom:6px;text-transform:uppercase;letter-spacing:.06em;">Tu FlashmindID</div>
      <div style="font-family:'Space Mono',monospace;font-size:20px;font-weight:700;color:#ffbd59;">${flashmindId}</div>
      <div style="font-size:12px;color:#666;margin-top:6px;">Guárdalo — es tu identificador único</div>
    </div>
    <button onclick="this.closest('div[style]').remove()"
      style="width:100%;padding:12px;border-radius:10px;border:none;
      background:linear-gradient(135deg,#c84b4b,#ffbd59);color:#fff;
      font-weight:700;font-size:15px;cursor:pointer;font-family:'DM Sans',sans-serif;">
      Empezar a estudiar →
    </button>
  `;
  document.body.appendChild(card);
}
 
// ── 8. NAVEGACIÓN ───────────────────────────────────────────
function showSection(id) {
  if (id === 'ia') { window.location.href = 'ia.html'; return; }
 
  const vistas = ['home-view', 'clases-view', 'grupos-view'];
  vistas.forEach(v => { const el = document.getElementById(v); if (el) el.style.display = 'none'; });
 
  const mapa = { inicio:'home-view', home:'home-view', clases:'clases-view', grupos:'grupos-view' };
  const vistaId = mapa[id] || (id + '-view');
  const el = document.getElementById(vistaId);
  if (el) el.style.display = 'flex';
  if (el) {
    el.style.display = 'flex';
    if (id === 'clases') {
      const sel = document.getElementById('claseSeleccionada');
      if (sel) cargarArchivosDeClase(sel.value);
    }
  }
}
 
function handleNavClick(event, sectionId, groupId) {
  showSection(sectionId);
  const sub = document.getElementById(groupId);
  if (sub) sub.style.display = sub.style.display === 'flex' ? 'none' : 'flex';
}
 
function toggleSidebar() {
  document.querySelector('.sidebar')?.classList.toggle('expanded');
}
 
function toggleSettings(show) {
  console.log('Panel de ajustes:', show);
}
 
// ── 9. TOAST ────────────────────────────────────────────────
function mostrarMensaje(texto, tipo = 'info') {
  let toast = document.getElementById('toast-fm');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast-fm';
    toast.style.cssText = `
      position:fixed;bottom:28px;left:50%;transform:translateX(-50%) translateY(10px);
      padding:12px 24px;border-radius:40px;font-size:14px;z-index:9999;
      opacity:0;transition:opacity 0.25s,transform 0.25s;white-space:nowrap;
      font-family:'DM Sans',sans-serif;font-weight:500;pointer-events:none;
    `;
    document.body.appendChild(toast);
  }
  const estilos = {
    error: 'background:#2a0a0f;border:1px solid #ff5f7e;color:#ff9090;',
    ok:    'background:#0a2a1a;border:1px solid #34d399;color:#6ee7b7;',
    info:  'background:#1c1b1d;border:1px solid rgba(255,255,255,0.15);color:#fff;'
  };
  toast.style.cssText += estilos[tipo] || estilos.info;
  toast.textContent = texto;
  toast.style.opacity = '1';
  toast.style.transform = 'translateX(-50%) translateY(0)';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(-50%) translateY(10px)';
  }, 3800);
}
 
// ── 10. UI HELPER ───────────────────────────────────────────
function setLoadingBtn(id, loading) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.disabled = loading;
  if (loading) {
    btn.dataset.originalText = btn.textContent;
    btn.innerHTML = '<span style="opacity:0.7">Cargando…</span>';
  } else {
    btn.textContent = btn.dataset.originalText || btn.textContent;
  }
}
 
// ── 11. SUBIDA DE ARCHIVOS ──────────────────────────────────
function subirArchivo() {
  if (!auth.currentUser) { mostrarMensaje('Inicia sesión para subir archivos.', 'error'); return; }
  const input  = document.getElementById('inputArchivo');
  const clase  = document.getElementById('claseSeleccionada')?.value || 'general';
  const archivo = input?.files[0];
  if (!archivo) return;
  if (archivo.size > 5 * 1024 * 1024) {
    mostrarMensaje('Archivo demasiado grande (máx. 5 MB).', 'error');
    input.value = ''; return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    db.collection('archivos').add({
      nombre: archivo.name, base64: e.target.result, clase,
      tipo: archivo.type, tamaño: archivo.size,
      fecha: new Date(), usuario: auth.currentUser.uid
    })
    .then(() => { input.value = ''; mostrarMensaje('✅ Archivo subido', 'ok'); })
    .then(() => { 
      input.value = ''; 
      mostrarMensaje('✅ Archivo subido', 'ok'); 
      cargarArchivosDeClase(clase);
    })
    .catch(err => mostrarMensaje('Error: ' + err.message, 'error'));
  };
  reader.readAsDataURL(archivo);
}

function cargarArchivosDeClase(clase) {
  const ul = document.getElementById('archivosUl');
  const sinArchivos = document.getElementById('sinArchivos');
  if (!ul) return;

  ul.innerHTML = '';
  if (sinArchivos) { sinArchivos.style.display = 'none'; sinArchivos.innerText = 'No hay archivos en esta clase aún.'; }

  db.collection('archivos').where('clase', '==', clase).get()
    .then(snapshot => {
      if (snapshot.empty) {
        if (sinArchivos) sinArchivos.style.display = 'block';
        return;
      }
      const docs = [];
      snapshot.forEach(doc => docs.push({ id: doc.id, ...doc.data() }));
      docs.sort((a, b) => (b.fecha?.toMillis?.() || 0) - (a.fecha?.toMillis?.() || 0));
      docs.forEach(data => agregarArchivoALista(data.nombre, data.base64, data.tipo, data.id));
    })
    .catch(err => {
      console.error(err);
      if (sinArchivos) { sinArchivos.style.display = 'block'; sinArchivos.innerText = 'Error al cargar archivos.'; }
    });
}

function agregarArchivoALista(nombre, base64, tipo, docId) {
  const ul = document.getElementById('archivosUl');
  if (!ul) return;

  let icono = '📄';
  if (tipo?.startsWith('image/'))                          icono = '🖼️';
  else if (tipo === 'application/pdf')                     icono = '📕';
  else if (tipo?.includes('word'))                         icono = '📝';
  else if (tipo?.includes('spreadsheet') || tipo?.includes('excel'))      icono = '📊';
  else if (tipo?.includes('presentation') || tipo?.includes('powerpoint')) icono = '📊';

  const li = document.createElement('li');
  li.className = 'archivo-item';

  const a = document.createElement('a');
  a.href     = base64;
  a.download = nombre;
  a.target   = '_blank';
  a.className = 'archivo-nombre';
  a.textContent = nombre;

  const btnEliminar = document.createElement('button');
  btnEliminar.innerHTML = '<i class="fa-solid fa-trash"></i>';
  btnEliminar.className = 'btn-eliminar';
  btnEliminar.title = 'Eliminar archivo';
  btnEliminar.onclick = () => eliminarArchivo(docId, li);

  li.innerHTML = `<span class="archivo-icono">${icono}</span>`;
  li.appendChild(a);
  li.appendChild(btnEliminar);

  ul.appendChild(li);
}

function eliminarArchivo(docId, liElement) {
  if (!confirm('¿Eliminar este archivo?')) return;
  db.collection('archivos').doc(docId).delete()
    .then(() => {
      liElement.remove();
      mostrarMensaje('Archivo eliminado', 'info');
      const ul = document.getElementById('archivosUl');
      const sinArchivos = document.getElementById('sinArchivos');
      if (ul && ul.children.length === 0 && sinArchivos) {
        sinArchivos.style.display = 'block';
      }
    })
    .catch(err => mostrarMensaje('Error al eliminar: ' + err.message, 'error'));
}