// ============================================================
// 1. CONFIGURACIÓN DE FIREBASE
// ============================================================
const firebaseConfig = {
  apiKey: "AIzaSyBtpuF3dRb8mRx_gx79qOYb6AX40aJvkkc",
  authDomain: "flashmind-8c964.firebaseapp.com",
  projectId: "flashmind-8c964",
  storageBucket: "flashmind-8c964.firebasestorage.app",
  messagingSenderId: "354760717460",
  appId: "1:354760717460:web:985452a2df91b989cfb081",
  measurementId: "G-CMX6GJH9R8"
};
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const auth = firebase.auth();
const db   = firebase.firestore();
// ============================================================
// 2. NAVEGACIÓN
// ============================================================
function showSection(id) {
  const secciones = ['home-view', 'clases-view', 'ia-view'];
  secciones.forEach(vid => {
    const el = document.getElementById(vid);
    if (el) el.style.display = 'none';
  });
  if (id === 'ia') {
    window.location.href = 'ia.html';
    return;
  }
  const mapa = {
    inicio: 'home-view',
    home:   'home-view',
    clases: 'clases-view',
  };
  const vistaId = mapa[id] || (id + '-view');
  const vista = document.getElementById(vistaId);
  if (vista) {
    vista.style.display = 'block';
    if (id === 'clases') {
      const sel = document.getElementById('claseSeleccionada');
      if (sel) cargarArchivosDeClase(sel.value);
    }
  }
}
// Manejo de clic en ítem de navegación + toggle del subgrupo
function handleNavClick(event, sectionId, groupId) {
  showSection(sectionId);
  if (groupId) {
    const subgroup = document.getElementById(groupId);
    if (subgroup) {
      const abierto = subgroup.style.display === 'flex';
      subgroup.style.display = abierto ? 'none' : 'flex';
    }
  }
}
// Toggle del sidebar (expandir / contraer)
function toggleSidebar() {
  const sidebar = document.querySelector('.sidebar');
  if (sidebar) sidebar.classList.toggle('expanded');
}
// ============================================================
// 3. MODAL DE AUTENTICACIÓN
// ============================================================
function toggleModal(show) {
  const modal = document.getElementById('authModal');
  if (modal) modal.style.display = show ? 'flex' : 'none';
}
// Cerrar modal al hacer clic en el fondo
window.addEventListener('click', (e) => {
  const modal = document.getElementById('authModal');
  if (e.target === modal) toggleModal(false);
});
// ============================================================
// 4. AUTENTICACIÓN (Login / Registro unificado)
// ============================================================
function manejarAuth() {
  const email = document.getElementById('email').value.trim();
  const pass  = document.getElementById('password').value;
  if (!email || !pass) { alert('Por favor rellena todos los campos.'); return; }
  auth.signInWithEmailAndPassword(email, pass)
    .then((cred) => {
      toggleModal(false);
      mostrarToast('¡Bienvenido de nuevo! 👋');
      actualizarUI(cred.user);
    })
    .catch((err) => {
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        // Intentamos registrar
        auth.createUserWithEmailAndPassword(email, pass)
          .then((cred) => {
            db.collection('usuarios').doc(cred.user.uid).set({
              correo: email,
              puntos: 0,
              fecha_registro: new Date()
            });
            toggleModal(false);
            mostrarToast('¡Cuenta creada! Bienvenido 🚀');
            actualizarUI(cred.user);
          })
          .catch(e => alert('Error al crear cuenta: ' + e.message));
      } else {
        alert('Error: ' + err.message);
      }
    });
}
// Conectar el formulario del modal al handler
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registro-form');
  if (form) form.addEventListener('submit', (e) => { e.preventDefault(); manejarAuth(); });
  // Mostrar la home al cargar
  showSection('inicio');
});
// ============================================================
// 5. UI DE USUARIO LOGUEADO / DESLOGUEADO
// ============================================================
function actualizarUI(user) {
  const loginBtn   = document.getElementById('loginBtn');
  const profilePic = document.querySelector('.profile-pic');
  if (user) {
    if (loginBtn) {
      loginBtn.textContent = 'Cerrar Sesión';
      loginBtn.onclick = () => {
        auth.signOut().then(() => { window.location.reload(); });
      };
    }
    if (profilePic) {
      // Usar avatar dinámico si no tiene foto
      profilePic.src = user.photoURL ||
        `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.email)}&backgroundColor=4f8eff&textColor=fff`;
    }
  } else {
    if (loginBtn) {
      loginBtn.textContent = 'Iniciar Sesión';
      loginBtn.onclick = () => toggleModal(true);
    }
    if (profilePic) profilePic.src = 'imgs/anonymous.png';
  }
}
// Escuchar cambios de sesión
auth.onAuthStateChanged((user) => {
  actualizarUI(user);
});
// ============================================================
// 6. GESTIÓN DE ARCHIVOS
// ============================================================
function subirArchivo() {
  const inputArchivo = document.getElementById('inputArchivo');
  const archivo = inputArchivo?.files[0];
  const clase   = document.getElementById('claseSeleccionada')?.value || 'general';
  if (!archivo) return;
  if (archivo.size > 5 * 1024 * 1024) {
    alert('El archivo supera el límite de 5 MB.');
    inputArchivo.value = '';
    return;
  }
  const barraProgreso = document.getElementById('barraProgreso');
  const progresoBar   = document.getElementById('progreso-bar');
  const progresoTexto = document.getElementById('progresoTexto');
  if (barraProgreso) barraProgreso.style.display = 'flex';
  if (progresoBar)   progresoBar.style.width = '30%';
  if (progresoTexto) progresoTexto.innerText = 'Leyendo…';
  const reader = new FileReader();
  reader.onload = (e) => {
    const base64 = e.target.result;
    if (progresoBar)   progresoBar.style.width = '70%';
    if (progresoTexto) progresoTexto.innerText = 'Guardando…';
    db.collection('archivos').add({
      nombre:  archivo.name,
      base64:  base64,
      clase:   clase,
      tipo:    archivo.type,
      tamaño:  archivo.size,
      fecha:   new Date(),
      usuario: auth.currentUser?.uid || 'anonimo'
    })
    .then(() => {
      if (progresoBar)   progresoBar.style.width = '100%';
      if (progresoTexto) progresoTexto.innerText = '100%';
      setTimeout(() => {
        if (barraProgreso) barraProgreso.style.display = 'none';
        if (progresoBar)   progresoBar.style.width = '0%';
        if (progresoTexto) progresoTexto.innerText = '0%';
      }, 800);
      inputArchivo.value = '';
      mostrarToast('✅ Archivo subido correctamente');
      cargarArchivosDeClase(clase);
    })
    .catch(err => alert('Error al guardar: ' + err.message));
  };
  reader.onerror = () => alert('Error al leer el archivo.');
  reader.readAsDataURL(archivo);
}
function cargarArchivosDeClase(clase) {
  const ul          = document.getElementById('archivosUl');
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
  btnEliminar.textContent = '🗑️';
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
      mostrarToast('Archivo eliminado');
      const ul = document.getElementById('archivosUl');
      const sinArchivos = document.getElementById('sinArchivos');
      if (ul && ul.children.length === 0 && sinArchivos) {
        sinArchivos.style.display = 'block';
      }
    })
    .catch(err => alert('Error al eliminar: ' + err.message));
}
// ============================================================
// 7. TOAST (notificaciones ligeras)
// ============================================================
function mostrarToast(msg, tipo = 'ok') {
  let toast = document.getElementById('toast-global');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast-global';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.className = 'toast-visible toast-' + tipo;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.className = ''; }, 3000);
}
// ============================================================
// 8. SETTINGS (placeholder — se puede ampliar)
// ============================================================
function toggleSettings(show) {
  mostrarToast('⚙️ Ajustes próximamente…', 'info');
}