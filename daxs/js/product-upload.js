const $ = (id) => document.getElementById(id);
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[character]));
const CATEGORY_COLORS = {
  "Hoodies": "#8b5cf6",
  "T-Shirts": "#14532d",
  "Shirts": "#be185d",
  "Pants": "#b45309"
};

function showMessage(text, isError) {
  const message = $("upload-message");
  message.textContent = text;
  message.style.color = isError ? "#dc2626" : "#14532d";
}

function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Choose an image file."));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error("Choose an image smaller than 10 MB."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The selected photo could not be read."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The selected photo could not be opened."));
      image.onload = () => {
        const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Photo processing is not supported in this browser."));
          return;
        }
        try {
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        } catch (error) {
          reject(error);
        }
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function showVariantMessage(text, isError) {
  const message = $("variant-message");
  message.textContent = text;
  message.style.color = isError ? "#dc2626" : "#14532d";
}

function getVariantMap() {
  const variants = JSON.parse(localStorage.getItem("mw_product_variants") || "{}");
  return variants && typeof variants === "object" && !Array.isArray(variants) ? variants : {};
}

function renderVariantList(productId) {
  const product = window.getStoreProducts().find(item => String(item.id) === String(productId));
  const list = $("variant-list");
  if (!product || !product.variants.length) {
    list.innerHTML = `<p class="empty">No color photos are saved for this product yet.</p>`;
    return;
  }

  list.innerHTML = product.variants.map(variant => `
    <div class="variant-item">
      <img src="${escapeHTML(variant.image)}" alt="${escapeHTML(`${product.name} - ${variant.color}`)}">
      <div>
        <strong>${escapeHTML(product.name)}</strong>
        <small>${escapeHTML(variant.color)}</small>
      </div>
      <button class="remove" type="button" data-remove-variant data-product-id="${escapeHTML(product.id)}" data-color="${escapeHTML(variant.color)}">Remove</button>
    </div>`).join("");
}

function refreshVariantProducts(selectedProductId) {
  const select = $("variant-product");
  const products = window.getStoreProducts();
  select.innerHTML = products.map(product =>
    `<option value="${escapeHTML(product.id)}">${escapeHTML(product.name)}</option>`
  ).join("");

  if (products.some(product => String(product.id) === String(selectedProductId))) {
    select.value = String(selectedProductId);
  }
  renderVariantList(select.value);
}

