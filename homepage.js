(() => {
  "use strict";

  document.documentElement.classList.add("js");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const menuToggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#site-nav");
  const closeMenu = () => {
    nav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  };
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  });
  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      closeMenu();
      menuToggle.focus();
    }
  });
  const desktopMedia = window.matchMedia("(min-width: 661px)");
  const handleDesktop = event => { if (event.matches) closeMenu(); };
  if (desktopMedia.addEventListener) desktopMedia.addEventListener("change", handleDesktop);
  else if (desktopMedia.addListener) desktopMedia.addListener(handleDesktop);

  const progress = document.querySelector(".scroll-progress");
  let scheduled = false;
  const updateProgress = () => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (scrollable > 0 ? Math.min(100, Math.max(0, window.scrollY / scrollable * 100)) : 0) + "%";
    scheduled = false;
  };
  window.addEventListener("scroll", () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(updateProgress); }
  }, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  const marquee = document.querySelector(".marquee");
  const marqueeToggle = document.querySelector(".marquee-toggle");
  if (!marquee || !marqueeToggle) return; // Secondary pages share navigation and scroll progress only.
  marqueeToggle.addEventListener("click", () => {
    const paused = marquee.classList.toggle("is-paused");
    marqueeToggle.setAttribute("aria-pressed", String(paused));
    marqueeToggle.setAttribute("aria-label", paused ? "Resume scrolling banner" : "Pause scrolling banner");
    marqueeToggle.querySelector("span").textContent = paused ? "▶" : "Ⅱ";
  });

  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reducedMotion) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.07 });
    revealItems.forEach(item => revealObserver.observe(item));
    document.documentElement.classList.add("animations-ready");

    const countObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const node = entry.target, end = Number(node.dataset.count);
        observer.unobserve(node);
        const start = performance.now();
        const tick = time => {
          const t = Math.min(1, (time - start) / 850);
          node.textContent = String(Math.round(end * (1 - Math.pow(1 - t, 3))));
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.45 });
    document.querySelectorAll("[data-count]").forEach(item => countObserver.observe(item));
  } else {
    revealItems.forEach(item => item.classList.add("is-visible"));
  }

  const features = [
    { key: "track", group: "Training", title: "Track your dance journey.", description: "Every class, rehearsal, and practice session is part of your story. Keep your training history organized in one place.", points: ["Log classes, styles, dates, and duration.", "Record notes and add photos or videos to your training entries.", "Review your weekly training and revisit past entries."], image: "avoa-home.jpg", alt: "AVOA home screen and training history" },
    { key: "progress", group: "Progress", title: "See how far you’ve come.", description: "Understand your training over time, recognize your patterns, and work toward meaningful goals.", points: ["Review class counts, training minutes, and activity by month.", "See how your training breaks down by dance style.", "Set and track personal goals."], image: "avoa-progress.jpg", alt: "AVOA progress dashboard" },
    { key: "challenges", group: "Challenges", title: "Keep showing up.", description: "Stay motivated with challenges, achievements and tools that help you build consistency.", points: ["Take on training time and dance-style challenges.", "Celebrate achievements and milestones.", "Coming in V2.1: personalized reminders."], image: "avoa-challenges.jpg", alt: "AVOA challenges screen" },
    { key: "profile", group: "Your profile", title: "Make it personal.", description: "Your profile is a reflection of you as a dancer, with your own styles, history and achievements.", points: ["Show your dance styles and achievements.", "Keep track of personal records.", "Choose what you share and connect with dancers."], image: "avoa-profile.jpg", alt: "AVOA dancer profile" },
    { key: "community", group: "Community", title: "Find your people.", description: "Explore a community created for dancers. Share the parts of your training you want others to see and follow their journeys.", points: ["Discover and follow fellow dancers.", "See shared training in your feed.", "React to posts and join the conversation."], image: "avoa-feed.jpg", alt: "AVOA social feed" },
    { key: "sessions", group: "Dance sessions", title: "Make time to dance together.", description: "Plan dance sessions and invite other dancers to join you.", points: ["Host a dance session.", "Invite dancers and review session details.", "Coming in V2.1: edit hosted sessions."], image: null },
    { key: "notifications", group: "Notifications — Coming in V2.1", title: "Stay connected, on your terms.", description: "Keep up with community activity and helpful training reminders, with control over the alerts you receive.", points: ["Follow requests, comments and shared activity.", "Receive notifications on your device when enabled.", "Adjust notification and reminder preferences."], image: null }
  ];
  const dialog = document.querySelector("#feature-dialog");
  const dialogImage = document.querySelector("#dialog-image");
  const dialogDevice = dialog.querySelector(".dialog-device");
  const dialogArt = dialog.querySelector(".dialog-text-art");
  let current = 0, opener = null;
  const showFeature = index => {
    current = (index + features.length) % features.length;
    const feature = features[current];
    document.querySelector("#dialog-kicker").textContent = feature.group;
    document.querySelector("#dialog-title").textContent = feature.title;
    document.querySelector("#dialog-description").textContent = feature.description;
    const list = document.querySelector("#dialog-points");
    list.replaceChildren(...feature.points.map(point => {
      const li = document.createElement("li");
      li.textContent = point;
      return li;
    }));
    document.querySelector("#dialog-position").textContent = `${current + 1} of ${features.length}`;
    dialogDevice.hidden = !feature.image;
    dialogArt.hidden = Boolean(feature.image);
    if (feature.image) {
      dialogImage.src = "assets/screenshots/" + feature.image;
      dialogImage.alt = feature.alt;
    } else {
      dialogImage.removeAttribute("src");
      dialogImage.alt = "";
    }
    dialog.scrollTop = 0;
  };
  document.querySelectorAll("[data-feature]").forEach(button => {
    button.addEventListener("click", () => {
      const index = features.findIndex(feature => feature.key === button.dataset.feature);
      if (index < 0) return;
      opener = button;
      showFeature(index);
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
        dialog.classList.add("is-fallback");
      }
      document.body.style.overflow = "hidden";
      dialog.querySelector(".dialog-close").focus();
    });
  });
  const restorePage = () => {
    document.body.style.overflow = "";
    if (opener) opener.focus({ preventScroll: true });
  };
  const closeDialog = () => {
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
      dialog.classList.remove("is-fallback");
      restorePage();
    }
  };
  dialog.querySelector(".dialog-close").addEventListener("click", closeDialog);
  document.querySelector("#dialog-prev").addEventListener("click", () => showFeature(current - 1));
  document.querySelector("#dialog-next").addEventListener("click", () => showFeature(current + 1));
  dialog.addEventListener("click", event => { if (event.target === dialog) closeDialog(); });
  dialog.addEventListener("close", restorePage);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && dialog.classList.contains("is-fallback")) closeDialog();
  });
})();
