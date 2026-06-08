// 1. CONFIGURACIÓN DE FIREBASE (El "Pasaporte")
const firebaseConfig = {
  apiKey: "AIzaSyBtpuf3DRb8mRx_gx79qOYb6AX40aJvkkc",
  authDomain: "flashmind-8c964.firebaseapp.com",
  projectId: "flashmind-8c964",
  storageBucket: "flashmind-8c964.firebasestorage.app",
  messagingSenderId: "354760717460",
  appId: "1:354760717460:web:985452a2df91b989cfb081",
  measurementId: "G-CMX6GJH9R8"
};

// 2. INICIALIZACIÓN
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const auth = firebase.auth();
const db = firebase.firestore(); // Base de datos lista para Ranking, IA y Archivos

// ==========================================
// 3. NAVEGACIÓN PRINCIPAL
// ==========================================
function showSection(id) {
    // 1. Saltos directos a otras páginas (IA y Grupos)
    if (id === 'ia') {
        window.location.href = 'ia.html';
        return; 
    }
    if (id === 'grupos') {
        window.location.href = 'grupos.html';
        return;
    }

    // 2. Escondemos todas las vistas de la página actual
    const todasLasVistas = ['home-view', 'ia-view', 'clases-view', 'grupos-view'];
    todasLasVistas.forEach(vista => {
        const elemento = document.getElementById(vista);
        if (elemento) elemento.style.display = 'none';
    });

    // 3. Determinamos qué vista encender
    let vistaId = '';
    if (id === 'inicio' || id === 'home') vistaId = 'home-view';
    else if (id === 'clases') vistaId = 'clases-view';
    else vistaId = id + '-view';

    const vistaActiva = document.getElementById(vistaId);
    if (vistaActiva) vistaActiva.style.display = 'flex';
}

// Función para manejar los clics del menú lateral
function handleNavClick(event, sectionId, groupId) {
    showSection(sectionId);
    const subgroup = document.getElementById(groupId);
    if (subgroup) {
        const isVisible = subgroup.style.display === 'flex';
        subgroup.style.display = isVisible ? 'none' : 'flex';
    }
}

// ==========================================
// 4. LÓGICA DEL MODAL (Iniciar Sesión)
// ==========================================
function toggleModal(show) {
    const modal = document.getElementById('authModal');
    if (modal) modal.style.display = show ? 'flex' : 'none';
}

window.onclick = function(event) {
    const modal = document.getElementById('authModal');
    if (event.target == modal) {
        toggleModal(false);
    }
}

// ==========================================
// 5. MANEJO DE USUARIOS
// ==========================================
function manejarAuth() {
    const email = document.getElementById('email').value;
    const pass = document.getElementById('password').value;

    if (!email || !pass) {
        alert("Por favor rellena todos los campos");
        return;
    }

    // Intentamos iniciar sesión
    auth.signInWithEmailAndPassword(email, pass)
        .then((userCredential) => {
            alert("¡Bienvenido de nuevo!");
            toggleModal(false);
            actualizarPerfil(userCredential.user);
        })
        .catch((error) => {
            // Si el usuario no existe, lo creamos automáticamente
            if (error.code === 'auth/user-not-found') {
                auth.createUserWithEmailAndPassword(email, pass)
                    .then((userCredential) => {
                        alert("¡Cuenta creada y sesión iniciada!");
                        db.collection("usuarios").doc(userCredential.user.uid).set({
                            correo: email,
                            puntos: 0,
                            fecha_registro: new Date()
                        });
                        toggleModal(false);
                    })
                    .catch(err => alert("Error al crear cuenta: " + err.message));
            } else {
                alert("Error: " + error.message);
            }
        });
}

function actualizarPerfil(user) {
    const profileBox = document.querySelector('.profile-circle');
    if (profileBox) {
        profileBox.innerText = user.email.charAt(0).toUpperCase();
    }
}

// Función para expandir/contraer el menú lateral
function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        sidebar.classList.toggle('expanded');
    }
}

// ==========================================
// 6. ESCUCHADORES DE ESTADO
// ==========================================
// Mantiene la sesión activa
auth.onAuthStateChanged((user) => {
    if (user) {
        console.log("Usuario conectado:", user.email);
        actualizarPerfil(user);
    } else {
        console.log("No hay usuario");
    }
});

// Seguro Anti-Páginas en Blanco (Para cuando presionan "Atrás")
window.addEventListener('pageshow', function(event) {
    if (event.persisted) {
        showSection('inicio');
    }
});

// ==========================================
// 7. GESTIÓN DE ARCHIVOS
// ==========================================
function subirArchivo() {
    const inputArchivo = document.getElementById('inputArchivo');
    const archivo = inputArchivo ? inputArchivo.files[0] : null;
    const claseElemento = document.getElementById('claseSeleccionada');
    const clase = claseElemento ? claseElemento.value : 'general';

    if (!archivo) return;

    if (archivo.size > 5 * 1024 * 1024) {
        alert('El archivo es demasiado grande. El límite es 5MB.');
        inputArchivo.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        const base64 = e.target.result; 

        db.collection('archivos').add({
            nombre: archivo.name,
            base64: base64,
            clase: clase,
            tipo: archivo.type,
            tamaño: archivo.size,
            fecha: new Date(),
            usuario: auth.currentUser ? auth.currentUser.uid : 'anonimo'
        })
        .then(() => {
            inputArchivo.value = '';
            alert('✅ Archivo subido correctamente');
        })
        .catch((err) => {
            alert('Error al guardar el archivo: ' + err.message);
        });
    };

    reader.readAsDataURL(archivo);
}

//buscar amigos
function buscarAmigo() {

    const inputVal = document.getElementById('buscarIdInput').value.trim();
    const cajaResultado = document.getElementById('resultadoBusqueda');
    if (!inputVal) {
        alert("Por favor ingresa un correo para buscar.");
        return;
    }
    cajaResultado.style.display = 'block';
    cajaResultado.innerHTML = '<p style="color: white;">Buscando en la base de datos...</p>';


    db.collection('usuarios').where('correo', '==', inputVal).get()
        .then((querySnapshot) => {
            
            if (querySnapshot.empty) {
                cajaResultado.innerHTML = `
                    <div style="background: rgba(200, 75, 75, 0.2); border: 1px solid var(--red-usm); padding: 15px; border-radius: 12px; color: white;">
                        ❌ Usuario no encontrado. Revisa que el correo esté bien escrito.
                    </div>`;
                return;
            }

            querySnapshot.forEach((doc) => {
                const datosAmigo = doc.data();
                cajaResultado.innerHTML = `
                    <div style="background: rgba(0, 151, 178, 0.15); border: 1px solid var(--blue-ia); padding: 20px; border-radius: 15px; display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <h4 style="margin: 0; color: white; font-size: 18px;">✅ Estudiante Encontrado</h4>
                            <p style="margin: 5px 0 0 0; color: #b5aeb6;">${datosAmigo.correo}</p>
                        </div>
                        <button class="action-btn blue-text" style="width: auto; padding: 10px 20px;" onclick="alert('¡Próximo paso: Crear el grupo con este usuario!')">Invitar a un grupo</button>
                    </div>
                `;
            });
        })
        .catch((error) => {
            console.error("Error al buscar:", error);
            cajaResultado.innerHTML = '<p style="color: var(--red-usm);">Error al buscar. Revisa tu conexión.</p>';
        });
}