function initProductUpload() {
  if (sessionStorage.getItem("mw_admin") !== "1") {
    $("auth-required").hidden = false;
    return;
  }

  $("upload-page").hidden = false;
  $("color-variants").hidden = false;
  if (location.hash === "#color-variants") {
    requestAnimationFrame(() => $("color-variants").scrollIntoView({ block: "start" }));
  }
  const form = $("product-form");
  const photoInput = $("product-photo");
  const variantForm = $("variant-form");
  const variantPhotoInput = $("variant-photo");
  let variantPreviewUrl = null;

  try {
    refreshVariantProducts();
  } catch (error) {
    showVariantMessage(error.message || "Product list could not be loaded.", true);
  }

  $("variant-product").addEventListener("change", () => {
    renderVariantList($("variant-product").value);
    showVariantMessage("", false);
  });

  variantPhotoInput.addEventListener("change", () => {
    if (variantPreviewUrl) URL.revokeObjectURL(variantPreviewUrl);
    const file = variantPhotoInput.files[0];
    if (!file) {
      variantPreviewUrl = null;
      $("variant-preview").hidden = true;
      $("variant-preview-image").removeAttribute("src");
      return;
    }
    variantPreviewUrl = URL.createObjectURL(file);
    $("variant-preview-image").src = variantPreviewUrl;
    $("variant-preview").hidden = false;
    showVariantMessage("", false);
  });

  variantForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!variantForm.reportValidity()) return;

    const submit = variantForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    showVariantMessage("Preparing your color photo…", false);

    try {
      const productId = $("variant-product").value;
      const product = window.getStoreProducts().find(item => String(item.id) === productId);
      if (!product) throw new Error("Choose a product from the list.");

      const color = $("variant-color").value.trim();
      if (!color) throw new Error("Enter a color name.");
      const image = await resizePhoto(variantPhotoInput.files[0]);
      const variantsByProduct = getVariantMap();
      const variants = Array.isArray(variantsByProduct[productId]) ? variantsByProduct[productId] : [];
      const existingIndex = variants.findIndex(variant =>
        variant && typeof variant.color === "string" && variant.color.toLowerCase() === color.toLowerCase()
      );
      const variant = { color, image };

      if (existingIndex >= 0) variants[existingIndex] = variant;
      else variants.push(variant);

      variantsByProduct[productId] = variants;
      localStorage.setItem("mw_product_variants", JSON.stringify(variantsByProduct));

      variantForm.reset();
      if (variantPreviewUrl) URL.revokeObjectURL(variantPreviewUrl);
      variantPreviewUrl = null;
      $("variant-preview").hidden = true;
      $("variant-preview-image").removeAttribute("src");
      try {
        refreshVariantProducts(productId);
        showVariantMessage(`${color} photo saved for ${product.name}.`, false);
      } catch (error) {
        showVariantMessage(`Photo saved, but the variant list could not refresh: ${error.message}`, true);
      }
    } catch (error) {
      showVariantMessage(error.name === "QuotaExceededError"
        ? "Browser storage is full. Remove some saved site data and try again."
        : error.message || "The color photo could not be saved.", true);
    } finally {
      submit.disabled = false;
    }
  });

  $("variant-list").addEventListener("click", event => {
    const button = event.target.closest("[data-remove-variant]");
    if (!button) return;

    try {
      const productId = button.dataset.productId;
      const color = button.dataset.color;
      const variantsByProduct = getVariantMap();
      const variants = Array.isArray(variantsByProduct[productId]) ? variantsByProduct[productId] : [];
      const remaining = variants.filter(variant =>
        !variant || typeof variant.color !== "string" || variant.color.toLowerCase() !== color.toLowerCase()
      );
      if (remaining.length === variants.length) {
        throw new Error("That color photo is no longer saved. Refresh the page and try again.");
      }

      if (remaining.length) variantsByProduct[productId] = remaining;
      else delete variantsByProduct[productId];
      localStorage.setItem("mw_product_variants", JSON.stringify(variantsByProduct));
      try {
        refreshVariantProducts(productId);
        showVariantMessage(`${color} photo removed.`, false);
      } catch (error) {
        showVariantMessage(`Photo removed, but the variant list could not refresh: ${error.message}`, true);
      }
    } catch (error) {
      showVariantMessage(error.name === "QuotaExceededError"
        ? "Browser storage is full. The color photo could not be removed."
        : error.message || "The color photo could not be removed.", true);
    }
  });

  photoInput.addEventListener("change", () => {
    const file = photoInput.files[0];
    if (!file) {
      $("photo-preview").hidden = true;
      $("preview-image").removeAttribute("src");
      return;
    }
    $("preview-image").src = URL.createObjectURL(file);
    $("photo-preview").hidden = false;
    showMessage("", false);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    showMessage("Preparing your product photo…", false);

    try {
      const data = new FormData(form);
      const sizes = data.get("sizes").split(",").map(size => size.trim()).filter(Boolean);
      if (sizes.length === 0) {
        showMessage("Enter at least one size, separated by commas.", true);
        return;
      }

      const product = {
        id: Date.now(),
        name: data.get("name").trim(),
        cat: data.get("category"),
        price: Number(data.get("price")),
        old: data.get("old") ? Number(data.get("old")) : undefined,
        color: CATEGORY_COLORS[data.get("category")],
        desc: data.get("description").trim(),
        sizes,
        image: await resizePhoto(photoInput.files[0])
      };

      const saved = JSON.parse(localStorage.getItem("mw_products") || "[]");
      saved.push(product);
      localStorage.setItem("mw_products", JSON.stringify(saved));
      form.reset();
      $("photo-preview").hidden = true;
      $("preview-image").removeAttribute("src");
      showMessage("Product saved. It is now available in the store.", false);
      try {
        refreshVariantProducts(product.id);
      } catch (error) {
        showVariantMessage(`Product saved, but the color-photo list could not refresh: ${error.message}`, true);
      }
    } catch (error) {
      showMessage(error.name === "QuotaExceededError"
        ? "Browser storage is full. Remove some saved site data and try again."
        : error.message || "The product could not be saved.", true);
    } finally {
      submit.disabled = false;
    }
  });
}

document.addEventListener("DOMContentLoaded", initProductUpload);
