// ---------- Settings (change these) ----------
// WhatsApp number: country code + number, no "+" or spaces. Example India: 919812345678
const SHOP_WHATSAPP = "919227003841";
const SHOP_INSTAGRAM = "unique_fashion_ponit_1";
// Password for the owner page (owner.html). Change this to your own secret password.
const OWNER_PASSWORD = "owner123";

// ---------- Product data (edit freely) ----------
const defaultProducts = [
  { id: 1, name: "Essential Oversized Hoodie", cat: "Hoodies", price: 550, old: 650, color: "#374151", tag: "New", desc: "Heavyweight cotton hoodie with an oversized fit and minimal design.", sizes: ["S", "M", "L", "XL"], image: "images/product-essential-oversized-hoodie.jpg" },
  { id: 2, name: "Loose Fit Hoodie", cat: "Hoodies", price: 550, color: "#7f1d1d", desc: "Soft, breathable loose-fit hoodie for everyday comfort.", sizes: ["S", "M", "L", "XL"], image: "images/product-loose-fit-hoodie.jpg" },
  { id: 3, name: "Gradient Graphic T-Shirt", cat: "T-Shirts", price: 350, color: "#14532d", tag: "Sale", desc: "Premium cotton tee with a graphic print on the chest.", sizes: ["S", "M", "L", "XL"], image: "images/product-gradient-graphic-tshirt.jpg" },
  { id: 4, name: "Cargo Pants", cat: "Pants", price: 850, color: "#8b5cf6", desc: "Relaxed cargo pants with multiple pockets and a tapered fit.", sizes: ["30", "32", "34", "36"], image: "images/product-cargo-pants.jpg" }
];
function getStoreProducts() {
  const savedProducts = JSON.parse(localStorage.getItem("mw_products") || "[]");
  const storedVariants = JSON.parse(localStorage.getItem("mw_product_variants") || "{}");
  const variants = storedVariants && typeof storedVariants === "object" && !Array.isArray(storedVariants) ? storedVariants : {};
  return [...defaultProducts, ...savedProducts]
    .filter(product => !["Jackets", "Shoes"].includes(product.cat))
    .map(product => ({
    ...product,
    variants: (Array.isArray(variants[String(product.id)]) ? variants[String(product.id)] : [])
      .filter(variant => variant && typeof variant.color === "string" && variant.color.trim() && typeof variant.image === "string" && variant.image.startsWith("data:image/"))
  }));
}
const products = getStoreProducts();
window.getStoreProducts = getStoreProducts;

// ---------- Storage helpers ----------
const getCart = () => JSON.parse(localStorage.getItem("mw_cart") || "[]");
const saveCart = (cart) => localStorage.setItem("mw_cart", JSON.stringify(cart));
const getOrders = () => JSON.parse(localStorage.getItem("mw_orders") || "[]");
const saveOrders = (orders) => localStorage.setItem("mw_orders", JSON.stringify(orders));
const getWishlist = () => JSON.parse(localStorage.getItem("mw_wishlist") || "[]");
const saveWishlist = (wishlist) => localStorage.setItem("mw_wishlist", JSON.stringify(wishlist));
const ORDER_SOUND_STORAGE_KEY = "mw_order_sound_enabled";
let orderSoundEnabled = true;
const orderAnimations = new Map();
const wishlistAnimations = new WeakMap();
const findProductVariant = (product, color) => {
  if (typeof color !== "string") return null;
  const normalizedColor = color.trim().toLowerCase();
  return product?.variants?.find(variant => variant.color.trim().toLowerCase() === normalizedColor) || null;
};

function addToCart(id, size, qty, color) {
  const product = byId(id);
  const selectedColor = findProductVariant(product, color)?.color;
  const cart = getCart();
  const found = cart.find(i => i.id === id && i.size === size && findProductVariant(product, i.color)?.color === selectedColor);
  if (found) found.qty += qty;
  else cart.push({ id, size, qty, ...(selectedColor ? { color: selectedColor } : {}) });
  saveCart(cart);
  updateBadge();
}

function updateBadge() {
  const count = getCart().reduce((sum, i) => sum + i.qty, 0);
  document.querySelectorAll(".badge").forEach(b => b.textContent = count);
}

