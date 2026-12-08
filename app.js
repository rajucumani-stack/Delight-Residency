
const CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbw8-UNJU4uedZbrSOemM2V4OS-MbGRJYaf8Edib4T0-eU3Z--PK_xMuQeqONzMDFmW4/exec",
  DEALER_WHATSAPP: "918920199743"
};

let allProperties = [];

// Safely display text
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

// Google Apps Script API
function apiRequest(params) {
  return new Promise((resolve, reject) => {

    if (!CONFIG.API_URL.startsWith("https://script.google.com/")) {
      reject(new Error("Please add your Apps Script Web App URL."));
      return;
    }

    const callback = "delight_" +
      Date.now() + "_" +
      Math.random().toString(36).slice(2);

    const script = document.createElement("script");

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Server connection timed out."));
    }, 20000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callback];
      script.remove();
    }

    window[callback] = data => {
      cleanup();

      if (!data || !data.success) {
        reject(new Error(data?.error || "Request failed."));
      } else {
        resolve(data);
      }
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Unable to connect to database."));
    };

    script.src = CONFIG.API_URL + "?" +
      new URLSearchParams({
        ...params,
        callback
      }).toString();

    document.body.appendChild(script);
  });
}

// Property title: 2BHK Flat
function propertyTitle(p) {
  const bhk = String(p.BHK || "").trim();

  const formattedBHK = bhk
    ? (/BHK/i.test(bhk) ? bhk.toUpperCase() : bhk + "BHK")
    : "";

  return [
    formattedBHK,
    p.PropertyType
  ].filter(Boolean).join(" ") || "Residential Property";
}

// Price format
function priceText(value) {
  return value ? "₹ " + safe(value) : "Price on request";
}

// Numeric price
function numericPrice(value) {
  const number = Number(
    String(value || "").replace(/[₹,\s]/g, "")
  );

  return Number.isFinite(number) ? number : null;
}

// Convert Google Drive image URL
function getImageUrl(value) {
  const url = String(value || "").trim();

  if (!url) return "";

  // Google Drive file/d/ID
  let match = url.match(
    /drive\.google\.com\/file\/d\/([^/?]+)/
  );

  // Google Drive thumbnail?id=ID or open?id=ID
  if (!match) {
    match = url.match(/[?&]id=([^&]+)/);
  }

  // Google Drive uc?id=ID
  if (!match) {
    match = url.match(/drive\.google\.com\/uc\?.*id=([^&]+)/);
  }

  if (match) {
    return "https://drive.google.com/thumbnail?id=" +
      match[1] + "&sz=w1200";
  }

  if (/^https:\/\//i.test(url)) {
    return url;
  }

  return "";
}

// Load properties
async function loadProperties() {
  const loading = document.getElementById("loading");

  try {
    const response = await apiRequest({
      action: "properties"
    });

    allProperties = response.properties || [];

    document.getElementById("totalCount").textContent =
      allProperties.filter(p =>
        !["sold", "rented", "inactive", "unavailable"]
          .includes(String(p.Status || "").toLowerCase())
      ).length;

    renderProperties();

  } catch(error) {
    loading.textContent = error.message;
    loading.style.display = "block";
  }
}

// Filter properties
function filteredProperties() {

  const category = document.getElementById("category").value;

  const location = document.getElementById("location")
    .value.toLowerCase().trim();

  const min = document.getElementById("minPrice").value;
  const max = document.getElementById("maxPrice").value;

  return allProperties.filter(p => {

    const status = String(p.Status || "").toLowerCase();

    if (["sold", "rented", "inactive", "unavailable"].includes(status)) {
      return false;
    }

    if (
      category &&
      String(p.Category || "").toLowerCase() !== category.toLowerCase()
    ) {
      return false;
    }

    const place = (
      String(p.City || "") + " " +
      String(p.Area || "")
    ).toLowerCase();

    if (location && !place.includes(location)) return false;

    const price = numericPrice(p.Price);

    if (min && (price === null || price < Number(min))) return false;
    if (max && (price === null || price > Number(max))) return false;

    return true;
  });
}

// Render property cards
function renderProperties() {

  const list = document.getElementById("propertyList");
  const empty = document.getElementById("noProperties");
  const loading = document.getElementById("loading");

  const properties = filteredProperties();

  list.innerHTML = "";
  loading.style.display = "none";

  empty.classList.toggle("hidden", properties.length > 0);

  properties.forEach(p => {

    const card = document.createElement("article");
    card.className = "property-card";

    const url = getImageUrl(p.ImageURL);

    const image = url
      ? `<div class="property-image">
           <img
             src="${safe(url)}"
             alt="${safe(propertyTitle(p))}"
             loading="lazy"
           >
           <span class="property-tag">
             ${safe(p.Category || "Property")}
           </span>
         </div>`
      : `<div class="property-image placeholder">
           ⌂
           <span class="property-tag">
             ${safe(p.Category || "Property")}
           </span>
         </div>`;

    card.innerHTML = `
      ${image}

      <div class="property-body">

        <div class="property-price">
          ${priceText(p.Price)}
        </div>

        <h3 class="property-title">
          ${safe(propertyTitle(p))}
        </h3>

        <p class="property-location">
          ⌖ ${safe([p.Area, p.City].filter(Boolean).join(", "))}
        </p>

        <p class="card-description">
          ${safe(p.Description || "Contact our dealer for more information.")}
        </p>

        <div class="property-meta">
          <span>${safe(p.BHK || "—")} BHK</span>
          <span>${safe(p.AreaSize || "—")} Area</span>
          <span>${safe(p.PropertyType || "Flat")}</span>
        </div>

        <div class="property-footer">
          <span>VIEW DETAILS ↗</span>
          <span>#${safe(p.PropertyID)}</span>
        </div>

      </div>
    `;

    const propertyImg = card.querySelector(".property-image img");

    if (propertyImg) {
      propertyImg.onerror = function() {
        this.parentElement.classList.add("placeholder");
        this.remove();
      };
    }

    card.addEventListener("click", () => openDetails(p));

    list.appendChild(card);
  });
}

