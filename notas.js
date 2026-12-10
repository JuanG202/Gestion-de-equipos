const NOTAS_API_BASE = 'https://notas-tecnologicas-backend.vercel.app/tareas';

let tareas = [];
let tareaEditandoId = null;

function normalizeTarea(t) {
  return { ...t, id: t._id || t.id };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatearFecha(fechaIso) {
  if (!fechaIso) return '';
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return '';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(fecha);
}

function mostrarError(mensaje) {
  const errorBox = document.getElementById('notasError');
  if (!errorBox) return;
  if (!mensaje) {
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
    return;
  }
  errorBox.textContent = mensaje;
  errorBox.classList.remove('hidden');
}

async function notasRequest(path = '', options = {}) {
  const res = await fetch(NOTAS_API_BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    /* respuesta vacía */
  }
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error(
        'El backend de notas respondió 401 ("Token requerido"). Como se quitó el login en el frontend, también debes desactivar la verificación de token en notas-tecnologicas-backend.'
      );
    }
    throw new Error((data && (data.mensaje || data.error)) || `Error ${res.status}`);
  }
  return data;
}

function actualizarStats() {
  const completadas = tareas.filter(t => t.completada).length;
  const pendientes = tareas.filter(t => !t.completada).length;
  document.getElementById('statCompletadas').textContent = completadas;
  document.getElementById('statPendientes').textContent = pendientes;
  document.getElementById('statTotal').textContent = tareas.length;
}

