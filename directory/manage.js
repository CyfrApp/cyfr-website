"use strict";

const type = document.getElementById("dm-type");
const nameField = document.getElementById("dm-name");
const website = document.getElementById("dm-website");
const relationship = document.getElementById("dm-role");
const details = document.getElementById("dm-details");
const status = document.getElementById("dm-status");
const fallback = document.getElementById("dm-fallback");
const draft = document.getElementById("dm-draft");

const subjects = {
  submit: "New listing submission",
  update: "Listing update",
  correct: "Listing correction",
  remove: "Listing removal",
  concern: "Directory concern"
};

const params = new URLSearchParams(window.location.search);

const incomingType = params.get("type");

if (Object.hasOwn(subjects, incomingType)) {
  type.value = incomingType;
}

const incomingName = params.get("organization");

if (incomingName) {
  nameField.value = incomingName.slice(0, 200);
}

const incomingWebsite = params.get("website");
if (incomingWebsite) {
  try {
    const url = new URL(incomingWebsite);
    if (url.protocol === "https:" && !url.username && !url.password &&
        incomingWebsite.length <= 500) website.value = incomingWebsite;
  } catch { /* Ignore an invalid prefilling value. */ }
}

document.getElementById("dm-copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    status.textContent = "Draft copied. Your request has not been sent.";
  } catch {
    draft.focus();
    draft.select();
    status.textContent = "Select and copy the draft manually. Your request has not been sent.";
  }
});

document.getElementById("dm-send")
  .addEventListener("click", () => {

    status.textContent = "";

    if (!nameField.value.trim()) {
      status.textContent = "Please enter an organization name.";
      nameField.focus();
      return;
    }

    if (!relationship.value) {
      status.textContent = "Please select your relationship to the organization.";
      relationship.focus();
      return;
    }

    if (!details.value.trim()) {
      status.textContent = "Please describe your request.";
      details.focus();
      return;
    }

    if (website.value.trim()) {
      try {
        const url = new URL(website.value.trim());

        if (
          url.protocol !== "https:" ||
          url.username ||
          url.password
        ) {
          throw new Error("Invalid website");
        }

      } catch {
        status.textContent =
          "Please enter a valid HTTPS website or leave it blank.";
        website.focus();
        return;
      }
    }

    const subject =
      `[AVOA Directory] ${subjects[type.value]}`;

    const body = [
      `Request: ${subjects[type.value]}`,
      `Organization: ${nameField.value.trim()}`,
      `Official website: ${website.value.trim() || "Not provided"}`,
      `Relationship: ${relationship.value}`,
      "",
      "Request details:",
      details.value.trim()
    ].join("\n");

    draft.value = `Subject: ${subject}\n\n${body}`;
    fallback.hidden = false;

    status.textContent =
      "Your email draft is ready. Your request has not been sent.";

    window.location.href =
      `mailto:avoa.dance@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});
