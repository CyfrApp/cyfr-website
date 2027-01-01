"use strict";

const search = document.getElementById("dd-search");
const category = document.getElementById("dd-category");
const country = document.getElementById("dd-country");
const results = document.getElementById("dd-results");
const count = document.getElementById("dd-count");

const advancedFilters = [
  [document.getElementById("dd-style"), "styles"],
  [document.getElementById("dd-level"), "levels"],
  [document.getElementById("dd-format"), "formats"],
  [document.getElementById("dd-program"), "programs"]
];

const PAGE_SIZE = 36;
let visibleCount = PAGE_SIZE;
let listings = [];
let profilePaths = new Map();
let lastTrigger = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function safeWebsite(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function profilePath(item) {
  const key = JSON.stringify([item.name, item.city || "", item.region || "", item.country]);
  const path = profilePaths.get(key);
  return typeof path === "string" &&
      /^\/directory\/explore\/profiles\/[a-z0-9-]+-[a-f0-9]{12}\/$/.test(path)
    ? path : null;
}

function locationText(item) {
  return [item.city, item.region, item.country]
    .filter(Boolean).join(", ");
}

function initials(name) {
  return name.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word.charAt(0).toUpperCase())
    .join("");
}

function theme(item) {
  const themes = {
    "Studio": "studio",
    "Dance Company": "company",
    "Dance Festival": "festival",
    "Dance Organization": "organization",
    "Training Program": "training",
    "Dance Competition": "festival",
    "Dance Convention": "training"
  };

  return themes[item.category] || "studio";
}

/* Only deliberately approved local imagery is supported. */

function approvedImage(item) {
  if (
    item.imageApproved === true &&
    typeof item.image === "string" &&
    /^\/directory\/media\/[a-zA-Z0-9_-]+\.(webp|jpg|jpeg|png)$/
      .test(item.image)
  ) {
    return item.image;
  }

  return null;
}

function cover(item) {
  const panel = element(
    "span",
    `dd-cover dd-theme-${theme(item)}`
  );

  const image = approvedImage(item);

  if (image) {
    const img = element("img", "dd-cover-image");
    img.src = image;
    img.alt = item.imageAlt || "";
    img.loading = "lazy";

    img.addEventListener("error", () => {
      img.remove();
      panel.append(element(
        "span", "dd-monogram", initials(item.name)
      ));
    }, { once: true });

    panel.append(img);
  } else {
    panel.append(element(
      "span", "dd-monogram", initials(item.name)
    ));
  }

  return panel;
}

/* Organization profile dialog */

const dialog = element("dialog", "dd-modal");
dialog.setAttribute("aria-labelledby", "dd-modal-title");

const closeButton = element(
  "button", "dd-modal-close", "×"
);

closeButton.type = "button";
closeButton.setAttribute("aria-label", "Close organization profile");

const modalContent = element("div", "dd-modal-content");

dialog.append(closeButton, modalContent);
document.body.append(dialog);

closeButton.addEventListener("click", () => dialog.close());

dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;

  const rect = dialog.getBoundingClientRect();

  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  ) {
    dialog.close();
  }
});

dialog.addEventListener("close", () => {
  document.body.classList.remove("dd-modal-open");

  if (lastTrigger && lastTrigger.isConnected) {
    lastTrigger.focus();
  }
});

function detail(label, value) {
  const group = element("div", "dd-detail");
  group.append(
    element("dt", "", label),
    element("dd", "", value)
  );
  return group;
}

function optionalSection(parent, title, values) {
  if (!Array.isArray(values)) return;

  const items = values.filter(
    value => typeof value === "string" && value.trim()
  );

  if (!items.length) return;

  const section = element("section", "dd-profile-section");
  const list = element("ul", "dd-profile-tags");

  items.forEach(value => {
    list.append(element("li", "", value));
  });

  section.append(element("h3", "", title), list);
  parent.append(section);
}