function renderListaTareas() {
  actualizarStats();
  const container = document.getElementById('listaTareasContainer');

  if (tareas.length === 0) {
    container.innerHTML = `
      <div class="lista-tareas-vacia">
        <div class="lista-tareas-vacia-contenido">
          <div class="lista-tareas-vacia-icono">📋</div>
          <h3 class="lista-tareas-vacia-titulo">No hay tareas aún</h3>
          <p class="lista-tareas-vacia-texto">
            ¡Crea tu primera tarea para comenzar a organizar tus pendientes!
          </p>
        </div>
      </div>
    `;
    return;
  }

  const tareasOrdenadas = [...tareas].sort((a, b) => {
    if (a.completada !== b.completada) {
      return a.completada ? 1 : -1;
    }
    return new Date(a.fecha || a.fechaCreacion || 0) - new Date(b.fecha || b.fechaCreacion || 0);
  });

  const cardsHtml = tareasOrdenadas.map(tarea => {
    const idAttr = escapeHtml(tarea.id);
    const fechaCreacion = formatearFecha(tarea.fechaCreacion);
    const fechaEdicion = formatearFecha(tarea.fechaActualizacion);

    return `
      <div class="tarjeta-tarea ${tarea.completada ? 'completada' : ''}">
        ${tarea.completada ? '<div class="tarjeta-badge-completada"><span>✓ Completada</span></div>' : ''}

        <div class="tarjeta-header">
          <h3 class="tarjeta-titulo">${escapeHtml(tarea.titulo)}</h3>
          <div class="tarjeta-acciones">
            <button
              type="button"
              class="tarjeta-btn-icon"
              onclick="toggleCompletada('${idAttr}')"
              title="${tarea.completada ? 'Marcar como pendiente' : 'Marcar como completada'}"
              aria-label="${tarea.completada ? 'Marcar como pendiente' : 'Marcar como completada'}"
            >
              ${tarea.completada ? '✅' : '⏳'}
            </button>
            <button
              type="button"
              class="tarjeta-btn-icon"
              onclick="editarTarea('${idAttr}')"
              title="Editar tarea"
              aria-label="Editar tarea"
            >
              ✏️
            </button>
            <button
              type="button"
              class="tarjeta-btn-icon tarjeta-btn-eliminar"
              onclick="eliminarTarea('${idAttr}')"
              title="Eliminar tarea"
              aria-label="Eliminar tarea"
            >
              🗑️
            </button>
          </div>
        </div>

        ${tarea.descripcion ? `
          <div class="tarjeta-descripcion">
            <p>${escapeHtml(tarea.descripcion)}</p>
          </div>
        ` : ''}

        <div class="tarjeta-footer">
          ${tarea.tecnico ? `
            <div class="tarjeta-tecnico">
              <span class="tarjeta-icono">👤</span>
              <span class="tarjeta-tecnico-nombre">${escapeHtml(tarea.tecnico)}</span>
            </div>
          ` : ''}

          <div class="tarjeta-fecha">
            <span class="tarjeta-icono">📅</span>
            <span class="tarjeta-fecha-texto">
              ${escapeHtml(fechaCreacion)}
              ${fechaEdicion ? `<span class="tarjeta-fecha-edicion"> (Editada: ${escapeHtml(fechaEdicion)})</span>` : ''}
            </span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="lista-tareas">
      <div class="lista-tareas-grid">
        ${cardsHtml}
      </div>
    </div>
  `;
}

function mostrarFormulario(tarea = null) {
  const form = document.getElementById('formularioTarea');
  const btnNueva = document.getElementById('btnNuevaTarea');
  const tituloForm = document.getElementById('formularioTitulo');
  const btnGuardar = document.getElementById('btnGuardarTarea');
  const campoCompletada = document.getElementById('campoCompletada');

  if (tarea) {
    tareaEditandoId = tarea.id;
    tituloForm.textContent = '✏️ Editar Tarea';
    btnGuardar.textContent = '💾 Guardar Cambios';
    document.getElementById('titulo').value = tarea.titulo || '';
    document.getElementById('descripcion').value = tarea.descripcion || '';
    document.getElementById('tecnico').value = tarea.tecnico || '';
    document.getElementById('completada').checked = Boolean(tarea.completada);
    campoCompletada.classList.remove('hidden');
  } else {
    tareaEditandoId = null;
    tituloForm.textContent = '➕ Nueva Tarea';
    btnGuardar.textContent = '✅ Crear Tarea';
    document.getElementById('titulo').value = '';
    document.getElementById('descripcion').value = '';
    document.getElementById('tecnico').value = '';
    document.getElementById('completada').checked = false;
    campoCompletada.classList.add('hidden');
  }

  form.classList.remove('hidden');
  btnNueva.classList.add('hidden');
  document.getElementById('titulo').focus();
}

function abrirFormularioNueva() {
  mostrarFormulario(null);
}

function cancelarFormulario() {
  tareaEditandoId = null;
  document.getElementById('formularioTarea').reset();
  document.getElementById('formularioTarea').classList.add('hidden');
  document.getElementById('btnNuevaTarea').classList.remove('hidden');
}

function editarTarea(id) {
  const tarea = tareas.find(t => t.id === id);
  if (!tarea) return;
  mostrarFormulario(tarea);
}

async function obtenerTareas() {
  try {
    mostrarError('');
    const data = await notasRequest('');
    tareas = Array.isArray(data) ? data.map(normalizeTarea) : [];
    renderListaTareas();
  } catch (err) {
    mostrarError(err.message);
    renderListaTareas();
  }
}

async function manejarSubmitTarea(event) {
  event.preventDefault();
  const titulo = document.getElementById('titulo').value.trim();
  const descripcion = document.getElementById('descripcion').value;
  const tecnico = document.getElementById('tecnico').value;
  const completada = document.getElementById('completada').checked;

  if (!titulo) {
    alert('Por favor ingresa un título para la tarea');
    return;
  }

  const payload = {
    titulo,
    descripcion,
    tecnico,
    completada: tareaEditandoId ? completada : false
  };

  try {
    mostrarError('');
    if (tareaEditandoId) {
      const updated = await notasRequest(`/${encodeURIComponent(tareaEditandoId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      const norm = normalizeTarea(updated);
      tareas = tareas.map(t => (t.id === tareaEditandoId ? norm : t));
    } else {
      const created = await notasRequest('', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      tareas = [...tareas, normalizeTarea(created)];
    }
    cancelarFormulario();
    renderListaTareas();
  } catch (err) {
    mostrarError(err.message);
  }
}

async function eliminarTarea(id) {
  if (!window.confirm('¿Estás seguro de que quieres eliminar esta tarea?')) {
    return;
  }
  try {
    mostrarError('');
    await notasRequest(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
    tareas = tareas.filter(t => t.id !== id);
    if (tareaEditandoId === id) {
      cancelarFormulario();
    }
    renderListaTareas();
  } catch (err) {
    mostrarError(err.message);
  }
}

async function toggleCompletada(id) {

  try {

    mostrarError('');

    // Buscar la tarea seleccionada
    const tareaActual = tareas.find(t => t.id === id);

    if (!tareaActual) {
      mostrarError('No se encontró la tarea seleccionada.');
      return;
    }

    // Cambiar el estado actual
    const nuevoEstado = !tareaActual.completada;

    // Actualizar utilizando la ruta PUT existente
    const updated = await notasRequest(
      `/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          completada: nuevoEstado
        })
      }
    );

    // Normalizar la respuesta del backend
    const norm = normalizeTarea(updated);

    // Actualizar la tarea en pantalla
    tareas = tareas.map(t =>
      t.id === id ? norm : t
    );

    // Actualizar tarjetas y estadísticas
    renderListaTareas();

    console.log(
      'Estado actualizado correctamente:',
      nuevoEstado
    );

  } catch (err) {

    console.error('Error al cambiar estado:', err);

    mostrarError(err.message);

  }

}

document.addEventListener('DOMContentLoaded', () => {
  const yearEl = document.getElementById('footerYear');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
  obtenerTareas();
});
