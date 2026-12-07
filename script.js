const fallbackProducts = [
  {
    id: 1,
    name: 'Set de verano',
    category: 'niñas',
    price: 180,
    tagline: 'Conjunto fresco para niñas',
    talla: '4',
    color: 'Pastel',
    imageUrl: '',
    stock: null,
    featured: true,
    isNew: true
  },
  {
    id: 2,
    name: 'Look urbano',
    category: 'niños',
    price: 210,
    tagline: 'Prendas cómodas para diario',
    talla: '10',
    color: 'Azul',
    imageUrl: '',
    stock: null,
    featured: true,
    isNew: false
  },
  {
    id: 3,
    name: 'Outfit casual',
    category: 'niñas',
    price: 195,
    tagline: 'Modernidad y alegría',
    talla: '5',
    color: 'Lavanda',
    imageUrl: '',
    stock: null,
    featured: true,
    isNew: false
  },
  {
    id: 4,
    name: 'Conjunto bebé',
    category: 'bebés',
    price: 160,
    tagline: 'Acolchado y muy cómodo',
    talla: '0-3M',
    color: 'Crema',
    imageUrl: '',
    stock: null,
    featured: true,
    isNew: false
  },
  {
    id: 5,
    name: 'Pijama de estrellas',
    category: 'niños',
    price: 150,
    tagline: 'Ideal para dormir y jugar',
    talla: '12',
    color: 'Estrella',
    imageUrl: '',
    stock: null,
    featured: true,
    isNew: false
  },
  {
    id: 6,
    name: 'Vestido princesa',
    category: 'niñas',
    price: 220,
    tagline: 'Elegancia para ocasiones',
    talla: '14',
    color: 'Rosa',
    imageUrl: '',
    stock: null,
    featured: true,
    isNew: false
  },
  {
    id: 7,
    name: 'Chaleco casual',
    category: 'niños',
    price: 170,
    tagline: 'Look urbano y funcional',
    talla: '14',
    color: 'Naranja',
    imageUrl: '',
    stock: null,
    featured: true,
    isNew: true
  },
  {
    id: 8,
    name: 'Body bebé',
    category: 'bebés',
    price: 90,
    tagline: 'Práctico y súper suave',
    talla: '3-6M',
    color: 'Blanco',
    imageUrl: '',
    stock: null,
    featured: true,
    isNew: false
  }
];

const PRODUCTS_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR7eHiqTumMfc5VfbqqOiJX4eBFmoybFjOeMIEzHWyAWsaIAQ9zIC4O7GkLvZwisxtghAJ1V4fz0tph/pub?gid=732232771&single=true&output=csv';
const WHATSAPP_NUMBER = '59162655363';
const cartKey = 'miomio-cart';
const demoOrderMessage = 'El catálogo está en modo demostración. Por el momento no estamos aceptando pedidos. Intenta nuevamente más tarde.';
const emptyCatalogMessage = 'El catálogo no tiene productos activos en este momento.';
const categories = ['niñas', 'niños', 'bebés'];
const productGrid = document.getElementById('productGrid');
const newProductsGrid = document.getElementById('newProductsGrid');
const featuredProductsGrid = document.getElementById('featuredProductsGrid');
const catalogCount = document.getElementById('catalogCount');
const catalogStatus = document.getElementById('catalogStatus');
const catalogStatusMessage = document.getElementById('catalogStatusMessage');
const retryCatalogButton = document.getElementById('retryCatalogButton');
const cartCount = document.getElementById('cartCount');
const cartItems = document.getElementById('cartItems');
const cartTotal = document.getElementById('cartTotal');
const cartDrawer = document.getElementById('cartDrawer');
const cartBackdrop = document.getElementById('cartBackdrop');
const cartButton = document.getElementById('cartButton');
const closeCartButton = document.getElementById('closeCart');
const checkoutLink = document.getElementById('checkoutLink');
const buyButton = document.getElementById('buyButton');
const liveMessage = document.getElementById('liveMessage');
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
const filterButtons = document.querySelectorAll('.filter-btn');
const sizeButtons = document.querySelectorAll('.size-btn');

let activeCategory = 'todos';
let activeSizeFilter = 'todos';
let products = [];
let cart = loadCart();
let catalogMode = 'loading';
let catalogAvailabilityConfirmed = false;
let removedCartProductIds = new Set();
let messageTimer;
let returnFocusTo;
let catalogLoadInProgress = false;
let checkoutValidationInProgress = false;
let checkoutValidationPassed = false;
let checkoutValidationFailed = false;
let checkoutValidatedAt = 0;
let checkoutStatusMessage = '';

const checkoutValidationMaxAge = 30000;

function announce(message) {
  liveMessage.textContent = message;
  liveMessage.classList.add('is-visible');
  window.clearTimeout(messageTimer);
  messageTimer = window.setTimeout(() => {
    liveMessage.classList.remove('is-visible');
  }, 2800);
}

