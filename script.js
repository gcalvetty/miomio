const fallbackProducts = [
  {
    id: 1,
    name: 'Set de verano',
    category: 'niñas',
    price: 180,
    badge: 'Nuevo',
    tagline: 'Conjunto fresco para niñas',
    colors: ['Pastel', 'Rosa', 'Blanco'],
    sizes: ['4', '6', '8', '10'],
    accent: 'warm'
  },
  {
    id: 2,
    name: 'Look urbano',
    category: 'niños',
    price: 210,
    badge: 'Top',
    tagline: 'Prendas cómodas para diario',
    colors: ['Azul', 'Verde', 'Negro'],
    sizes: ['6', '8', '10', '12', '14'],
    accent: 'cool'
  },
  {
    id: 3,
    name: 'Outfit casual',
    category: 'niñas',
    price: 195,
    badge: 'Popular',
    tagline: 'Modernidad y alegría',
    colors: ['Lavanda', 'Crema', 'Coral'],
    sizes: ['5', '7', '9', '11', '13'],
    accent: 'warm'
  },
  {
    id: 4,
    name: 'Conjunto bebé',
    category: 'bebés',
    price: 160,
    badge: 'Suave',
    tagline: 'Acolchado y muy cómodo',
    colors: ['Bebé', 'Crema', 'Blanco'],
    sizes: ['0-3M', '3-6M', '6-9M', '9-12M'],
    accent: 'soft'
  },
  {
    id: 5,
    name: 'Pijama de estrellas',
    category: 'niños',
    price: 150,
    badge: 'Fresh',
    tagline: 'Ideal para dormir y jugar',
    colors: ['Estrella', 'Azul', 'Gris'],
    sizes: ['4', '6', '8', '10', '12'],
    accent: 'cool'
  },
  {
    id: 6,
    name: 'Vestido princesa',
    category: 'niñas',
    price: 220,
    badge: 'Especial',
    tagline: 'Elegancia para ocasiones',
    colors: ['Rosa', 'Blanco', 'Morado'],
    sizes: ['6', '8', '10', '12', '14'],
    accent: 'warm'
  },
  {
    id: 7,
    name: 'Chaleco casual',
    category: 'niños',
    price: 170,
    badge: 'Nuevo',
    tagline: 'Look urbano y funcional',
    colors: ['Naranja', 'Negro', 'Celeste'],
    sizes: ['6', '8', '10', '12', '14'],
    accent: 'cool'
  },
  {
    id: 8,
    name: 'Body bebé',
    category: 'bebés',
    price: 90,
    badge: 'Básico',
    tagline: 'Práctico y súper suave',
    colors: ['Blanco', 'Beige', 'Lavanda'],
    sizes: ['0-3M', '3-6M', '6-9M', '9-12M'],
    accent: 'soft'
  }
];

const PRODUCTS_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR7eHiqTumMfc5VfbqqOiJX4eBFmoybFjOeMIEzHWyAWsaIAQ9zIC4O7GkLvZwisxtghAJ1V4fz0tph/pub?gid=732232771&single=true&output=csv';
const cartKey = 'miomio-cart';
const productGrid = document.getElementById('productGrid');
const newProductsGrid = document.getElementById('newProductsGrid');
const cartCount = document.getElementById('cartCount');
const cartItems = document.getElementById('cartItems');
const cartTotal = document.getElementById('cartTotal');
const cartDrawer = document.getElementById('cartDrawer');
const cartButton = document.getElementById('cartButton');
const cartDrawerToggle = document.getElementById('cartDrawerToggle');
const closeCart = document.getElementById('closeCart');
const checkoutLink = document.getElementById('checkoutLink');
const buyButton = document.getElementById('buyButton');
const filterButtons = document.querySelectorAll('.filter-btn');
const sizeButtons = document.querySelectorAll('.size-btn');

let activeCategory = 'todos';
let activeSizeFilter = 'todos';
let cart = JSON.parse(localStorage.getItem(cartKey) || '[]').reduce((items, item) => {
  if (!items.some((cartItem) => cartItem.id === item.id)) {
    items.push({ ...item, quantity: 1 });
  }
  return items;
}, []);
let products = [...fallbackProducts];

