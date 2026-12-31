document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    const source = document.getElementById(button.dataset.copy);
    const status = document.getElementById("copy-status");

    if (!source) return;

    const originalLabel = button.textContent.trim();

    try {
      await navigator.clipboard.writeText(source.textContent.trim());
      button.textContent = "Copied!";
      status.textContent = "Copied to clipboard.";

      window.setTimeout(() => {
        button.textContent = originalLabel;
        status.textContent = "";
      }, 1800);
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();

      range.selectNodeContents(source);
      selection.removeAllRanges();
      selection.addRange(range);

      status.textContent = "Text selected. Copy it using your device's copy command.";
    }
  });
});