function loadCart() {
  try {
    const storedCart = JSON.parse(localStorage.getItem(cartKey) || '[]');
    if (!Array.isArray(storedCart)) {
      throw new TypeError('El carrito guardado no tiene un formato válido.');
    }

    return storedCart.reduce((items, item) => {
      const id = Number(item.id);
      if (Number.isInteger(id) && id > 0 && !items.some((cartItem) => cartItem.id === id)) {
        const snapshot = item.productSnapshot;
        const productSnapshot = snapshot && typeof snapshot.name === 'string' && snapshot.name.trim()
          ? {
            name: snapshot.name.trim(),
            category: typeof snapshot.category === 'string' ? snapshot.category : '',
            price: typeof snapshot.price === 'number'
              && Number.isFinite(snapshot.price)
              && snapshot.price >= 0
              ? snapshot.price
              : null,
            talla: typeof snapshot.talla === 'string' ? snapshot.talla : '',
            color: typeof snapshot.color === 'string' ? snapshot.color : ''
          }
          : null;
        items.push({ id, quantity: 1, productSnapshot });
      }
      return items;
    }, []);
  } catch (error) {
    console.warn('No se pudo leer el carrito guardado:', error.message);
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(cartKey, JSON.stringify(cart));
  } catch (error) {
    announce('No se pudo guardar el carrito en este navegador.');
    console.error('No se pudo guardar el carrito:', error);
  }
}