// Show property details and room photos
function openDetails(p) {

  const fields = [
    ["Property ID", p.PropertyID],
    ["Category", p.Category],
    ["Property Type", p.PropertyType],
    ["BHK", p.BHK ? p.BHK + " BHK" : ""],
    ["Price", priceText(p.Price)],
    ["City", p.City],
    ["Area", p.Area],
    ["Area Size", p.AreaSize],
    ["Status", p.Status]
  ].filter(item => item[1] !== undefined && item[1] !== "");

  // Main photo
  const mainImage = getImageUrl(p.ImageURL);

  // Individual room photos
  const photoFields = [
    ["Main Door", p.MainDoor],
    ["Hall", p.Hall],
    ["Bedroom 1", p.Bedroom1],
    ["Bedroom 2", p.Bedroom2],
    ["Bedroom 3", p.Bedroom3],
    ["Kitchen", p.Kitchen],
    ["Bathroom 1", p.Bathroom1],
    ["Bathroom 2", p.Bathroom2],
    ["Balcony", p.Balcony]
  ];

  const photoGallery = photoFields
    .filter(([name, url]) => getImageUrl(url))
    .map(([name, url]) => `
      <div class="room-photo">
        <img
          src="${safe(getImageUrl(url))}"
          alt="${safe(name)}"
          loading="lazy"
        >
        <h4>${safe(name)}</h4>
      </div>
    `).join("");

  document.getElementById("propertyDetails").innerHTML = `

    <span class="eyebrow dark">PROPERTY DETAILS</span>

    <h2 class="detail-title">
      ${safe(propertyTitle(p))}
    </h2>

    <div class="detail-price">
      ${priceText(p.Price)}
    </div>

    <p class="property-location">
      ⌖ ${safe([p.Area, p.City].filter(Boolean).join(", "))}
    </p>

    ${mainImage ? `
      <div class="main-property-photo">
        <img
          src="${safe(mainImage)}"
          alt="Main Property Photo"
        >
        <span>MAIN PROPERTY PHOTO</span>
      </div>
    ` : ""}

    <h3 class="gallery-heading">Property Photo Gallery</h3>

    <div class="room-gallery">
      ${photoGallery || "<p>No room photos available.</p>"}
    </div>

    <h3 class="gallery-heading">Property Information</h3>

    <div class="detail-table">
      ${fields.map(([label, value]) => `
        <div class="detail-item">
          <small>${safe(label)}</small>
          <strong>${safe(value)}</strong>
        </div>
      `).join("")}
    </div>

    <h3 class="gallery-heading">Description</h3>

    <p class="detail-description">
      ${safe(p.Description || "Contact our dealer for more information.")}
    </p>

    <button class="enquiry-button" id="enquiryBtn">
      SEND ENQUIRY ↗
    </button>
  `;

  // Handle broken images
  document.querySelectorAll("#propertyDetails img").forEach(img => {
    img.onerror = function() {
      this.parentElement.style.display = "none";
    };
  });

  const modal = document.getElementById("detailModal");

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");

  document.getElementById("enquiryBtn").onclick = () => {
    getEnquiry(p);
  };
}

// Google Form enquiry
async function getEnquiry(p) {

  const button = document.getElementById("enquiryBtn");

  button.disabled = true;
  button.textContent = "PLEASE WAIT...";

  try {
    const response = await apiRequest({
      action: "enquiry",
      propertyId: String(p.PropertyID)
    });

    if (!response.formUrl) {
      throw new Error("Google Form link unavailable.");
    }

    window.location.assign(response.formUrl);

  } catch(error) {

    showToast(error.message);

    button.disabled = false;
    button.textContent = "SEND ENQUIRY ↗";
  }
}

// Close modal
function closeModal() {

  const modal = document.getElementById("detailModal");

  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");
}

document.getElementById("closeModal").onclick = closeModal;

document.getElementById("detailModal").onclick = event => {
  if (event.target.id === "detailModal") {
    closeModal();
  }
};

// Search
document.getElementById("searchBtn").onclick = () => {

  renderProperties();

  document.getElementById("properties")
    .scrollIntoView({ behavior: "smooth" });
};

// Category filters
document.querySelectorAll("[data-filter]").forEach(button => {

  button.addEventListener("click", () => {

    const category = button.dataset.filter;

    document.getElementById("category").value = category;

    document.querySelectorAll(".tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
    });

    renderProperties();
  });
});

// Navbar filters
document.querySelectorAll("[data-category]").forEach(link => {

  link.addEventListener("click", () => {

    document.getElementById("category").value =
      link.dataset.category;

    document.getElementById("navigation").classList.remove("open");

    renderProperties();
  });
});

// Reset search
document.getElementById("resetBtn").onclick = () => {

  ["category", "location", "minPrice", "maxPrice"].forEach(id => {
    document.getElementById(id).value = "";
  });

  document.querySelectorAll(".tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.filter === "");
  });

  renderProperties();
};

// Mobile menu
document.getElementById("menuToggle").onclick = () => {
  document.getElementById("navigation").classList.toggle("open");
};

// Dealer WhatsApp
document.getElementById("dealerContact").href =
  "https://wa.me/" + CONFIG.DEALER_WHATSAPP +
  "?text=" + encodeURIComponent(
    "Hello, I am interested in properties at Delight Residency Flat."
  );

// Toast notification
function showToast(message) {

  const toast = document.getElementById("toast");

  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3500);
}

// Start website
loadProperties();