function openProfile(item, trigger) {
  lastTrigger = trigger;
  modalContent.replaceChildren();

  const layout = element("div", "dd-modal-layout");
  const visual = cover(item);
  visual.classList.add("dd-modal-visual");

  const body = element("div", "dd-profile-body");

  body.append(element(
    "span", "dd-category", item.category
  ));

  const title = element("h2", "", item.name);
  title.id = "dd-modal-title";
  body.append(title);
  body.append(element("p", "dd-profile-disclosure",
    "Independent listing · Not an endorsement or partnership"
  ));

  body.append(element(
    "p", "dd-profile-location", locationText(item)
  ));

  const details = element("dl", "dd-profile-details");

  details.append(
    detail("Category", item.category),
    detail("Country or region", item.country)
  );

  if (item.city) {
    details.append(detail("City", item.city));
  }

  if (item.region) {
    details.append(detail("Region", item.region));
  }

  body.append(details);

  if (item.description) {
    body.append(
      element("h3", "", "About"),
      element("p", "dd-description", item.description)
    );
  }

  optionalSection(body, "Dance styles", item.styles);
  optionalSection(body, "Experience levels", item.levels);
  optionalSection(body, "Training formats", item.formats);
  optionalSection(body, "Programs and opportunities", item.programs);
  optionalSection(body, "Reported pricing options", item.pricingOptions);
  if (!Array.isArray(item.pricingOptions) || !item.pricingOptions.length) {
    body.append(element("p", "dd-information-note",
      "Pricing information not listed. Contact the organization for current costs."
    ));
  }

  if (Array.isArray(item.links)) {
    const resources = element("section", "dd-profile-resources");
    const heading = element("h3", "", "Explore this organization");
    const links = element("div", "dd-resource-links");

    item.links.forEach(resource => {
      const url = safeWebsite(resource.url);

      if (!url || typeof resource.label !== "string") return;

      const link = element("a", "", resource.label + " ↗");

      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      links.append(link);
    });

    if (links.children.length) {
      resources.append(heading, links);
      body.append(resources);
    }
  }

  const website = safeWebsite(item.website);

  if (website) {
    const link = element(
      "a", "pill dd-visit", "Visit official website ↗"
    );

    link.href = website;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    body.append(link);
  }

  const informationNotice = element(
    "p",
    "dd-information-note",
    "Programs, prices, schedules and availability may change. Confirm current details directly with the organization. Listed offerings and experience levels may apply to different classes or programs."
  );

  body.append(informationNotice);
  layout.append(visual, body);
  modalContent.append(layout);

  const footer = element("div", "dd-profile-footer");

  if (item.sourceChecked) {
    footer.append(element(
      "p", "", `Source research date: ${item.sourceChecked}`
    ));
  }

  const source = safeWebsite(item.sourceUrl);

  if (source && source !== website) {
    const sourceLink = element("a", "", "Information source ↗");
    sourceLink.href = source;
    sourceLink.target = "_blank";
    sourceLink.rel = "noopener noreferrer";
    footer.append(sourceLink);
  }

  footer.append(element(
    "p", "",
    "The research date is not a guarantee of current accuracy or a certification of the organization."
  ));

  const correction = element(
    "a", "", "Request a correction or removal ↗"
  );
  const request = new URLSearchParams({
    type: "correct",
    organization: item.name,
    website: item.website || ""
  });
  correction.href = "/directory/manage/?" + request.toString();

  const fullPath = profilePath(item);
  if (fullPath) {
    const fullProfile = element("a", "", "Open full profile ↗");
    fullProfile.href = fullPath;
    footer.append(fullProfile);
  }
  footer.append(correction);
  modalContent.append(footer);

  dialog.scrollTop = 0;
  dialog.showModal();
  document.body.classList.add("dd-modal-open");
  closeButton.focus();
}

/* Directory cards */