function invalidateCheckoutValidation() {
  checkoutValidationPassed = false;
  checkoutValidationFailed = false;
  checkoutValidatedAt = 0;
  checkoutStatusMessage = '';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function parseBoolean(value) {
  return ['true', '1', 'yes', 'sí', 'si'].includes(String(value || '').trim().toLowerCase());
}


function safeImageUrl(value) {
  const rawUrl = String(value || '').trim();

  if (!rawUrl || /ID_DE_LA_IMAGEN/i.test(rawUrl)) {
    return '';
  }

  // Google Drive: convertir enlaces de archivo a URL de miniatura
  if (rawUrl.includes('drive.google.com')) {
    try {
      const url = new URL(rawUrl);

      // Caso: ?id=XXXXXXXX
      let fileId = url.searchParams.get('id');

      // Caso: /file/d/XXXXXXXX/...
      if (!fileId) {
        const match = rawUrl.match(/\/file\/d\/([^/]+)/);
        if (match) {
          fileId = match[1];
        }
      }

      if (fileId) {
        return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1200`;
      }
    } catch (error) {
      console.warn('No se pudo convertir la URL de Google Drive:', rawUrl);
    }
  }

  // URLs HTTPS normales
  try {
    const url = new URL(rawUrl);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}


function normalizeProduct(rawProduct, invalidProductReasons = []) {
  const id = Number(rawProduct.id || rawProduct.ID);
  const name = String(rawProduct.nombre || rawProduct.name || '').trim();
  const category = String(
    rawProduct.categoria || rawProduct.category || ''
  ).trim().toLowerCase().normalize('NFC');

  const priceRaw = String(rawProduct.precio ?? rawProduct.price ?? '').trim();

  const normalizedPrice = priceRaw
    .replace(/[^\d,.-]/g, '')
    .replace(',', '.');
  const price = Number(normalizedPrice);
  const priceIsValid = normalizedPrice !== '' && Number.isFinite(price) && price >= 0;

  const stockValue = String(rawProduct.stock ?? '').trim();

  const stock =
    stockValue &&
    Number.isFinite(Number(stockValue)) &&
    Number(stockValue) >= 0
      ? Number(stockValue)
      : null;

  const talla = String(rawProduct.talla ?? '').trim();
  const color = String(rawProduct.color ?? '').trim();

  const idIsValid = Number.isInteger(id) && id > 0;
  const nameIsValid = Boolean(name);
  const categoryIsValid = categories.includes(category);
  const identifyingDataIsValid = idIsValid && nameIsValid && categoryIsValid;
  const productoValido =
    identifyingDataIsValid && priceIsValid;



  if (!productoValido) {
    invalidProductReasons.push({
      id,
      reason: identifyingDataIsValid && !priceIsValid ? 'invalid_price' : 'invalid_product_data'
    });
    console.error('❌ PRODUCTO DESCARTADO:', {
      idValido: idIsValid,
      nombreValido: nameIsValid,
      categoriaValida: categoryIsValid,
      precioValido: priceIsValid,
      id,
      name,
      category,
      price
    });

    return null;
  }



  return {
    id,
    name,
    category,
    price,
    description: String(
      rawProduct.descripcion || rawProduct.tagline || ''
    ).trim(),
    talla,
    color,
    imageUrl: safeImageUrl(
      rawProduct.url_imagen || rawProduct.urlImagen
    ),
    stock,
    featured: parseBoolean(rawProduct.destacado),
    isNew: parseBoolean(rawProduct.es_novedad)
  };
}

function parseCsv(csvString) {
  const rows = [];
  let current = '';
  let currentRow = [];
  let insideQuotes = false;

  for (let index = 0; index < csvString.length; index += 1) {
    const character = csvString[index];
    const nextCharacter = csvString[index + 1];

    if (character === '"') {
      if (insideQuotes && nextCharacter === '"') {
        current += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === ',' && !insideQuotes) {
      currentRow.push(current);
      current = '';
    } else if ((character === '\n' || character === '\r') && !insideQuotes) {
      if (character === '\r' && nextCharacter === '\n') index += 1;
      currentRow.push(current);
      if (currentRow.some((cell) => cell.trim() !== '')) rows.push(currentRow);
      currentRow = [];
      current = '';
    } else {
      current += character;
    }
  }

  if (insideQuotes) {
    throw new Error('El CSV contiene una comilla sin cerrar.');
  }

  if (current || currentRow.length) {
    currentRow.push(current);
    if (currentRow.some((cell) => cell.trim() !== '')) rows.push(currentRow);
  }

  if (!rows.length) {
    throw new Error('El CSV no contiene encabezados.');
  }

  const [headers, ...values] = rows;
  const normalizedHeaders = headers.map((header, index) => (
    index === 0 ? header.trim().replace(/^\uFEFF/, '') : header.trim()
  ));
  const requiredHeaders = ['id', 'nombre', 'categoria', 'precio', 'activo'];
  const missingHeaders = requiredHeaders.filter((header) => !normalizedHeaders.includes(header));

  if (missingHeaders.length) {
    throw new Error(`El CSV no contiene las columnas requeridas: ${missingHeaders.join(', ')}.`);
  }

  return values.map((row) => {
    const item = {};
    normalizedHeaders.forEach((header, index) => {
      item[header] = row[index] ? row[index].trim() : '';
    });
    return item;
  });
}

async function fetchCatalogProducts() {
  const requestUrl = new URL(PRODUCTS_CSV_URL);
  requestUrl.searchParams.set('cacheBust', String(Date.now()));
  const response = await fetch(requestUrl.toString(), { cache: 'no-store' });
  if (!response.ok) throw new Error(`Google Sheets respondió con estado ${response.status}.`);

  const rows = parseCsv(await response.text());
  const activeRows = rows.filter((row) => parseBoolean(row.activo));
  const invalidProductReasons = [];
  const normalizedProducts = activeRows.map((row) => normalizeProduct(row, invalidProductReasons));
  const invalidProductCount = normalizedProducts.filter((product) => !product).length;
  const importedProducts = normalizedProducts.filter(Boolean);
  const uniqueProducts = importedProducts.filter((product, index, list) => (
    list.findIndex((candidate) => candidate.id === product.id) === index
  ));

  if (activeRows.length && !uniqueProducts.length) {
    const error = new Error('El CSV contiene productos activos, pero ninguno tiene datos válidos.');
    if (invalidProductReasons.some(({ reason }) => reason === 'invalid_price')) {
      error.code = 'INVALID_PRODUCT_PRICE';
    }
    throw error;
  }

  return {
    products: uniqueProducts,
    activeProductCount: activeRows.length,
    invalidProductCount,
    invalidProductReasons
  };
}

function setCatalogStatus(state, message, canRetry = false) {
  catalogStatus.dataset.state = state;
  catalogStatusMessage.textContent = message;
  catalogStatus.hidden = state === 'ready';
  retryCatalogButton.hidden = !canRetry;
  retryCatalogButton.disabled = state === 'loading';
}

function updateDirectWhatsAppLinks() {
  const canOpenWhatsApp = catalogMode === 'real';

  document.querySelectorAll('a[data-whatsapp-href]').forEach((link) => {
    if (canOpenWhatsApp) {
      link.href = link.dataset.whatsappHref;
      link.removeAttribute('aria-disabled');
      link.removeAttribute('tabindex');
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.tabIndex = -1;
    }
  });
}

function setCatalogMode(mode) {
  catalogMode = mode;
  updateDirectWhatsAppLinks();
}

function renderCatalogLoading() {
  productGrid.innerHTML = '<p class="grid-message">Cargando catálogo…</p>';
  newProductsGrid.innerHTML = '<p class="grid-message">Cargando novedades…</p>';
  featuredProductsGrid.innerHTML = '<p class="grid-message">Cargando selección…</p>';
  catalogCount.textContent = '';
}

async function loadProductsFromCsv() {
  if (catalogLoadInProgress || checkoutValidationInProgress) return;

  catalogLoadInProgress = true;
  setCatalogMode('loading');
  invalidateCheckoutValidation();
  setCatalogStatus('loading', 'Consultando el catálogo…');
  renderCatalogLoading();
  updateCartUI();

  try {
    const catalog = await fetchCatalogProducts();

    if (!catalog.activeProductCount) {
      products = [];
      setCatalogMode('empty');
      catalogAvailabilityConfirmed = true;
      reconcileCartWithCatalog(products);
      renderAllProducts();
      updateCartUI();
      setCatalogStatus('empty', 'El catálogo se cargó correctamente, pero no hay productos activos.', true);
      return;
    }

    products = catalog.products;
    setCatalogMode('real');
    catalogAvailabilityConfirmed = true;
    reconcileCartWithCatalog(products);
    renderAllProducts();
    updateCartUI();
    if (catalog.invalidProductCount) {
      setCatalogStatus(
        'warning',
        `Se omitieron ${catalog.invalidProductCount} producto${catalog.invalidProductCount === 1 ? '' : 's'} activo${catalog.invalidProductCount === 1 ? '' : 's'} por datos inválidos.`
      );
    } else {
      setCatalogStatus('ready', '');
    }
  } catch (error) {
    console.warn('No se pudo actualizar el catálogo desde Google Sheets:', error.message);
    setCatalogMode('demo');
    invalidateCheckoutValidation();
    catalogAvailabilityConfirmed = false;
    products = [...fallbackProducts];
    renderAllProducts();
    updateCartUI();
    setCatalogStatus(
      'demo',
      demoOrderMessage,
      true
    );
  } finally {
    catalogLoadInProgress = false;
    retryCatalogButton.disabled = false;
    updateCartUI();
  }
}

function formatPrice(value) {
  const formatted = new Intl.NumberFormat('es-BO', {
    maximumFractionDigits: 2
  }).format(value);
  return `Bs. ${formatted}`;
}

function matchesSizeFilter(product) {
  if (activeSizeFilter === 'todos') return true;

  const talla = String(product.talla ?? '').trim();

  if (activeSizeFilter === 'bebes') {
    return /^\d+-\d+M$/i.test(talla);
  }

  const sizeFilterMap = {
    '1': ['1'],
    '2-6': ['2', '3', '4', '5', '6'],
    '8-12': ['8', '9', '10', '11', '12'],
    '14-16': ['14', '15', '16']
  };
  const allowedSizes = sizeFilterMap[activeSizeFilter] || [];
  return allowedSizes.includes(talla);
}

function getProductById(productId) {
  return products.find((product) => product.id === Number(productId));
}

function createCartProductSnapshot(product) {
  return {
    name: product.name,
    category: product.category,
    price: product.price,
    talla: product.talla,
    color: product.color
  };
}

function reconcileCartWithCatalog(catalogProducts) {
  const productsById = new Map(catalogProducts.map((product) => [product.id, product]));
  removedCartProductIds = new Set();

  cart.forEach((item) => {
    const product = productsById.get(item.id);
    if (!product) {
      removedCartProductIds.add(item.id);
      return;
    }

    item.productSnapshot = createCartProductSnapshot(product);
  });
  saveCart();
}

function isCartItemRemoved(item) {
  return removedCartProductIds.has(item.id)
    || (catalogAvailabilityConfirmed && !getProductById(item.id));
}

function getCartProduct(item) {
  if (
    (removedCartProductIds.has(item.id) || !catalogAvailabilityConfirmed)
    && item.productSnapshot
  ) {
    return item.productSnapshot;
  }
  return getProductById(item.id) || item.productSnapshot;
}

function getCartItem(productId) {
  return cart.find((item) => item.id === Number(productId));
}

function addToCart(productId) {
  const product = getProductById(productId);
  if (!product) {
    announce('No encontramos este producto en el catálogo actualizado.');
    return;
  }
  if (product.stock === 0) {
    announce('Este producto no está disponible actualmente.');
    return;
  }
  if (getCartItem(product.id)) {
    announce('Este producto ya está en tu carrito.');
    return;
  }

  invalidateCheckoutValidation();
  cart.push({
    id: product.id,
    quantity: 1,
    productSnapshot: createCartProductSnapshot(product)
  });
  saveCart();
  updateCartUI();
  openCart();
  announce(`${product.name} se agregó al carrito.`);
}

function removeFromCart(productId) {
  const removedItem = getCartItem(productId);
  const removedProductName = removedItem ? getCartProduct(removedItem)?.name : '';
  invalidateCheckoutValidation();
  removedCartProductIds.delete(Number(productId));
  cart = cart.filter((item) => item.id !== Number(productId));
  saveCart();
  updateCartUI();
  announce(`${removedProductName || 'El producto'} se quitó del carrito.`);
}

function decreaseQuantity(productId) {
  if (getCartItem(productId)) removeFromCart(productId);
}

function getCartSummary() {
  return cart.reduce((summary, item) => {
    summary.totalItems += 1;
    const product = getCartProduct(item);
    if (!product || !Number.isFinite(product.price) || product.price < 0) {
      summary.hasUnknownPrices = true;
    } else {
      summary.totalPrice += product.price;
    }
    return summary;
  }, { totalItems: 0, totalPrice: 0, hasUnknownPrices: false });
}

function hasUnavailableCartItems() {
  return cart.some((item) => {
    const product = getCartProduct(item);
    return isCartItemRemoved(item)
      || (product && product.stock === 0);
  });
}

function isCheckoutValidationCurrent() {
  return catalogMode === 'real'
    && checkoutValidationPassed
    && Date.now() - checkoutValidatedAt <= checkoutValidationMaxAge
    && !checkoutValidationInProgress
    && !catalogLoadInProgress
    && !checkoutValidationFailed
    && !getCartSummary().hasUnknownPrices
    && !hasUnavailableCartItems();
}

function renderProductCard(product) {
  const inCart = Boolean(getCartItem(product.id));
  const soldOut = product.stock === 0;
  const badge = product.isNew ? 'Novedad' : product.featured ? 'Destacado' : '';
  const image = product.imageUrl
    ? `<img class="product-photo" src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" loading="lazy" decoding="async" />`
    : '';
  const category = escapeHtml(product.category);
  const talla = String(product.talla ?? '').trim();
  const color = String(product.color ?? '').trim();
  const productAttributes = [
    talla
      ? `<span class="product-attribute"><span class="product-attribute-label">Talla:</span> ${escapeHtml(talla)}</span>`
      : '',
    color
      ? `<span class="product-attribute"><span class="product-attribute-label">Color:</span> ${escapeHtml(color)}</span>`
      : ''
  ].filter(Boolean).join('');
  const description = escapeHtml(product.description || product.tagline || '');
  const buttonLabel = soldOut ? 'Agotado' : inCart ? 'En el carrito' : 'Agregar';
  const availability = soldOut
    ? '<span class="product-stock out-of-stock">Agotado</span>'
    : product.stock === null
      ? ''
      : '<span class="product-stock">Disponible</span>';
  const productDetails = productAttributes || availability
    ? `
        <div class="product-details">
          ${productAttributes ? `<div class="product-attributes">${productAttributes}</div>` : ''}
          ${availability}
        </div>
      `
    : '';

  return `
    <article class="product-card">
      <div class="product-media" data-category="${category}">
        ${image}
        <span class="product-media-placeholder" ${image ? 'hidden' : ''}>Fotografía no disponible</span>
        ${badge ? `<span class="product-badge">${badge}</span>` : ''}
      </div>
      <div class="product-meta">
        <p class="product-category">${category}</p>
        <h3 class="product-name">${escapeHtml(product.name)}</h3>
        ${description ? `<p class="product-description">${description}</p>` : ''}
        ${productDetails}
        <div class="product-row">
          <strong class="product-price">${formatPrice(product.price)}</strong>
          <button
            type="button"
            class="add-cart-button"
            data-product-id="${product.id}"
            aria-label="${buttonLabel}: ${escapeHtml(product.name)}"
            ${inCart || soldOut ? 'disabled' : ''}
          >${buttonLabel}</button>
        </div>
      </div>
    </article>
  `;
}

function renderGrid(grid, productList, emptyMessage) {
  if (!productList.length) {
    grid.innerHTML = `<p class="grid-message">${escapeHtml(emptyMessage)}</p>`;
    return;
  }
  grid.innerHTML = productList.map(renderProductCard).join('');
}

function renderProducts() {
  const visibleProducts = products.filter((product) => (
    (activeCategory === 'todos' || product.category === activeCategory)
    && matchesSizeFilter(product)
  ));
  const emptyMessage = products.length
    ? 'No hay productos para esta selección.'
    : 'No hay productos activos en este momento.';
  renderGrid(productGrid, visibleProducts, emptyMessage);
  catalogCount.textContent = `${visibleProducts.length} ${visibleProducts.length === 1 ? 'prenda' : 'prendas'}`;
}

function getNewProducts() {
  return products.filter((product) => product.isNew).slice(0, 3);
}

function renderNewProducts() {
  renderGrid(newProductsGrid, getNewProducts(), 'Pronto compartiremos nuevas prendas.');
}

function renderFeaturedProducts() {
  const newProductIds = new Set(getNewProducts().map((product) => product.id));
  const featuredProducts = products
    .filter((product) => product.featured && !newProductIds.has(product.id))
    .slice(0, 3);
  renderGrid(featuredProductsGrid, featuredProducts, 'No hay prendas destacadas disponibles por el momento.');
}

function renderAllProducts() {
  renderProducts();
  renderNewProducts();
  renderFeaturedProducts();
}

function renderCart() {
  const { totalPrice, hasUnknownPrices } = getCartSummary();
  const statusText = catalogMode === 'demo'
    ? demoOrderMessage
    : catalogMode === 'empty'
      ? emptyCatalogMessage
      : checkoutStatusMessage || (hasUnknownPrices
        ? 'No se puede confirmar el total del pedido porque falta un precio válido. Retira los productos afectados y vuelve a verificar.'
        : '');
  const statusMessage = statusText
    ? `<p class="checkout-notice" role="status">${escapeHtml(statusText)}</p>`
    : '';

  if (!cart.length) {
    cartItems.innerHTML = `${statusMessage}<p class="cart-empty">Tu carrito está vacío.</p>`;
    cartTotal.textContent = formatPrice(0);
    checkoutLink.removeAttribute('href');
    return;
  }

  cartItems.innerHTML = `${statusMessage}${cart.map((item) => {
    const product = getCartProduct(item) || {
      name: `Producto ID ${item.id}`,
      price: null,
      talla: '',
      color: ''
    };
    const talla = String(product.talla ?? '').trim();
    const color = String(product.color ?? '').trim();
    const productAttributes = [
      talla
        ? `<span class="product-attribute"><span class="product-attribute-label">Talla:</span> ${escapeHtml(talla)}</span>`
        : '',
      color
        ? `<span class="product-attribute"><span class="product-attribute-label">Color:</span> ${escapeHtml(color)}</span>`
        : ''
    ].filter(Boolean).join('');
    const price = Number.isFinite(product.price)
      ? formatPrice(product.price)
      : 'Precio no disponible';
    const availability = isCartItemRemoved(item)
      ? '<p class="product-stock out-of-stock" role="status">Ya no está disponible en el catálogo. Quítalo para continuar.</p>'
      : !catalogAvailabilityConfirmed
        ? '<p class="product-stock out-of-stock" role="status">No se pudo confirmar su disponibilidad. Quítalo o vuelve a verificar.</p>'
        : product.stock === 0
          ? '<p class="product-stock out-of-stock" role="status">Agotado. Quítalo para continuar.</p>'
          : '';

    return `
      <article class="cart-item">
        <div>
          <h3>${escapeHtml(product.name)}</h3>
          ${productAttributes ? `<div class="product-details"><div class="product-attributes">${productAttributes}</div></div>` : ''}
          <p>Precio unitario: ${price} · 1 unidad</p>
          ${availability}
        </div>
        <div class="cart-controls">
          <button
            type="button"
            class="remove-item"
            data-product-id="${item.id}"
            aria-label="Quitar ${escapeHtml(product.name)} del carrito"
          >Quitar</button>
        </div>
      </article>
    `;
  }).join('')}`;

  cartTotal.textContent = hasUnknownPrices ? 'No disponible' : formatPrice(totalPrice);

  if (catalogMode !== 'real' || hasUnknownPrices) {
    checkoutLink.href = '#';
    return;
  }

  const orderLines = cart
    .map((item) => {
      const product = getCartProduct(item) || {
        name: `Producto ID ${item.id}`,
        price: null,
        talla: '',
        color: ''
      };

      const talla = product.talla || 'No especificada';
      const color = product.color || 'No especificado';
      return [
        `• ${product.name}`,
        `Talla: ${talla}`,
        `Color: ${color}`,
        'Cantidad: 1',
        `Precio unitario: ${Number.isFinite(product.price) ? formatPrice(product.price) : 'No disponible'}`
      ].join(' — ');
    });
  const orderMessage = [
    'Hola, quiero confirmar mi pedido:',
    ...orderLines,
    '',
    `Total estimado: ${formatPrice(totalPrice)}`
  ].join('\n');
  checkoutLink.href = isCheckoutValidationCurrent()
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(orderMessage)}`
    : '#';
}

async function validateCheckoutAvailability() {
  if (!cart.length || checkoutValidationInProgress) return;
  if (catalogMode === 'demo') {
    blockCheckout(demoOrderMessage);
    return;
  }
  if (catalogMode === 'empty') {
    blockCheckout(emptyCatalogMessage);
    return;
  }
  if (catalogMode !== 'real' || catalogLoadInProgress) {
    blockCheckout('Espera a que termine la actualización del catálogo antes de verificar el pedido.');
    return;
  }

  checkoutValidationInProgress = true;
  checkoutValidationPassed = false;
  checkoutValidationFailed = false;
  checkoutStatusMessage = 'Consultando el catálogo actualizado…';
  openCart();
  updateCartUI();

  try {
    const catalog = await fetchCatalogProducts();
    if (catalog.invalidProductReasons.some(({ reason }) => reason === 'invalid_price')) {
      const error = new Error('El catálogo contiene un producto activo con precio inválido.');
      error.code = 'INVALID_PRODUCT_PRICE';
      throw error;
    }
    const latestProductsById = new Map(catalog.products.map((product) => [product.id, product]));
    let unverifiedProductCount = 0;
    let removedProductCount = 0;

    cart.forEach((item) => {
      const currentProduct = getProductById(item.id);
      const latestProduct = latestProductsById.get(item.id);
      if (!latestProduct) {
        removedCartProductIds.add(item.id);
        removedProductCount += 1;
        return;
      }

      removedCartProductIds.delete(item.id);
      item.productSnapshot = createCartProductSnapshot(latestProduct);
      if (!currentProduct) {
        unverifiedProductCount += 1;
        return;
      }

      Object.assign(currentProduct, latestProduct);
      if (latestProduct.stock === null) unverifiedProductCount += 1;
    });
    saveCart();

    renderAllProducts();

    if (getCartSummary().hasUnknownPrices) {
      checkoutValidationFailed = true;
      checkoutStatusMessage = 'No se puede confirmar el total del pedido porque falta un precio válido. Retira los productos afectados y vuelve a verificar.';
    } else if (removedProductCount) {
      checkoutValidationFailed = true;
      checkoutStatusMessage = `${removedProductCount === 1 ? 'Hay un producto que ya no está disponible' : `Hay ${removedProductCount} productos que ya no están disponibles`} en el catálogo. Quítalo${removedProductCount === 1 ? '' : 's'} para continuar.`;
    } else if (unverifiedProductCount) {
      checkoutValidationFailed = true;
      checkoutStatusMessage = 'No se pudo confirmar el stock de todos los productos. El pedido está bloqueado; actualiza el catálogo o retira los artículos no confirmados.';
    } else if (hasUnavailableCartItems()) {
      checkoutStatusMessage = 'Hay productos agotados. Puedes quitarlos del carrito y volver a verificar.';
    } else {
      checkoutValidationPassed = true;
      checkoutValidatedAt = Date.now();
      checkoutStatusMessage = 'Disponibilidad confirmada. Pulsa nuevamente para continuar a WhatsApp.';
    }
  } catch (error) {
    checkoutValidationFailed = true;
    checkoutStatusMessage = 'No se pudo consultar el catálogo actualizado. Por seguridad, el pedido está bloqueado; inténtalo nuevamente cuando haya conexión.';
    if (error.code === 'INVALID_PRODUCT_PRICE') {
      checkoutStatusMessage = 'No podemos procesar tu pedido porque uno de los productos tiene un precio inválido. Por favor, vuelve a intentarlo más tarde o contáctanos.';
    }
    console.warn('No se pudo verificar el stock antes del pedido:', error.message);
  } finally {
    checkoutValidationInProgress = false;
    updateCartUI();
  }
}

function blockCheckout(message) {
  checkoutValidationPassed = false;
  checkoutValidationFailed = true;
  checkoutValidatedAt = 0;
  checkoutStatusMessage = message;
  openCart();
  updateCartUI();
}

function updateProductButtons() {
  document.querySelectorAll('.add-cart-button[data-product-id]').forEach((button) => {
    const product = getProductById(button.dataset.productId);
    if (!product) return;

    const inCart = Boolean(getCartItem(product.id));
    const soldOut = product.stock === 0;
    button.disabled = inCart || soldOut;
    button.textContent = soldOut ? 'Agotado' : inCart ? 'En el carrito' : 'Agregar';
    button.setAttribute('aria-label', `${button.textContent}: ${product.name}`);
  });
}

function updateCartUI() {
  const { totalItems, hasUnknownPrices } = getCartSummary();
  const hasCartItems = cart.length > 0;
  const hasUnavailableItems = hasUnavailableCartItems();
  const isValidated = isCheckoutValidationCurrent();
  const isVerifying = checkoutValidationInProgress || catalogLoadInProgress;
  const disabled = !hasCartItems || isVerifying || catalogMode !== 'real';

  if (checkoutValidationPassed && !isValidated && !isVerifying) {
    checkoutValidationPassed = false;
    checkoutValidatedAt = 0;
    checkoutStatusMessage = 'La verificación caducó. Comprueba nuevamente antes de continuar.';
  }

  cartCount.textContent = String(totalItems);
  cartButton.setAttribute('aria-label', `Abrir carrito (${totalItems} ${totalItems === 1 ? 'producto' : 'productos'})`);

  [buyButton, checkoutLink].forEach((link) => {
    link.setAttribute('aria-disabled', String(disabled));
    link.setAttribute('role', isValidated ? 'link' : 'button');
    link.tabIndex = disabled ? -1 : 0;
  });
  const checkoutLabel = !hasCartItems
    ? 'Sin productos'
    : isVerifying
      ? 'Verificando disponibilidad…'
      : catalogMode === 'demo'
        ? 'Pedidos no disponibles'
        : catalogMode === 'empty'
          ? 'Catálogo sin productos'
          : isValidated
            ? 'Continuar a WhatsApp'
            : hasUnknownPrices
              ? 'Total no confirmado'
              : hasUnavailableItems
                ? 'Verificar disponibilidad otra vez'
                : checkoutValidationFailed
                  ? 'Reintentar verificación'
                  : 'Verificar disponibilidad';
  buyButton.textContent = !hasCartItems
    ? 'Sin productos'
    : isVerifying
      ? 'Verificando…'
      : catalogMode === 'demo'
        ? 'Pedidos no disponibles'
        : catalogMode === 'empty'
          ? 'Sin productos activos'
          : isValidated ? 'Continuar a WhatsApp' : 'Verificar stock';
  checkoutLink.textContent = checkoutLabel;
  updateProductButtons();
  renderCart();
  if (!hasCartItems) {
    buyButton.removeAttribute('href');
    checkoutLink.removeAttribute('href');
  } else if (isValidated) {
    buyButton.href = checkoutLink.href;
  } else {
    buyButton.href = '#';
    checkoutLink.href = '#';
  }
}

function openCart() {
  if (cartDrawer.classList.contains('cart-open')) return;
  const activeElement = document.activeElement;
  returnFocusTo = activeElement instanceof HTMLElement
    && activeElement !== document.body
    && !activeElement.matches(':disabled')
    ? activeElement
    : cartButton;
  cartBackdrop.hidden = false;
  requestAnimationFrame(() => cartBackdrop.classList.add('is-visible'));
  cartDrawer.inert = false;
  cartDrawer.classList.add('cart-open');
  cartDrawer.setAttribute('aria-hidden', 'false');
  cartButton.setAttribute('aria-expanded', 'true');
  document.body.classList.add('cart-open');
  closeCartButton.focus();
}

function closeCart() {
  if (!cartDrawer.classList.contains('cart-open')) return;
  cartDrawer.classList.remove('cart-open');
  cartButton.setAttribute('aria-expanded', 'false');
  cartBackdrop.classList.remove('is-visible');
  document.body.classList.remove('cart-open');
  window.setTimeout(() => {
    cartBackdrop.hidden = true;
  }, 210);
  const focusTarget = returnFocusTo instanceof HTMLElement
    && returnFocusTo.isConnected
    && !cartDrawer.contains(returnFocusTo)
    && !returnFocusTo.matches(':disabled')
    ? returnFocusTo
    : cartButton;
  focusTarget.focus();
  cartDrawer.inert = true;
  cartDrawer.setAttribute('aria-hidden', 'true');
}

function handleCartAction(event) {
  if (!(event.target instanceof Element)) return;
  const target = event.target.closest('[data-product-id]');
  if (!target) return;

  const productId = Number(target.dataset.productId);
  if (target.classList.contains('add-cart-button')) {
    addToCart(productId);
  } else if (target.classList.contains('remove-item')) {
    removeFromCart(productId);
  } else if (target.dataset.action === 'decrease') {
    decreaseQuantity(productId);
  }
}

function setActiveCategory(category) {
  activeCategory = category;
  filterButtons.forEach((button) => {
    const active = button.dataset.category === category;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  renderProducts();
}

function setupFilters() {
  filterButtons.forEach((button) => {
    button.addEventListener('click', () => setActiveCategory(button.dataset.category));
  });

  sizeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeSizeFilter = button.dataset.size;
      sizeButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      renderProducts();
    });
  });

  document.querySelectorAll('[data-collection-category]').forEach((link) => {
    link.addEventListener('click', () => {
      setActiveCategory(link.dataset.collectionCategory);
    });
  });
}

function setMobileMenuOpen(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  mainNav.classList.toggle('is-open', open);
}

function handleCheckoutClick(event) {
  if (catalogMode !== 'real') {
    event.preventDefault();
    const message = catalogMode === 'demo'
      ? demoOrderMessage
      : catalogMode === 'empty'
        ? emptyCatalogMessage
        : 'Espera a que termine la actualización del catálogo antes de verificar el pedido.';
    blockCheckout(message);
    return;
  }

  if (isCheckoutValidationCurrent()) {
    return;
  }

  event.preventDefault();
  if (!cart.length || checkoutValidationInProgress || catalogLoadInProgress) return;
  void validateCheckoutAvailability();
}

function setupEvents() {
  updateDirectWhatsAppLinks();
  cartButton.addEventListener('click', openCart);
  closeCartButton.addEventListener('click', closeCart);
  cartBackdrop.addEventListener('click', closeCart);
  retryCatalogButton.addEventListener('click', loadProductsFromCsv);
  document.addEventListener('click', handleCartAction);
  document.querySelectorAll('a[data-whatsapp-href]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (catalogMode === 'real') return;
      event.preventDefault();
      const message = catalogMode === 'demo'
        ? demoOrderMessage
        : catalogMode === 'empty'
          ? emptyCatalogMessage
          : 'Espera a que termine la actualización del catálogo antes de continuar.';
      announce(message);
    });
  });

  [buyButton, checkoutLink].forEach((link) => {
    link.addEventListener('click', handleCheckoutClick);
    link.addEventListener('keydown', (event) => {
      if (
        event.key === ' '
        && link.getAttribute('role') === 'button'
        && link.getAttribute('aria-disabled') !== 'true'
      ) {
        event.preventDefault();
        link.click();
      }
    });
  });

  menuToggle.addEventListener('click', () => {
    setMobileMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
  });
  mainNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      setMobileMenuOpen(false);
      if (mainNav.contains(document.activeElement)) menuToggle.focus();
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeCart();
      const menuWasOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMobileMenuOpen(false);
      if (menuWasOpen) menuToggle.focus();
    }
    if (event.key === 'Tab' && cartDrawer.classList.contains('cart-open')) {
      const focusable = [...cartDrawer.querySelectorAll('a[href]:not([aria-disabled="true"]), button:not(:disabled)')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  document.addEventListener('error', (event) => {
    const image = event.target;
    if (image instanceof HTMLImageElement && image.classList.contains('product-photo')) {
      image.hidden = true;
      const placeholder = image.parentElement.querySelector('.product-media-placeholder');
      if (placeholder) placeholder.hidden = false;
    }
  }, true);
}

function setupYear() {
  document.getElementById('year').textContent = String(new Date().getFullYear());
}

document.addEventListener('DOMContentLoaded', () => {
  setupYear();
  setupFilters();
  setupEvents();
  saveCart();
  loadProductsFromCsv();
});
