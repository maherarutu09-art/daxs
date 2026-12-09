const BRANDING_STORAGE_KEY = "mw_store_settings";

const STORE_THEMES = {
  violet: {
    name: "Violet & forest",
    purple: "#8b5cf6",
    purpleDark: "#6d28d9",
    purpleLight: "#ede9fe",
    green: "#14532d"
  },
  ocean: {
    name: "Ocean teal",
    purple: "#0f766e",
    purpleDark: "#115e59",
    purpleLight: "#ccfbf1",
    green: "#164e63"
  },
  berry: {
    name: "Berry & rose",
    purple: "#db2777",
    purpleDark: "#9d174d",
    purpleLight: "#fce7f3",
    green: "#166534"
  },
  indigo: {
    name: "Indigo & sky",
    purple: "#4f46e5",
    purpleDark: "#3730a3",
    purpleLight: "#e0e7ff",
    green: "#0369a1"
  }
};

function getStoreSettings() {
  const saved = JSON.parse(localStorage.getItem(BRANDING_STORAGE_KEY) || "{}");
  return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
}

function applyStoreBranding(settings) {
  const theme = STORE_THEMES[settings.theme] || STORE_THEMES.violet;
  const root = document.documentElement;
  root.style.setProperty("--purple", theme.purple);
  root.style.setProperty("--purple-dark", theme.purpleDark);
  root.style.setProperty("--purple-light", theme.purpleLight);
  root.style.setProperty("--green", theme.green);

  const hasCustomLogo = typeof settings.logo === "string" && settings.logo.startsWith("data:image/");
  document.querySelectorAll(".logo").forEach(logo => {
    if (hasCustomLogo) {
      const image = document.createElement("img");
      image.src = settings.logo;
      image.alt = "Unique Fashion Point";
      logo.replaceChildren(image);
    } else {
      logo.innerHTML = "Unique <span>Fashion Point</span>";
    }
  });
  const heroLogo = document.querySelector(".hero-art img");
  if (heroLogo) {
    if (hasCustomLogo) {
      heroLogo.src = settings.logo;
      heroLogo.classList.add("store-custom-logo");
    } else {
      heroLogo.src = "images/unique-fashion-point-logo.png";
      heroLogo.classList.remove("store-custom-logo");
    }
  }
}

window.storeThemes = STORE_THEMES;
window.getStoreSettings = getStoreSettings;
window.applyStoreBranding = applyStoreBranding;

document.addEventListener("DOMContentLoaded", () => {
  applyStoreBranding(getStoreSettings());
});
