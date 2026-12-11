$(function () {
  const storageKey = "webhome-snapshots";
  let cacheLoaded = false;
  let nextId = 1;

  const snapshotWidths = ["12.5%", "14.25%", "16.6%", "20%", "33.3%"];
  let snapshotWidthIndex = snapshotWidths.length - 1;

  function getSavedSnapshots() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveSnapshots(snapshots) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(snapshots));
      return true;
    } catch {
      return false;
    }
  }

  function saveSnapshotToCache(snapshot) {
    const snapshots = getSavedSnapshots().filter(
      (item) => item.id !== snapshot.id && item.pageUrl !== snapshot.pageUrl
    );

    snapshots.unshift(snapshot);
    saveSnapshots(snapshots);
  }

  function getNextSnapshotNumber() {
    const highestNumber = getSavedSnapshots().reduce((highest, snapshot) => {
      const match = /^sc_(\d+)$/.exec(snapshot.id || "");
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 0);

    return highestNumber + 1;
  }

  function makeSnapshotId() {
    return "sc_" + String(nextId++).padStart(2, "0");
  }

  function getFillerPaths() {
    if (!getFillerPaths.promise) {
      getFillerPaths.promise = fetch("fillers/img/images.json")
        .then((response) => {
          if (!response.ok) throw new Error("Fillerliste nicht verfügbar");
          return response.json();
        })
        .then((paths) =>
          Array.isArray(paths)
            ? paths.filter((path) => /\.(png|gif)$/i.test(path))
            : []
        )
        .catch(() => []);
    }

    return getFillerPaths.promise;
  }

  function showSnapshotLoader() {
    $("#goButton").stop(true, true).fadeOut(150);
    $("#snapshot-loader").stop(true, true).fadeIn(150);
  }

  function hideSnapshotLoader() {
    $("#snapshot-loader").stop(true, true).fadeOut(150);
    $("#goButton").stop(true, true).fadeIn(150);
  }

  function createSnapshotContainer(snapshot, onComplete) {
    const $container = $("<div>", {
      class: "snapshot-container",
      id: snapshot.id
    }).attr("data-page-url", snapshot.pageUrl);

    const $removeButton = $("<button>", {
      type: "button",
      class: "snapshot-remove",
      text: "×",
      "aria-label": "Snapshot entfernen"
    });

    const $image = $("<img>", {
      alt: "Snapshot von " + snapshot.pageUrl
    });

    const $link = $("<a>", {
      class: "snapshot-url",
      href: snapshot.pageUrl,
      target: "_blank",
      rel: "noopener noreferrer",
      text: snapshot.pageUrl
    });

    let completed = false;
    let usingFiller = Boolean(snapshot.fallback);

    function finish() {
      if (completed) return;
      completed = true;
      if (onComplete) onComplete();
    }

    function showBackgroundOnly() {
      snapshot.imageUrl = "";
      snapshot.fallback = true;
      saveSnapshotToCache(snapshot);
      $image.remove();
      $container.css("background-color", "#2C1955FF");
      finish();
    }

    $removeButton.on("click", function (event) {
      event.preventDefault();
      event.stopPropagation();

      $container.remove();

      const remaining = getSavedSnapshots().filter(
        (item) => item.id !== snapshot.id
      );

      saveSnapshots(remaining);
    });

    $image.on("load", function () {
      if (snapshot.fallback) {
        saveSnapshotToCache(snapshot);
      }
      finish();
    });

    $image.on("error", async function () {
      // Bereits zugeteilter Filler nicht ladbar: Container bleibt mit
      // Hintergrundfarbe erhalten.
      if (usingFiller) {
        showBackgroundOnly();
        return;
      }

      usingFiller = true;

      const fillers = await getFillerPaths();

      if (fillers.length === 0) {
        showBackgroundOnly();
        return;
      }

      const fillerPath = fillers[Math.floor(Math.random() * fillers.length)];

      snapshot.imageUrl = fillerPath;
      snapshot.fallback = true;
      saveSnapshotToCache(snapshot);

      $image.attr("alt", "Ersatzbild für " + snapshot.pageUrl);
      $image.attr("src", fillerPath);
    });

    $container.append($removeButton, $image, $link);
    $("#snapshots").prepend($container);

    // Eventhandler sind bereits registriert, bevor der Ladevorgang beginnt.
    if (snapshot.imageUrl) {
      $image.attr("src", snapshot.imageUrl);
    } else {
      showBackgroundOnly();
    }
  }

  function loadCachedSnapshots() {
    if (cacheLoaded) return;
    cacheLoaded = true;

    const snapshots = getSavedSnapshots();

    snapshots.forEach((snapshot) => {
      if (!snapshot.id || !snapshot.pageUrl) return;

      createSnapshotContainer({
        id: snapshot.id,
        pageUrl: snapshot.pageUrl,
        imageUrl: snapshot.imageUrl || "",
        fallback: Boolean(snapshot.fallback)
      });
    });
  }

  function applySnapshotWidth() {
    $("#snapshots").css(
      "--snapshot-width",
      snapshotWidths[snapshotWidthIndex]
    );
  }

  $("#topBut_06").on("click", function () {
    $("#foldGameMain").prop("open", true);
    loadCachedSnapshots();
  });

  $("#topBut_03").on("pointerdown", function () {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Sichtbare Container werden trotzdem entfernt.
    }

    $("#snapshots").empty();
    cacheLoaded = true;
  });

  $("#minBut").on("click", function (event) {
    event.preventDefault();
    event.stopPropagation();

    if (snapshotWidthIndex > 0) {
      snapshotWidthIndex--;
      applySnapshotWidth();
    }
  });

  $("#plusBut").on("click", function (event) {
    event.preventDefault();
    event.stopPropagation();

    if (snapshotWidthIndex < snapshotWidths.length - 1) {
      snapshotWidthIndex++;
      applySnapshotWidth();
    }
  });

  applySnapshotWidth();
  nextId = getNextSnapshotNumber();

  $("#snapshot-form").on("submit", function (event) {
    event.preventDefault();

    const $button = $("#goButton");
    if ($button.prop("disabled")) return;

    let pageUrl;

    try {
      pageUrl = new URL($("#url").val().trim());

      if (!["http:", "https:"].includes(pageUrl.protocol)) {
        throw new Error("Ungültiges Protokoll");
      }
    } catch {
      return;
    }

    const pageUrlString = pageUrl.href;

    // Ältere Anzeige derselben URL entfernen, damit sie nicht doppelt bleibt.
    $('.snapshot-container[data-page-url]').filter(function () {
      return $(this).attr("data-page-url") === pageUrlString;
    }).remove();

    const snapshot = {
      id: makeSnapshotId(),
      pageUrl: pageUrlString,
      imageUrl: "https://image.thum.io/get/width/512/" + pageUrlString,
      fallback: false
    };

    $button.prop("disabled", true);
    showSnapshotLoader();

    createSnapshotContainer(snapshot, function () {
      $button.prop("disabled", false);
      hideSnapshotLoader();
    });
  });
});