function normalizeProduct(rawProduct) {
  const normalized = {
    id: Number(rawProduct.id || rawProduct.ID || 0),
    name: rawProduct.nombre || rawProduct.name || 'Producto',
    category: String(rawProduct.categoria || rawProduct.category || 'niñas').trim().toLowerCase(),
    price: Number(rawProduct.precio || rawProduct.price || 0),
    badge: rawProduct.destacado === 'TRUE' || rawProduct.destacado === true ? 'Nuevo' : 'Popular',
    tagline: rawProduct.descripcion || rawProduct.tagline || 'Producto de la colección',
    colors: [rawProduct.color || 'Estilo'].map((value) => value.trim()).filter(Boolean),
    sizes: String(rawProduct.talla || rawProduct.size || 'General').split(',').map((size) => size.trim()).filter(Boolean),
    accent: String(rawProduct.categoria || '').trim().toLowerCase() === 'niños' ? 'cool' : String(rawProduct.categoria || '').trim().toLowerCase() === 'bebés' ? 'soft' : 'warm',
    imageUrl: rawProduct.url_imagen || rawProduct.urlImagen || rawProduct['url_imagen'] || ''
  };

  if (!normalized.sizes.length) {
    normalized.sizes = ['General'];
  }

  return normalized;
}

function parseCsv(csvString) {
  const rows = [];
  let current = '';
  let currentRow = [];
  let insideQuotes = false;

  for (let i = 0; i < csvString.length; i += 1) {
    const char = csvString[i];
    const nextChar = csvString[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        current += '"';
        i += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(current);
      current = '';
    } else if ((char === '\n' || char === '\r') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i += 1;
      }
      currentRow.push(current);
      if (currentRow.some((cell) => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      current = '';
    } else {
      current += char;
    }
  }

  if (current || currentRow.length) {
    currentRow.push(current);
    if (currentRow.some((cell) => cell !== '')) {
      rows.push(currentRow);
    }
  }

  if (!rows.length) return [];

  const [headers, ...values] = rows;
  return values
    .filter((row) => row.some((cell) => cell.trim() !== ''))
    .map((row) => {
      const item = {};
      headers.forEach((header, index) => {
        item[header.trim()] = row[index] ? row[index].trim() : '';
      });
      return item;
    });
}

async function loadProductsFromCsv() {
  try {
    const requestUrl = new URL(PRODUCTS_CSV_URL);
    requestUrl.searchParams.set('cacheBust', String(Date.now()));

    const response = await fetch(requestUrl.toString(), { cache: 'no-store' });
    if (!response.ok) {
      throw new Error('No se pudo cargar la hoja de productos');
    }

    const csvText = await response.text();
    const parsedRows = parseCsv(csvText);
    const importedProducts = parsedRows
      .filter((item) => String(item.activo || '').toUpperCase() === 'TRUE')
      .map((item) => normalizeProduct(item));

    if (importedProducts.length) {
      products = importedProducts;
      renderProducts();
      renderNewProducts();
      updateCartUI();
    }
  } catch (error) {
    console.warn('Usando productos de respaldo:', error.message);
    products = [...fallbackProducts];
    renderProducts();
    renderNewProducts();
    updateCartUI();
  }
}

function formatPrice(value) {
  return `Bs. ${value}`;
}

function matchesSizeFilter(product) {
  if (activeSizeFilter === 'todos') return true;

  const sizeRangeMap = {
    '2-6': ['2', '4', '5', '6'],
    '8-12': ['7', '8', '9', '10', '11', '12'],
    '14-16': ['13', '14', '15', '16']
  };

  const allowedSizes = sizeRangeMap[activeSizeFilter] || [];
  const productSizes = product.sizes.map((size) => String(size));

  return productSizes.some((size) => allowedSizes.includes(size));
}

function getProductById(productId) {
  return products.find((product) => product.id === Number(productId));
}

function saveCart() {
  localStorage.setItem(cartKey, JSON.stringify(cart));
}

saveCart();

function addToCart(productId) {
  const product = getProductById(productId);
  if (!product) return;

  const existingItem = cart.find((item) => item.id === product.id);

  if (existingItem) {
    existingItem.quantity = 1;
  } else {
    cart.push({ id: product.id, quantity: 1 });
  }

  saveCart();
  updateCartUI();
  openCart();
}

function removeFromCart(productId) {
  cart = cart.filter((item) => item.id !== Number(productId));
  saveCart();
  updateCartUI();
}

function decreaseQuantity(productId) {
  const item = cart.find((item) => item.id === Number(productId));
  if (!item) return;

  if (item.quantity <= 1) {
    removeFromCart(productId);
    return;
  }

  item.quantity -= 1;
  saveCart();
  updateCartUI();
}

function getCartSummary() {
  let totalItems = 0;
  let totalPrice = 0;

  cart.forEach((item) => {
    const product = getProductById(item.id);
    if (!product) return;
    totalItems += item.quantity;
    totalPrice += product.price * item.quantity;
  });

  return { totalItems, totalPrice };
}

function renderProductCard(product, isCompact = false) {
  const sizePreview = product.sizes.slice(0, 4).join(' • ');
  const visualClass = product.accent === 'warm' ? 'one' : product.accent === 'cool' ? 'two' : 'three';
  const imageUrl = product.imageUrl || '';
  const productBadge = product.badge || 'Popular';
  const cardClass = isCompact ? 'product-card compact-card' : 'product-card';

  return `
    <article class="${cardClass}">
      <div class="product-visual visual-${visualClass}" style="${imageUrl ? `background-image: url('${imageUrl}'); background-size: cover; background-position: center;` : ''}">
        <span>${productBadge}</span>
      </div>
      <div class="product-meta">
        <div class="product-header-row">
          <h3>${product.name}</h3>
          <button class="wishlist-button" type="button" aria-label="Guardar ${product.name} en favoritos">♡</button>
        </div>
        <p>${product.tagline}</p>
        <div class="attribute-row">
          <span>${product.colors.join(' • ')}</span>
        </div>
        <div class="attribute-row small-row">
          <span>Tallas: ${sizePreview}</span>
        </div>
        <div class="product-row">
          <strong>${formatPrice(product.price)}</strong>
          <button type="button" class="add-cart-button" data-product-id="${product.id}">Agregar</button>
        </div>
      </div>
    </article>
  `;
}

function renderProducts() {
  const visibleProducts = products.filter((product) => {
    const matchesCategory = activeCategory === 'todos' || product.category === activeCategory;
    const matchesSize = matchesSizeFilter(product);
    return matchesCategory && matchesSize;
  });

  if (!visibleProducts.length) {
    productGrid.innerHTML = '<div class="empty-state">No hay productos en esta talla o categoría.</div>';
    return;
  }

  productGrid.innerHTML = visibleProducts.map((product) => renderProductCard(product)).join('');
}

function renderNewProducts() {
  const newProducts = products.filter((product) => {
    const isNew = String(product.badge || '').toLowerCase() === 'nuevo' || product.tagline.toLowerCase().includes('nueva') || product.tagline.toLowerCase().includes('nuevo');
    return isNew;
  }).slice(0, 3);

  if (!newProducts.length) {
    if (newProductsGrid) {
      newProductsGrid.innerHTML = '<div class="empty-state">Todavía no hay novedades para esta semana.</div>';
    }
    return;
  }

  if (newProductsGrid) {
    newProductsGrid.innerHTML = newProducts.map((product) => renderProductCard(product, true)).join('');
  }
}

function renderCart() {
  if (!cart.length) {
    cartItems.innerHTML = '<p class="cart-empty">Tu carrito está vacío.</p>';
    cartTotal.textContent = 'Bs. 0';
    checkoutLink.href = 'https://wa.me/59162655363?text=Hola%20quiero%20hacer%20mi%20pedido%20de%20M%C3%ADo%20M%C3%ADo%20Kids%20Clothes.';
    return;
  }

  const cartMarkup = cart
    .map((item) => {
      const product = getProductById(item.id);
      if (!product) return '';

      return `
        <div class="cart-item">
          <div>
            <h4>${product.name}</h4>
            <p>${formatPrice(product.price)} c/u</p>
          </div>
          <div class="cart-controls">
            <div class="qty-controls">
              <button type="button" data-action="decrease" data-product-id="${product.id}" aria-label="Disminuir cantidad">−</button>
              <span>${item.quantity}</span>
            </div>
            <button type="button" class="remove-item" data-product-id="${product.id}">Quitar</button>
          </div>
        </div>
      `;
    })
    .join('');

  cartItems.innerHTML = cartMarkup;

  const { totalPrice } = getCartSummary();
  cartTotal.textContent = formatPrice(totalPrice);

  const orderText = cart
    .map((item) => {
      const product = getProductById(item.id);
      if (!product) return '';
      return `• ${product.name} x${item.quantity}`;
    })
    .join(' %0A ');

  checkoutLink.href = `https://wa.me/59162655363?text=${encodeURIComponent(`Hola, quiero confirmar mi pedido:%0A${orderText}%0A%0ATotal estimado: ${formatPrice(totalPrice)}`)}`;
}

function updateCartUI() {
  const { totalItems } = getCartSummary();
  const disabled = totalItems === 0;
  cartCount.textContent = totalItems;
  [buyButton, checkoutLink].forEach((link) => {
    link.setAttribute('aria-disabled', String(disabled));
    link.tabIndex = disabled ? -1 : 0;
  });
  buyButton.textContent = disabled ? 'Sin productos' : 'Comprar por WhatsApp';
  checkoutLink.textContent = disabled ? 'Sin productos' : 'Finalizar pedido';
  renderCart();
}

function openCart() {
  cartDrawer.classList.add('cart-open');
  cartDrawer.setAttribute('aria-hidden', 'false');
}

function closeCartDrawer() {
  cartDrawer.classList.remove('cart-open');
  cartDrawer.setAttribute('aria-hidden', 'true');
}

function handleCartAction(event) {
  const target = event.target.closest('[data-product-id]');
  if (!target) return;

  const productId = Number(target.dataset.productId);
  const action = target.dataset.action;

  if (target.classList.contains('add-cart-button')) {
    addToCart(productId);
    return;
  }

  if (target.classList.contains('remove-item')) {
    removeFromCart(productId);
    return;
  }

  if (action === 'decrease') {
    decreaseQuantity(productId);
  }
}

function setupFilters() {
  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      filterButtons.forEach((item) => item.classList.remove('active'));
      button.classList.add('active');
      activeCategory = button.dataset.category;
      renderProducts();
    });
  });

  sizeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      sizeButtons.forEach((item) => item.classList.remove('active'));
      button.classList.add('active');
      activeSizeFilter = button.dataset.size;
      renderProducts();
    });
  });
}

function setupYear() {
  const year = document.getElementById('year');
  if (year) {
    year.textContent = new Date().getFullYear();
  }
}

function setupCartEvents() {
  cartButton.addEventListener('click', openCart);
  cartDrawerToggle.addEventListener('click', openCart);
  closeCart.addEventListener('click', closeCartDrawer);
  [buyButton, checkoutLink].forEach((link) => {
    link.addEventListener('click', (event) => {
      if (link.getAttribute('aria-disabled') === 'true') {
        event.preventDefault();
      }
    });
  });
  document.addEventListener('click', (event) => {
    const clickedOutside = cartDrawer && !cartDrawer.contains(event.target) && !cartButton.contains(event.target) && !cartDrawerToggle.contains(event.target);
    if (clickedOutside && cartDrawer.classList.contains('cart-open')) {
      closeCartDrawer();
    }
  });

  document.addEventListener('click', handleCartAction);
}

document.addEventListener('DOMContentLoaded', () => {
  setupYear();
  setupFilters();
  setupCartEvents();
  renderProducts();
  renderNewProducts();
  updateCartUI();
  loadProductsFromCsv();
});
