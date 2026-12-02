'use strict';

const API_URL = 'https://script.google.com/macros/s/AKfycbyDnG0ECwyYfDZQ4afTsTJYSdTCh1MfxrjCd-Zl8IKWfuxRXSvYjESR_GZMn_RnFk0/exec';
const REQUEST_TIMEOUT_MS = 45000;

const form = document.getElementById('product-form');
const cameraInput = document.getElementById('camera-input');
const galleryInput = document.getElementById('gallery-input');
const photoPreview = document.getElementById('photo-preview');
const photoPreviewWrap = document.getElementById('photo-preview-wrap');
const photoEmpty = document.getElementById('photo-empty');
const photoError = document.getElementById('photo-error');
const cameraLabel = document.getElementById('camera-label');
const message = document.getElementById('form-message');
const submitButton = document.getElementById('submit-button');
const submitLabel = document.getElementById('submit-label');

let selectedPhoto = null;
let previewUrl = '';
let submissionId = null;

function showMessage(text, type) {
  message.textContent = text;
  message.className = `form-message ${type}`;
  message.hidden = false;
}

function clearMessage() {
  message.textContent = '';
  message.className = 'form-message';
  message.hidden = true;
}

function setPhoto(file) {
  if (!file) return;

  if (!file.type || !file.type.startsWith('image/')) {
    showMessage('El archivo seleccionado no es una imagen. Elige una fotografía en formato de imagen.', 'error');
    return;
  }

  selectedPhoto = file;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  photoPreview.src = previewUrl;
  photoPreviewWrap.hidden = false;
  photoEmpty.hidden = true;
  photoError.hidden = true;
  cameraLabel.textContent = 'Reemplazar fotografía';
  clearMessage();
}

cameraInput.addEventListener('change', () => setPhoto(cameraInput.files[0]));
galleryInput.addEventListener('change', () => setPhoto(galleryInput.files[0]));

function getFieldValue(name) {
  return String(new FormData(form).get(name) || '').trim();
}

function validateForm() {
  const requiredFields = [
    ['nombre', 'Escribe el nombre del producto.'],
    ['categoria', 'Selecciona una categoría.'],
    ['talla', 'Escribe la talla del producto.'],
    ['color', 'Escribe el color del producto.'],
    ['precio', 'Ingresa un precio válido.'],
    ['stock', 'Ingresa un stock válido.']
  ];

  for (const [name, hint] of requiredFields) {
    const input = form.elements.namedItem(name);
    const value = getFieldValue(name);
    if (!value || !input.checkValidity()) {
      input.focus();
      input.reportValidity();
      showMessage(hint, 'error');
      return false;
    }
  }

  if (!selectedPhoto) {
    photoError.hidden = false;
    showMessage('Falta seleccionar una fotografía.', 'error');
    document.querySelector('.photo-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  }

  photoError.hidden = true;
  return true;
}

async function buildRequestBody() {
  const body = {
    nombre: getFieldValue('nombre'),
    categoria: getFieldValue('categoria'),
    subcategoria: getFieldValue('subcategoria'),
    talla: getFieldValue('talla'),
    color: getFieldValue('color'),
    precio: getFieldValue('precio'),
    stock: getFieldValue('stock'),
    temporada: getFieldValue('temporada'),
    descripcion: getFieldValue('descripcion'),

    destacado: form.elements.namedItem('destacado').checked,
    esNovedad: form.elements.namedItem('es_novedad').checked,
    activo: true
  };

  if (!submissionId) {
    submissionId =
      window.crypto &&
      typeof window.crypto.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  body.submission_id = submissionId;

  // Convertir fotografía a Base64
  if (!selectedPhoto) {
    throw new Error('Debes seleccionar una fotografía.');
  }

  body.imagenBase64 = await fileToBase64(selectedPhoto);

  return JSON.stringify(body);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);

    reader.onerror = () => {
      reject(new Error('No se pudo leer la fotografía.'));
    };

    reader.readAsDataURL(file);
  });
}

function makeThumbnailUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';

  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.hostname !== 'drive.google.com') return '';

    let fileId = url.searchParams.get('id');
    if (!fileId) {
      const match = url.pathname.match(/\/file\/d\/([^/]+)/);
      if (match) fileId = match[1];
    }

    if (!fileId || /ID_DE_LA_IMAGEN|PENDIENTE/i.test(fileId)) return '';
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1200`;
  } catch (error) {
    return '';
  }
}

async function readApiResponse(response) {
  const rawBody = await response.text();
  let data;

  try {
    data = JSON.parse(rawBody);
  } catch (error) {
    throw new Error(
      'Apps Script devolvió una respuesta que no es JSON. Revisa el formato de respuesta del endpoint.'
    );
  }

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.error ||
      `El servidor respondió con el estado ${response.status}.`
    );
  }

  if (!data || data.success !== true) {
    throw new Error(
      (data && (data.message || data.error)) ||
      'Apps Script no confirmó el registro del producto.'
    );
  }

  // Apps Script puede devolver urlImagen o url_imagen.
  const responseUrl =
    data.url_imagen ||
    data.urlImagen ||
    (data.producto && (data.producto.url_imagen || data.producto.urlImagen));

  const thumbnailUrl = makeThumbnailUrl(responseUrl);

  if (!thumbnailUrl) {
    throw new Error(
      'Apps Script no devolvió una url de imagen válida de Google Drive. Comprueba el registro antes de volver a enviarlo.'
    );
  }

  return data;
}

async function sendProduct(body) {
  const controller = new AbortController();

  let timedOut = false;

  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: body,
      signal: controller.signal
    });

    await readApiResponse(response);

  } catch (error) {

    if (timedOut) {
      throw new Error(
        'La solicitud tardó demasiado. Comprueba tu conexión y el estado del registro antes de volver a intentarlo.'
      );
    }

    if (error.name === 'AbortError') {
      throw new Error(
        'La solicitud fue cancelada antes de recibir respuesta.'
      );
    }

    if (error instanceof TypeError) {
      throw new Error(
        'No se pudo conectar con Apps Script. Revisa tu conexión, la URL publicada y los permisos/CORS del endpoint.'
      );
    }

    throw error;

  } finally {
    window.clearTimeout(timeoutId);
  }
}

function clearPhoto() {
  selectedPhoto = null;
  cameraInput.value = '';
  galleryInput.value = '';
  photoPreview.removeAttribute('src');
  photoPreviewWrap.hidden = true;
  photoEmpty.hidden = false;
  photoError.hidden = true;
  cameraLabel.textContent = 'Tomar fotografía';
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = '';
}

form.addEventListener('input', () => {
  submissionId = null;
});
form.addEventListener('change', () => {
  submissionId = null;
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage();

  if (!validateForm()) return;

  if (API_URL === 'PENDIENTE_CONFIGURAR') {
    showMessage('La URL de Apps Script todavía no está configurada. Actualiza API_URL en app.js antes de guardar productos.', 'error');
    return;
  }

  let requestBody;

  try {
    requestBody = await buildRequestBody();
  } catch (error) {
    showMessage(`⚠️ ${error.message}`, 'error');
    return;
  }

  submitButton.disabled = true;
  submitButton.classList.add('is-loading');
  submitLabel.textContent = 'Guardando...';
  form.querySelectorAll('input, select, textarea').forEach((control) => {
    control.disabled = true;
  });

  try {
    await sendProduct(requestBody);
    form.reset();
    clearPhoto();
    submissionId = null;
    showMessage('✓ Producto guardado correctamente. Ya puedes registrar otro.', 'success');
  } catch (error) {
    showMessage(`⚠️ ${error.message}`, 'error');
  } finally {
    form.querySelectorAll('input, select, textarea').forEach((control) => {
      control.disabled = false;
    });
    submitButton.disabled = false;
    submitButton.classList.remove('is-loading');
    submitLabel.textContent = 'Guardar producto';
  }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      showMessage('No se pudo activar el modo instalable. La aplicación sigue disponible en línea.', 'error');
    });
  });
}