// ---------- Helpers ----------
const money = (n) => "₹" + n.toFixed(2);
const byId = (id) => products.find(p => p.id === Number(id));
const DEFAULT_SHOP_LOCATION = {
  address: "First Floor, Punjab National Bank, F/9, Above Kabir Complex, Near Bus Station, Saraswati Society, Kalupur, Balasinor, Gujarat 388255",
  mapUrl: "https://maps.app.goo.gl/Dkpk3J68vm6SPSeH6",
  city: "Balasinor",
  state: "Gujarat",
  pincode: "388255",
  latitude: 22.9561711,
  longitude: 73.3370129
};
function getShopLocation() {
  const saved = window.getStoreSettings().shopLocation || {};
  const latitude = Number(saved.latitude);
  const longitude = Number(saved.longitude);
  let mapUrl = DEFAULT_SHOP_LOCATION.mapUrl;
  if (typeof saved.mapUrl === "string" && saved.mapUrl.trim()) {
    try {
      const parsed = new URL(saved.mapUrl);
      if (parsed.protocol === "https:") mapUrl = parsed.href;
    } catch (error) {
      mapUrl = DEFAULT_SHOP_LOCATION.mapUrl;
    }
  }
  return {
    address: typeof saved.address === "string" && saved.address.trim() ? saved.address.trim() : DEFAULT_SHOP_LOCATION.address,
    mapUrl,
    city: typeof saved.city === "string" && saved.city.trim() ? saved.city.trim() : DEFAULT_SHOP_LOCATION.city,
    state: typeof saved.state === "string" && saved.state.trim() ? saved.state.trim() : DEFAULT_SHOP_LOCATION.state,
    pincode: typeof saved.pincode === "string" && /^\d{5,6}$/.test(saved.pincode.trim()) ? saved.pincode.trim() : DEFAULT_SHOP_LOCATION.pincode,
    latitude: Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 ? latitude : DEFAULT_SHOP_LOCATION.latitude,
    longitude: Number.isFinite(longitude) && longitude >= -180 && longitude <= 180 ? longitude : DEFAULT_SHOP_LOCATION.longitude
  };
}
const shippingFor = (subtotal, pincode) => {
  if (subtotal === 0) return 0;
  if (pincode === getShopLocation().pincode) return 10;
  return subtotal >= 100 ? 0 : 9.99;
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(text) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function setupSocialLinks() {
  const heroInstagramLink = document.querySelector(".hero-instagram-link");
  if (heroInstagramLink) {
    heroInstagramLink.href = `https://instagram.com/${SHOP_INSTAGRAM}`;
    heroInstagramLink.setAttribute("aria-label", `Visit Instagram @${SHOP_INSTAGRAM}`);
    const handle = heroInstagramLink.querySelector(".hero-instagram-handle");
    if (handle) handle.textContent = `Instagram: @${SHOP_INSTAGRAM}`;
  }

  document.querySelectorAll("footer").forEach(footer => {
    if (footer.querySelector(".social-contact")) return;
    const shopLocation = getShopLocation();
    const contact = document.createElement("div");
    contact.className = "social-contact";
    contact.innerHTML = `
      <h4>Contact</h4>
      <a href="https://wa.me/${SHOP_WHATSAPP}" target="_blank" rel="noopener">WhatsApp: +91 92270 03841</a>
      <a href="https://instagram.com/${SHOP_INSTAGRAM}" target="_blank" rel="noopener">Instagram: @${SHOP_INSTAGRAM}</a>
      <a href="${esc(shopLocation.mapUrl)}" target="_blank" rel="noopener">📍 ${esc(shopLocation.address)}</a>`;
    footer.insertBefore(contact, footer.querySelector(".copy"));
  });
}

function setupOrderAnimations() {
  if (!window.lottie || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  document.querySelectorAll("[data-order-animation]").forEach(container => {
    const animation = window.lottie.loadAnimation({
      container,
      renderer: "svg",
      loop: container.dataset.trigger !== "success",
      autoplay: false,
      path: container.dataset.orderAnimation
    });
    orderAnimations.set(container, animation);
    if (container.dataset.autoplay === "true") animation.play();
  });
}

function setMapLoading(isLoading) {
  const state = document.getElementById("map-loading-state");
  if (!state) return;
  state.hidden = !isLoading;
  const animation = orderAnimations.get(state.querySelector("[data-order-animation]"));
  if (isLoading) {
    animation?.resize();
    animation?.play();
  } else animation?.stop();
}

function setupOrderSound() {
  const toggle = document.getElementById("order-sound-toggle");
  if (!toggle) return;

  orderSoundEnabled = localStorage.getItem(ORDER_SOUND_STORAGE_KEY) !== "off";
  const updateToggle = () => {
    toggle.textContent = `Sound effects: ${orderSoundEnabled ? "On" : "Off"}`;
    toggle.setAttribute("aria-pressed", String(orderSoundEnabled));
  };
  updateToggle();
  toggle.addEventListener("click", () => {
    orderSoundEnabled = !orderSoundEnabled;
    localStorage.setItem(ORDER_SOUND_STORAGE_KEY, orderSoundEnabled ? "on" : "off");
    updateToggle();
  });
}

function playOrderSound() {
  if (!orderSoundEnabled) return;

  const audio = document.getElementById("order-feedback-sound");
  if (!audio) return;
  const status = document.getElementById("order-sound-status");
  audio.pause();
  audio.currentTime = 0;
  const playback = audio.play();
  if (playback && typeof playback.catch === "function") {
    playback.then(() => {
      if (status) {
        status.hidden = true;
        status.textContent = "";
      }
    }).catch(error => {
      if (status) {
        status.hidden = false;
        status.textContent = error.name === "NotAllowedError"
          ? "Your browser blocked the sound. Use the sound button and try again."
          : "The sound effect could not be played. Check your device audio.";
      }
    });
  }
}

// Scroll-reveal animation
function observeReveal(elements) {
  if (!("IntersectionObserver" in window)) {
    elements.forEach(el => el.classList.add("show"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("show"); io.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  elements.forEach(el => io.observe(el));
}

// ---------- Product card ----------
function productCard(p, i) {
  const image = p.variants?.[0]?.image || p.image;
  return `
    <article class="card" style="animation-delay:${i * 0.08}s">
      ${p.tag ? `<span class="tag">${p.tag}</span>` : ""}
      <a href="product.html?id=${p.id}" class="card-img" style="background:${p.color}">${image ? `<img src="${esc(image)}" alt="${esc(p.name)}">` : esc(p.cat)}</a>
      <div class="card-body">
        <div class="cat">${esc(p.cat)}</div>
        <h3>${esc(p.name)}</h3>
        <div class="card-bottom">
          <div class="price">${money(p.price)}${p.old ? `<s>${money(p.old)}</s>` : ""}</div>
          <div class="card-actions">
            <button class="quick-add" type="button" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h2l2.4 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 7H6.1M9 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm9 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>
              <span>Add to Cart</span>
            </button>
            <button class="quick-order" type="button" data-buy="${p.id}" aria-label="Buy ${esc(p.name)} now">Buy now</button>
          </div>
          <button class="wishlist-toggle" type="button" data-wish="${p.id}" aria-label="Add ${esc(p.name)} to wishlist" aria-pressed="false">
            <span class="wishlist-icon">♡</span>
            <span class="wishlist-animation" aria-hidden="true"></span>
          </button>
        </div>
      </div>
    </article>`;
}

function playWishlistAnimation(button) {
  const container = button.querySelector(".wishlist-animation");
  if (!container || !window.lottie || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let animation = wishlistAnimations.get(button);
  if (!animation) {
    animation = window.lottie.loadAnimation({
      container,
      renderer: "svg",
      loop: false,
      autoplay: false,
      path: "animations/wishlist.json"
    });
    wishlistAnimations.set(button, animation);
    animation.addEventListener("DOMLoaded", () => animation.goToAndPlay(0, true));
    return;
  }
  animation.goToAndPlay(0, true);
}

function bindQuickAddButtons(grid) {
  grid.querySelectorAll("[data-add]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      const product = byId(Number(button.dataset.add));
      addToCart(product.id, product.sizes[0], 1, product.variants?.[0]?.color);
      toast("Added to cart ✓");
    });
  });
  grid.querySelectorAll("[data-buy]").forEach(button => {
    button.addEventListener("click", event => {
      event.preventDefault();
      const product = byId(Number(button.dataset.buy));
      addToCart(product.id, product.sizes[0], 1, product.variants?.[0]?.color);
      location.href = "cart.html#order-form";
    });
  });
  grid.querySelectorAll("[data-wish]").forEach(button => {
    const productId = Number(button.dataset.wish);
    const updateButton = () => {
      const saved = getWishlist().includes(productId);
      button.querySelector(".wishlist-icon").textContent = saved ? "♥" : "♡";
      button.classList.toggle("saved", saved);
      button.setAttribute("aria-pressed", String(saved));
      button.setAttribute("aria-label", `${saved ? "Remove" : "Add"} ${byId(productId).name} ${saved ? "from" : "to"} wishlist`);
    };
    updateButton();
    button.addEventListener("click", () => {
      const wishlist = getWishlist();
      const saved = wishlist.includes(productId);
      saveWishlist(saved ? wishlist.filter(id => id !== productId) : [...wishlist, productId]);
      updateButton();
      if (!saved) playWishlistAnimation(button);
      if (document.getElementById("account-wishlist")) renderAccountWishlist();
      toast(saved ? "Removed from wishlist" : "Added to wishlist");
    });
  });
}

// ---------- Home page: categories filter the products ----------
function renderHome() {
  const grid = document.getElementById("product-grid");
  if (!grid) return;
  const cat = new URLSearchParams(location.search).get("cat");
  const list = cat ? products.filter(p => p.cat === cat) : products;

  document.getElementById("new-title").textContent = cat ? cat : "New Arrivals";
  document.querySelectorAll("[data-cat]").forEach(a => {
    a.classList.toggle("active", (a.dataset.cat || "") === (cat || ""));
  });

  grid.innerHTML = list.length
    ? list.map(productCard).join("")
    : `<p class="empty">No products in this category yet.</p>`;

  bindQuickAddButtons(grid);
}

// ---------- Product page ----------
function renderProduct() {
  const box = document.getElementById("product");
  if (!box) return;
  const p = byId(new URLSearchParams(location.search).get("id")) || products[0];
  const variants = (p.variants || []).filter(variant => variant.color && variant.image);
  let size = p.sizes[0], selectedVariant = variants[0] || null, qty = 1;
  const image = selectedVariant?.image || p.image;

  box.innerHTML = `
    <div class="product-img" style="background:${p.color}">${image ? `<img id="product-photo" src="${esc(image)}" alt="${esc(p.name)}">` : esc(p.cat)}</div>
    <div>
      <h1>${esc(p.name)}</h1>
      <div class="big-price">${money(p.price)}</div>
      <p class="desc">${esc(p.desc)}</p>
      <div class="delivery">🚚 Delivery charges depend on location · No exchanges or returns</div>
      ${selectedVariant ? `
        <strong>Color: <span id="selected-color">${esc(selectedVariant.color)}</span></strong>
        <div class="color-options" role="group" aria-label="Choose a color">
          ${variants.map((variant, i) => `<button class="color-option ${i === 0 ? "active" : ""}" type="button" data-color="${esc(variant.color)}" aria-pressed="${i === 0}">${esc(variant.color)}</button>`).join("")}
        </div>` : ""}
      <strong>Size</strong>
      <div class="sizes">${p.sizes.map(s => `<button class="size-btn ${s === size ? "active" : ""}" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      <strong>Quantity</strong>
      <div class="qty">
        <button id="minus">−</button><span id="qty">${qty}</span><button id="plus">+</button>
      </div>
      <div class="product-actions">
        <button class="btn btn-block" id="add">Add to Cart</button>
        <button class="btn btn-block quick-order" id="buy-now">Buy now</button>
      </div>
      <div class="msg" id="msg"></div>
    </div>`;

  box.querySelectorAll(".size-btn").forEach(btn => btn.onclick = () => {
    box.querySelectorAll(".size-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    size = btn.dataset.s;
  });
  box.querySelectorAll(".color-option").forEach(btn => btn.onclick = () => {
    box.querySelectorAll(".color-option").forEach(option => {
      option.classList.remove("active");
      option.setAttribute("aria-pressed", "false");
    });
    btn.classList.add("active");
    btn.setAttribute("aria-pressed", "true");
    selectedVariant = variants.find(variant => variant.color === btn.dataset.color);
    document.getElementById("product-photo").src = selectedVariant.image;
    document.getElementById("product-photo").alt = `${p.name} - ${selectedVariant.color}`;
    document.getElementById("selected-color").textContent = selectedVariant.color;
  });
  document.getElementById("plus").onclick = () => { qty++; document.getElementById("qty").textContent = qty; };
  document.getElementById("minus").onclick = () => { if (qty > 1) qty--; document.getElementById("qty").textContent = qty; };
  document.getElementById("add").onclick = () => {
    addToCart(p.id, size, qty, selectedVariant?.color);
    const selection = selectedVariant ? ` (${selectedVariant.color}, ${size})` : ` (${size})`;
    document.getElementById("msg").textContent = `Added ${qty} × ${p.name}${selection} to your cart`;
    toast("Added to cart ✓");
  };
  document.getElementById("buy-now").onclick = () => {
    addToCart(p.id, size, qty, selectedVariant?.color);
    location.href = "cart.html#order-form";
  };

  const similarSection = document.getElementById("similar-products");
  const similarGrid = document.getElementById("similar-grid");
  if (similarSection && similarGrid) {
    const similarProducts = products.filter(candidate => candidate.id !== p.id && candidate.cat === p.cat);
    similarSection.hidden = similarProducts.length === 0;
    similarGrid.innerHTML = similarProducts.map(productCard).join("");
    bindQuickAddButtons(similarGrid);
  }
}

// ---------- Cart page ----------
function renderCart() {
  const list = document.getElementById("cart-items");
  if (!list) return;
  const cart = getCart();
  const sendBtn = document.getElementById("send-btn");

  if (cart.length === 0) {
    list.innerHTML = `<div class="empty"><p>Your cart is empty.</p><br><a class="btn" href="index.html">Continue shopping</a></div>`;
  } else {
    list.innerHTML = cart.map((item, i) => {
      const p = byId(item.id);
      const variant = findProductVariant(p, item.color);
      const image = variant?.image || p.image;
      return `
        <div class="cart-item" style="animation: fadeUp .5s ease ${i * 0.08}s both">
          <div class="thumb" style="background:${p.color}">${image ? `<img src="${esc(image)}" alt="">` : ""}</div>
          <div class="info">
            <strong>${esc(p.name)}</strong><br>
            <small>${variant ? `Color: ${esc(variant.color)} · ` : ""}Size: ${esc(item.size)} · Qty: ${item.qty}</small>
          </div>
          <div>${money(p.price * item.qty)}</div>
          <button class="remove" data-i="${i}">Remove</button>
        </div>`;
    }).join("");
  }

  const subtotal = cart.reduce((s, i) => s + byId(i.id).price * i.qty, 0);
  const pincode = document.getElementById("pincode")?.value.trim() || "";
  const shopLocation = getShopLocation();
  const shipping = shippingFor(subtotal, pincode);
  document.getElementById("subtotal").textContent = money(subtotal);
  document.getElementById("shipping").textContent = shipping ? money(shipping) : "Free";
  document.getElementById("total").textContent = money(subtotal + shipping);
  const shippingHint = document.getElementById("shipping-hint");
  if (shippingHint) {
    shippingHint.textContent = `Delivery to ${shopLocation.city} (${shopLocation.pincode}): ₹10. Other locations: ₹9.99 under ₹100; free over ₹100.`;
  }
  if (sendBtn) sendBtn.disabled = cart.length === 0;

  list.querySelectorAll(".remove").forEach(btn => btn.onclick = () => {
    const c = getCart();
    c.splice(Number(btn.dataset.i), 1);
    saveCart(c);
    updateBadge();
    renderCart();
  });
}

function setupDeliveryMap() {
  const mapElement = document.getElementById("delivery-map");
  if (!mapElement) return;

  const shopLocation = getShopLocation();
  const addressInput = document.getElementById("address");
  const cityInput = document.getElementById("city");
  const stateInput = document.getElementById("state");
  const pincodeInput = document.getElementById("pincode");
  addressInput.value = addressInput.defaultValue = shopLocation.address;
  cityInput.value = cityInput.defaultValue = shopLocation.city;
  stateInput.value = stateInput.defaultValue = shopLocation.state;
  pincodeInput.value = pincodeInput.defaultValue = shopLocation.pincode;
  renderCart();
  const status = document.getElementById("map-status");
  const locationButton = document.getElementById("use-location");
  if (!window.L) {
    status.textContent = "The map could not be loaded. You can still enter your address manually.";
    return;
  }

  const defaultLocation = [shopLocation.latitude, shopLocation.longitude];
  const map = L.map(mapElement).setView(defaultLocation, 13);
  const marker = L.marker(defaultLocation).addTo(map);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
  }).addTo(map);

  let lookupInProgress = false;
  let lastLookupAt = 0;

  async function setDeliveryLocation(latitude, longitude) {
    if (lookupInProgress) return;
    lookupInProgress = true;
    setMapLoading(true);
    try {
      const wait = 1000 - (Date.now() - lastLookupAt);
      if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));

      lastLookupAt = Date.now();
      marker.setLatLng([latitude, longitude]);
      map.setView([latitude, longitude], 16);
      status.textContent = "Finding the address for this location…";

      const query = new URLSearchParams({
        format: "jsonv2",
        lat: latitude,
        lon: longitude,
        addressdetails: "1"
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`);
      if (!response.ok) throw new Error(`Address lookup failed (${response.status}).`);

      const result = await response.json();
      const parts = result.address || {};
      const city = parts.city || parts.town || parts.village || parts.municipality || parts.county || "";
      document.getElementById("address").value = result.display_name || `${latitude}, ${longitude}`;
      if (city) document.getElementById("city").value = city;
      if (parts.state) document.getElementById("state").value = parts.state;
      if (parts.postcode) document.getElementById("pincode").value = parts.postcode;
      renderCart();
      status.textContent = "Address filled from the selected map location. You can edit any field.";
      playOrderSound();
    } catch (error) {
      status.textContent = `${error.message} Please enter the address manually.`;
    } finally {
      lookupInProgress = false;
      setMapLoading(false);
    }
  }

  map.on("click", event => {
    setDeliveryLocation(event.latlng.lat, event.latlng.lng);
  });

  locationButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
      status.textContent = "Location access is not available in this browser. Click the map or enter your address manually.";
      return;
    }

    status.textContent = "Requesting your location…";
    setMapLoading(true);
    navigator.geolocation.getCurrentPosition(
      position => setDeliveryLocation(position.coords.latitude, position.coords.longitude),
      error => {
        setMapLoading(false);
        status.textContent = error.code === error.PERMISSION_DENIED
          ? "Location permission was denied. Click the map or enter your address manually."
          : "Could not get your location. Click the map or enter your address manually.";
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

function setupCheckoutPayments() {
  const choice = document.querySelector('#bank-transfer-choice input[name="paymentMethod"]');
  if (!choice) return;

  const settings = window.getStoreSettings().payments || {};
  const bankDetailsAvailable = Boolean(
    settings.accountNumber && settings.ifsc
    || settings.upiId
    || (typeof settings.qrImage === "string" && settings.qrImage.startsWith("data:image/"))
  );
  const choiceLabel = document.getElementById("bank-transfer-choice");
  const details = document.getElementById("bank-payment-details");
  const bankText = document.getElementById("bank-payment-text");
  const qr = document.getElementById("bank-payment-qr");
  choiceLabel.hidden = !settings.bankTransferEnabled || !bankDetailsAvailable;

  const bankLines = [];
  if (settings.accountName) bankLines.push(`<p><strong>Account holder:</strong> ${esc(settings.accountName)}</p>`);
  if (settings.bankName) bankLines.push(`<p><strong>Bank:</strong> ${esc(settings.bankName)}</p>`);
  if (settings.accountNumber) bankLines.push(`<p><strong>Account number:</strong> ${esc(settings.accountNumber)}</p>`);
  if (settings.ifsc) bankLines.push(`<p><strong>IFSC:</strong> ${esc(settings.ifsc)}</p>`);
  if (settings.upiId) bankLines.push(`<p><strong>UPI ID:</strong> ${esc(settings.upiId)}</p>`);
  bankText.innerHTML = bankLines.join("");

  if (typeof settings.qrImage === "string" && settings.qrImage.startsWith("data:image/")) {
    qr.src = settings.qrImage;
    qr.hidden = false;
  }

  const updatePaymentDetails = () => {
    details.hidden = !choice.checked;
  };
  choice.addEventListener("change", updatePaymentDetails);
  document.querySelector('input[name="paymentMethod"][value="whatsapp"]').addEventListener("change", updatePaymentDetails);
  document.getElementById("order-form").addEventListener("reset", () => setTimeout(updatePaymentDetails, 0));
}

// ---------- Order: save, then send via WhatsApp ----------
function buildOrder(customer) {
  const cart = getCart();
  const items = cart.map(item => {
    const p = byId(item.id);
    const variant = findProductVariant(p, item.color);
    return {
      name: p.name,
      ...(variant ? { color: variant.color } : {}),
      size: item.size,
      qty: item.qty,
      unitPrice: p.price,
      lineTotal: p.price * item.qty
    };
  });
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const shipping = shippingFor(subtotal, customer.pincode);
  return {
    id: "MW" + Date.now().toString().slice(-6),
    date: new Date().toLocaleString("en-IN"),
    status: "New",
    customer,
    items,
    subtotal,
    shipping,
    total: subtotal + shipping
  };
}

function orderToWhatsAppText(order) {
  const c = order.customer;
  const lines = order.items.map((i, n) =>
    `${n + 1}. ${i.name}${i.color ? ` | Color: ${i.color}` : ""} | Size: ${i.size} | Qty: ${i.qty} | ${money(i.lineTotal)}`);
  return [
    `*NEW ORDER ${order.id} - UNIQUE FASHION POINT*`,
    "",
    "*Order details*",
    ...lines,
    "",
    `Subtotal: ${money(order.subtotal)}`,
    `Shipping: ${order.shipping ? money(order.shipping) : "Free"}`,
    `*Total: ${money(order.total)}*`,
    "",
    "*Customer details*",
    `Name: ${c.name}`,
    `Phone: ${c.phone}`,
    c.email ? `Email: ${c.email}` : null,
    `Payment method: ${c.paymentMethod === "bank_transfer" ? "Bank transfer / UPI (pending manual verification)" : "Confirm on WhatsApp"}`,
    "",
    "*Delivery address*",
    c.address,
    `${c.city}${c.state ? ", " + c.state : ""} - ${c.pincode}`,
    c.note ? `\nNote: ${c.note}` : null
  ].filter(l => l !== null).join("\n");
}

function placeOrder(form) {
  if (getCart().length === 0) { toast("Your cart is empty"); return; }
  if (!form.reportValidity()) return;

  const data = new FormData(form);
  const customer = {
    name: data.get("name").trim(),
    phone: data.get("phone").trim(),
    email: data.get("email").trim(),
    address: data.get("address").trim(),
    city: data.get("city").trim(),
    state: data.get("state").trim(),
    pincode: data.get("pincode").trim(),
    paymentMethod: data.get("paymentMethod"),
    note: data.get("note").trim()
  };

  const order = buildOrder(customer);
  saveOrders([order, ...getOrders()]);
  playOrderSound();

  const url = `https://wa.me/${SHOP_WHATSAPP}?text=${encodeURIComponent(orderToWhatsAppText(order))}`;
  window.open(url, "_blank");

  saveCart([]);
  updateBadge();
  form.reset();
  renderCart();
  const successCard = document.getElementById("order-success");
  if (successCard) {
    document.getElementById("order-success-title").textContent = `Order ${order.id} saved`;
    successCard.hidden = false;
    const animation = orderAnimations.get(successCard.querySelector("[data-order-animation]"));
    animation?.resize();
    animation?.goToAndPlay(0, true);
  }
  toast("Order sent to WhatsApp ✓");
}

// ---------- Owner page: check and manage orders ----------
function setupOwner() {
  const loginBox = document.getElementById("login-box");
  if (!loginBox) return;
  const dash = document.getElementById("dash");
  const ownerForm = document.getElementById("owner-form");
  const ownerMsg = document.getElementById("owner-msg");

  const showDash = () => {
    loginBox.hidden = true;
    dash.hidden = false;
    renderOwner();
  };

  ownerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.getElementById("owner-pass").value === OWNER_PASSWORD) {
      sessionStorage.setItem("mw_owner", "1");
      showDash();
    } else {
      ownerMsg.style.color = "#dc2626";
      ownerMsg.textContent = "Wrong password.";
    }
  });

  document.getElementById("logout").onclick = () => {
    sessionStorage.removeItem("mw_owner");
    dash.hidden = true;
    loginBox.hidden = false;
    ownerForm.reset();
  };

  if (sessionStorage.getItem("mw_owner") === "1") showDash();
}

