$(function () {
  const storageKey = "webhome-snapshots";
  let snapshotUrl = "";

  function getSavedSnapshots() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveSnapshot(pageUrl, imageUrl) {
    const snapshots = getSavedSnapshots();
  }

  function createSnapshotContainer(pageUrl, imageUrl, onLoad, onError) {
    const $container = $("<div>", {
      class: "snapshot-container"
    });

    const $image = $("<img>", {
      alt: "Snapshot von " + pageUrl,
      src: imageUrl
    });

    const $link = $("<a>", {
      href: pageUrl,
      target: "_blank",
      rel: "noopener noreferrer",
      text: pageUrl
    });

    $image.on("load", function () {
      $container.append($image, $link);
      $("#snapshots").append($container);
      if (onLoad) onLoad();
    });

    $image.on("error", function () {
      if (onError) onError();
    });
  }

  // Gespeicherte Snapshots wiederherstellen.
  getSavedSnapshots().forEach(({ pageUrl, imageUrl }) => {
    if (!pageUrl || !imageUrl) return;

    createSnapshotContainer(pageUrl, imageUrl, null, function () {
      // Nicht mehr ladbare Snapshots aus dem gespeicherten Eintrag entfernen.
      const remaining = getSavedSnapshots().filter(
        (snapshot) => snapshot.pageUrl !== pageUrl
      );

      try {
        localStorage.setItem(storageKey, JSON.stringify(remaining));
      } catch {
        // Der fehlgeschlagene Eintrag bleibt dann im Speicher.
      }
    });
  });

  $("#snapshot-form").on("submit", function (event) {
    event.preventDefault();
    const input = $("#url").val().trim();
    let pageUrl;

    try {
      pageUrl = new URL(input);

      if (!["http:", "https:"].includes(pageUrl.protocol)) {
        throw new Error("Nur HTTP- und HTTPS-Adressen sind erlaubt.");
      }
    } catch (error) {
      return;
    }

    const pageUrlString = pageUrl.href;
    snapshotUrl = "https://image.thum.io/get/width/1200/" + pageUrlString;

    createSnapshotContainer(
      pageUrlString,
      snapshotUrl,
      function () {
      saveSnapshot(pageUrlString, snapshotUrl);
      },
    );
  });
});
