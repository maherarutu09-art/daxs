# Unique Fashion Point

A responsive men's fashion storefront and lightweight order-management demo built with HTML, CSS, and vanilla JavaScript.

## Features

- Product browsing and category filtering
- Product detail pages with sizes and color variants
- Shopping cart and wishlists
- Account registration, login, profile, address, and order history
- Checkout with delivery details and location selection
- WhatsApp and Instagram store links
- Lottie animations and optional order sound
- Admin dashboard for orders, store settings, branding, and product uploads
- CSV order export and printable/store invoices
- Browser-based data persistence with `localStorage`

## Pages

- `index.html` - storefront and product catalogue
- `product.html` - product details
- `cart.html` - cart and checkout
- `account.html` - account and customer dashboard
- `admin.html` - admin login and order management
- `product-upload.html` - product and color-variant management
- `owner.html` - legacy owner order dashboard

## Getting Started

This project does not require a build step.

Run it through a local HTTP server so relative assets and browser features work consistently:

```powershell
cd C:\Users\maher\Desktop\daxs
npx --yes serve . -l 5500
```

Then open <http://localhost:5500>.

Alternatively, open the project folder in VS Code and use the Live Server extension.

## Configuration

Store-wide client settings are available near the top of `js/script.js`:

- `SHOP_WHATSAPP`
- `SHOP_INSTAGRAM`
- `OWNER_PASSWORD`
- default products, shop address, and delivery settings

Additional branding, theme, and store settings can be changed through the admin dashboard. The admin password and storefront data are stored in the current browser's `localStorage`.

To change the default admin password, update `ADMIN_PASSWORD_KEY` and its initial fallback in `js/admin.js`, then clear or update the existing `localStorage` value where required.

## Data Storage

This is a front-end demo. Cart items, wishlists, accounts, products, orders, and settings are stored locally in the browser. Data is not synchronized between devices or browsers.

For a production storefront, replace browser storage and client-side authentication with a secure backend and server-side database.