function renderOwner() {
  const orders = getOrders();
  document.getElementById("st-total").textContent = orders.length;
  document.getElementById("st-new").textContent = orders.filter(o => o.status === "New").length;
  document.getElementById("st-rev").textContent = money(orders.reduce((s, o) => s + o.total, 0));

  const box = document.getElementById("orders");
  if (orders.length === 0) {
    box.innerHTML = `<p class="empty">No orders yet. Orders appear here after a customer sends one from the cart page.</p>`;
    return;
  }

  box.innerHTML = orders.map((o, idx) => {
    const c = o.customer;
    const waPhone = c.phone.replace(/\D/g, "");
    return `
    <div class="order-card">
      <div class="order-head">
        <div><strong>Order ${esc(o.id)}</strong><br><small>${esc(o.date)}</small></div>
        <select data-idx="${idx}" class="status-select">
          ${["New", "Packed", "Shipped", "Delivered"].map(s => `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </div>
      <div class="order-grid">
        <div>
          <h4>Customer</h4>
          <p>${esc(c.name)}<br>${esc(c.phone)}${c.email ? `<br>${esc(c.email)}` : ""}</p>
          <a class="btn btn-wa" href="https://wa.me/${waPhone}" target="_blank">Message customer</a>
        </div>
        <div>
          <h4>Delivery address</h4>
          <p>${esc(c.address)}<br>${esc(c.city)}${c.state ? ", " + esc(c.state) : ""} - ${esc(c.pincode)}</p>
          ${c.note ? `<p><strong>Note:</strong> ${esc(c.note)}</p>` : ""}
        </div>
      </div>
      <table class="order-table">
        <thead><tr><th>Item</th><th>Color</th><th>Size</th><th>Qty</th><th>Amount</th></tr></thead>
        <tbody>
          ${o.items.map(i => `<tr><td>${esc(i.name)}</td><td>${esc(i.color || "—")}</td><td>${esc(i.size)}</td><td>${i.qty}</td><td>${money(i.lineTotal)}</td></tr>`).join("")}
        </tbody>
      </table>
      <div class="order-foot">
        <span>Subtotal ${money(o.subtotal)} · Shipping ${o.shipping ? money(o.shipping) : "Free"} · <strong>Total ${money(o.total)}</strong></span>
        <button class="remove" data-del="${idx}">Delete order</button>
      </div>
    </div>`;
  }).join("");

  box.querySelectorAll(".status-select").forEach(sel => sel.onchange = () => {
    const all = getOrders();
    all[Number(sel.dataset.idx)].status = sel.value;
    saveOrders(all);
    renderOwner();
  });
  box.querySelectorAll("[data-del]").forEach(btn => btn.onclick = () => {
    if (!confirm("Delete this order? This cannot be undone.")) return;
    const all = getOrders();
    all.splice(Number(btn.dataset.del), 1);
    saveOrders(all);
    renderOwner();
  });
}

// ---------- Account page (login / account dashboard) ----------
function renderAccountWishlist() {
  const box = document.getElementById("account-wishlist");
  if (!box) return;
  const savedProducts = getWishlist().map(byId).filter(Boolean);
  if (savedProducts.length === 0) {
    box.innerHTML = `<p class="empty account-empty">Your wishlist is empty. Save a style from the shop to find it here.<br><br><a class="btn" href="index.html#new">Explore new arrivals</a></p>`;
    return;
  }
  box.innerHTML = savedProducts.map(productCard).join("");
  bindQuickAddButtons(box);
}

function renderAccountOrders(user) {
  const box = document.getElementById("account-orders");
  if (!box) return;
  const userEmail = (user.email || "").trim().toLowerCase();
  const userPhone = (user.phone || "").replace(/\D/g, "");
  const orders = getOrders().filter(order => {
    const customer = order.customer || {};
    const emailMatch = userEmail && (customer.email || "").trim().toLowerCase() === userEmail;
    const phoneMatch = userPhone && (customer.phone || "").replace(/\D/g, "") === userPhone;
    return emailMatch || phoneMatch;
  });
  if (orders.length === 0) {
    box.innerHTML = `<p class="empty account-empty">No orders found for this account yet.<br><br><a class="btn" href="index.html#new">Shop now</a></p>`;
    return;
  }
  box.innerHTML = orders.map(order => `
    <article class="account-order">
      <div class="account-order-head">
        <div><strong>Order ${esc(order.id)}</strong><small>${esc(order.date)}</small></div>
        <span class="order-status">${esc(order.status || "New")}</span>
      </div>
      <div class="account-order-items">${(order.items || []).map(item => `<p>${esc(item.name)} · ${esc(item.size)} · Qty ${Number(item.qty) || 0}</p>`).join("")}</div>
      <div class="account-order-foot"><span>${(order.items || []).length} item(s)</span><strong>${money(Number(order.total) || 0)}</strong></div>
    </article>`).join("");
}

function setupAuth() {
  const form = document.getElementById("auth-form");
  if (!form) return;

  const title = document.getElementById("auth-title");
  const nameRow = document.getElementById("name-row");
  const emailRow = document.getElementById("email-row");
  const birthRow = document.getElementById("birth-row");
  const loginIdRow = document.getElementById("login-id-row");
  const phoneRow = document.getElementById("phone-row");
  const submit = document.getElementById("auth-submit");
  const switchText = document.getElementById("switch-text");
  const toggle = document.getElementById("toggle-mode");
  const msg = document.getElementById("auth-msg");
  const loginBox = document.getElementById("account-login");
  const dashboard = document.getElementById("account-dashboard");
  const resetForm = document.getElementById("reset-form");

  function setMode(mode) {
    form.dataset.mode = mode;
    const registering = mode === "register";
    title.textContent = registering ? "Create Account" : "Login";
    nameRow.hidden = !registering;
    emailRow.hidden = !registering;
    birthRow.hidden = !registering;
    loginIdRow.hidden = registering;
    phoneRow.hidden = !registering;
    form.elements.name.required = registering;
    form.elements.email.required = registering;
    form.elements.phone.required = registering;
    form.elements.loginId.required = !registering;
    submit.textContent = registering ? "Create Account" : "Log In";
    switchText.textContent = registering ? "Already have an account?" : "New here?";
    toggle.textContent = registering ? "Log in" : "Create an account";
    form.elements.password.type = "password";
    document.getElementById("toggle-password").textContent = "Show";
    document.getElementById("toggle-password").setAttribute("aria-label", "Show password");
    document.getElementById("toggle-password").setAttribute("aria-pressed", "false");
    msg.textContent = "";
  }

  function getUser() {
    return JSON.parse(localStorage.getItem("mw_user") || "null");
  }

  function setUser(user) {
    localStorage.setItem("mw_user", JSON.stringify(user));
    sessionStorage.setItem("mw_session_user", JSON.stringify({ email: user.email }));
  }

  function showDashboard(user) {
    loginBox.hidden = true;
    dashboard.hidden = false;
    document.getElementById("account-name").textContent = user.name || "friend";
    document.getElementById("profile-name").value = user.name || "";
    document.getElementById("profile-phone").value = user.phone || "";
    document.getElementById("profile-email").value = user.email || "";
    document.getElementById("profile-birth").value = user.birthDate || "";
    const address = user.address || {};
    document.getElementById("saved-address").value = address.address || "";
    document.getElementById("saved-city").value = address.city || "";
    document.getElementById("saved-state").value = address.state || "";
    document.getElementById("saved-pincode").value = address.pincode || "";
    renderAccountWishlist();
    renderAccountOrders(user);
  }

  toggle.onclick = event => {
    event.preventDefault();
    setMode(form.dataset.mode === "login" ? "register" : "login");
  };

  form.addEventListener("submit", event => {
    event.preventDefault();
    const identifier = form.elements.loginId.value.trim();
    const email = form.dataset.mode === "register"
      ? form.elements.email.value.trim().toLowerCase()
      : identifier.includes("@") ? identifier.toLowerCase() : "";
    const phone = form.dataset.mode === "register"
      ? form.elements.phone.value.trim()
      : identifier.includes("@") ? "" : identifier;
    const password = form.elements.password.value;
    if (password.length < 6) {
      msg.style.color = "#dc2626";
      msg.textContent = "Password must be at least 6 characters.";
      return;
    }

    if (form.dataset.mode === "register") {
      const currentUser = getUser();
      if (currentUser && currentUser.email.toLowerCase() !== email) {
        msg.style.color = "#dc2626";
        msg.textContent = "This store currently supports one account in this browser.";
        return;
      }
      const user = {
        ...(currentUser || {}),
        name: form.elements.name.value.trim(),
        phone,
        birthDate: form.elements.birthDate.value,
        email,
        password
      };
      setUser(user);
      showDashboard(user);
      return;
    }

    const user = getUser();
    const emailMatches = email && user && user.email.toLowerCase() === email;
    const normalizePhone = value => {
      const digits = value.replace(/\D/g, "");
      return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
    };
    const phoneDigits = normalizePhone(phone);
    const savedPhoneDigits = user && normalizePhone(user.phone || "");
    const phoneMatches = phoneDigits && savedPhoneDigits && phoneDigits === savedPhoneDigits;
    if (user && (emailMatches || phoneMatches) && user.password === password) {
      setUser(user);
      showDashboard(user);
    } else {
      msg.style.color = "#dc2626";
      msg.textContent = "Wrong email or password, or no account yet.";
    }
  });

  document.getElementById("toggle-password").addEventListener("click", event => {
    const passwordInput = form.elements.password;
    const visible = passwordInput.type === "text";
    passwordInput.type = visible ? "password" : "text";
    event.currentTarget.textContent = visible ? "Show" : "Hide";
    event.currentTarget.setAttribute("aria-label", visible ? "Show password" : "Hide password");
    event.currentTarget.setAttribute("aria-pressed", String(!visible));
  });

  document.querySelectorAll("[data-account-tab]").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll("[data-account-tab]").forEach(item => item.classList.toggle("active", item === tab));
      document.querySelectorAll("[data-account-panel]").forEach(panel => {
        const active = panel.dataset.accountPanel === tab.dataset.accountTab;
        panel.hidden = !active;
        panel.classList.toggle("active", active);
      });
      if (tab.dataset.accountTab === "wishlist") renderAccountWishlist();
      if (tab.dataset.accountTab === "orders") renderAccountOrders(getUser() || {});
    });
  });

  document.getElementById("profile-form").addEventListener("submit", event => {
    event.preventDefault();
    const user = getUser();
    user.name = document.getElementById("profile-name").value.trim();
    user.phone = document.getElementById("profile-phone").value.trim();
    user.email = document.getElementById("profile-email").value.trim().toLowerCase();
    user.birthDate = document.getElementById("profile-birth").value;
    setUser(user);
    showDashboard(user);
    document.getElementById("profile-msg").textContent = "Personal information saved.";
  });

  document.getElementById("address-form").addEventListener("submit", event => {
    event.preventDefault();
    const user = getUser();
    user.address = {
      address: document.getElementById("saved-address").value.trim(),
      city: document.getElementById("saved-city").value.trim(),
      state: document.getElementById("saved-state").value.trim(),
      pincode: document.getElementById("saved-pincode").value.trim()
    };
    setUser(user);
    document.getElementById("address-msg").textContent = "Address saved.";
  });

  document.getElementById("account-logout").addEventListener("click", () => {
    sessionStorage.removeItem("mw_session_user");
    dashboard.hidden = true;
    loginBox.hidden = false;
    form.reset();
    setMode("login");
  });

  document.getElementById("forgot-password").addEventListener("click", event => {
    event.preventDefault();
    form.hidden = true;
    document.getElementById("switch-text").parentElement.hidden = true;
    document.getElementById("auth-msg").hidden = true;
    document.getElementById("forgot-password").parentElement.hidden = true;
    resetForm.hidden = false;
    title.textContent = "Reset password";
  });
  document.getElementById("back-to-login").addEventListener("click", () => {
    resetForm.hidden = true;
    form.hidden = false;
    document.getElementById("switch-text").parentElement.hidden = false;
    document.getElementById("auth-msg").hidden = false;
    document.getElementById("forgot-password").parentElement.hidden = false;
    setMode("login");
  });

  const resetUnavailable = () => {
    const resetMessage = document.getElementById("reset-msg");
    resetMessage.style.color = "#dc2626";
    resetMessage.textContent = "Phone OTP is not configured for this store yet. Connect an SMS authentication provider before changing a password this way.";
  };
  document.getElementById("send-reset-otp").addEventListener("click", resetUnavailable);
  resetForm.addEventListener("submit", event => {
    event.preventDefault();
    resetUnavailable();
  });

  document.querySelectorAll("[data-account-tab]").forEach(tab => tab.classList.toggle("active", tab.dataset.accountTab === "profile"));
  const sessionUser = JSON.parse(sessionStorage.getItem("mw_session_user") || "null");
  const savedUser = getUser();
  if (sessionUser && savedUser && sessionUser.email === savedUser.email) showDashboard(savedUser);
  setMode("login");
}

// ---------- Start ----------
document.addEventListener("DOMContentLoaded", () => {
  setupOrderAnimations();
  setupOrderSound();
  updateBadge();
  setupSocialLinks();
  renderHome();
  renderProduct();
  renderCart();
  setupDeliveryMap();
  setupCheckoutPayments();
  setupAuth();
  setupOwner();

  const orderForm = document.getElementById("order-form");
  if (orderForm) {
    orderForm.addEventListener("submit", (e) => { e.preventDefault(); placeOrder(orderForm); });
    document.getElementById("pincode").addEventListener("input", renderCart);
  }

  observeReveal(document.querySelectorAll(".reveal"));
});