function createCard(item) {
  const path = profilePath(item);
  const card = element(path ? "a" : "button", "dd-tile");

  if (path) card.href = path;
  else card.type = "button";
  card.setAttribute("aria-haspopup", "dialog");
  card.setAttribute("aria-label", `View ${item.name}`);

  const imagePanel = cover(item);

  const arrow = element("span", "dd-tile-arrow", "↗");
  arrow.setAttribute("aria-hidden", "true");
  imagePanel.append(arrow);

  const content = element("span", "dd-tile-content");

  content.append(
    element("span", "dd-category", item.category),
    element("span", "dd-tile-title", item.name),
    element("span", "dd-tile-location", locationText(item))
  );

  card.append(imagePanel, content);
  card.addEventListener(
    "click", event => {
      // Preserve open-in-new-tab, copy-link, and ordinary anchor fallback.
      if (path && (event.metaKey || event.ctrlKey || event.shiftKey ||
          event.altKey || event.button > 0)) return;
      if (path) event.preventDefault();
      openProfile(item, card);
    }
  );

  return card;
}

function populateFilter(select, key) {
  const values = [...new Set(
    listings.flatMap(item => {
      const value = item[key];
      return Array.isArray(value) ? value : [value];
    }).filter(Boolean)
  )].sort();

  values.forEach(value => {
    const option = element("option", "", value);
    option.value = value;
    select.append(option);
  });
}

function render() {
  const query = search.value.toLowerCase().trim();

  const filtered = listings.filter(item => {
    const searchable = [
      item.name,
      item.city,
      item.region,
      item.country,
      item.category,
      ...(Array.isArray(item.styles) ? item.styles : []),
      ...(Array.isArray(item.levels) ? item.levels : []),
      ...(Array.isArray(item.programs) ? item.programs : []),
      ...(Array.isArray(item.formats) ? item.formats : []),
      ...(Array.isArray(item.pricingOptions) ? item.pricingOptions : [])
    ].join(" ").toLowerCase();

    return (!query || searchable.includes(query)) &&
      (!category.value || item.category === category.value) &&
      (!country.value || item.country === country.value) &&
      advancedFilters.every(([select, key]) =>
        !select.value ||
        (Array.isArray(item[key]) && item[key].includes(select.value))
      );
  });

  results.replaceChildren();

  count.textContent = `${filtered.length} ${
    filtered.length === 1 ? "organization" : "organizations"
  } found`;

  if (!filtered.length) {
    results.append(element(
      "div", "dd-empty",
      listings.length
        ? "No matching organizations found."
        : "Our dance directory is currently being prepared."
    ));
    return;
  }

  filtered.slice(0, visibleCount).forEach(item => {
    results.append(createCard(item));
  });

  if (filtered.length > visibleCount) {
    const more = element("button", "dd-load-more", "Show more");
    more.type = "button";

    more.addEventListener("click", () => {
      const firstNewIndex = visibleCount;
      visibleCount += PAGE_SIZE;
      render();

      const cards = results.querySelectorAll(".dd-tile");
      cards[firstNewIndex]?.focus();
    });

    results.append(more);
  }
}

async function init() {
  try {
    const response = await fetch("/directory/listings.json");

    if (!response.ok) {
      throw new Error("Unable to load directory");
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Invalid directory data");
    }

    listings = data.filter(item =>
      item &&
      typeof item.name === "string" &&
      typeof item.category === "string" &&
      typeof item.country === "string"
    ).sort((a, b) => a.name.localeCompare(b.name));

    try {
      const pathsResponse = await fetch("/directory/explore/profile-paths.json");
      if (pathsResponse.ok) {
        const paths = await pathsResponse.json();
        if (paths && typeof paths === "object" && !Array.isArray(paths)) {
          profilePaths = new Map(Object.entries(paths));
        }
      }
    } catch {
      // Interactive cards still work if generated pages are not available.
    }

    populateFilter(category, "category");
    populateFilter(country, "country");

    advancedFilters.forEach(([select, key]) => {
      populateFilter(select, key);
    });
    render();

  } catch (error) {
    count.textContent = "";

    results.replaceChildren(element(
      "div", "dd-empty",
      "The directory is temporarily unavailable."
    ));

    console.error(error);
  }
}

function resetAndRender() {
  visibleCount = PAGE_SIZE;
  render();
}

search.addEventListener("input", resetAndRender);
category.addEventListener("change", resetAndRender);
country.addEventListener("change", resetAndRender);

advancedFilters.forEach(([select]) => {
  select.addEventListener("change", resetAndRender);
});

init();
