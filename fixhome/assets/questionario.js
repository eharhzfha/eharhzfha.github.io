/**
 * FixHome — questionnaire helper for the GitHub Pages preview.
 *
 * The page is fully static: the answers are formatted as Markdown and sent to
 * GitHub's "new issue" form, so there is no backend and no tracking. The same
 * text can be copied to the clipboard as a fallback.
 */

(function () {
  "use strict";

  var REPO = "https://github.com/eharhzfha/FixHome";
  var ISSUE_URL = REPO + "/issues/new";
  var DRAFT_KEY = "fixhome-preview-questionario";

  var form = document.getElementById("questionario-form");
  if (!form) return;

  var errorBox = document.getElementById("form-error");
  var copyButton = document.getElementById("copy-answer");

  var RATINGS = [
    { name: "funzionalita", label: "Funzionalità offerte" },
    { name: "chiarezza", label: "Chiarezza di informazioni e prezzi" },
    { name: "usabilita", label: "Usabilità dei flussi" },
  ];

  function value(name) {
    var field = form.elements.namedItem(name);
    if (!field) return "";
    return typeof field.value === "string" ? field.value.trim() : "";
  }

  function radioValue(name) {
    var chosen = form.querySelector('input[name="' + name + '"]:checked');
    return chosen ? chosen.value : "";
  }

  function showError(message) {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  function clearError() {
    if (!errorBox) return;
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function validate() {
    if (!value("ruolo")) {
      showError("Seleziona il tuo ruolo.");
      form.elements.namedItem("ruolo").focus();
      return false;
    }

    for (var i = 0; i < RATINGS.length; i += 1) {
      if (!radioValue(RATINGS[i].name)) {
        showError("Assegna un punteggio a: " + RATINGS[i].label + ".");
        var first = form.querySelector('input[name="' + RATINGS[i].name + '"]');
        if (first) first.focus();
        return false;
      }
    }

    if (!form.elements.namedItem("consenso").checked) {
      showError("Serve il consenso per pubblicare le risposte come issue.");
      form.elements.namedItem("consenso").focus();
      return false;
    }

    return true;
  }

  function buildMarkdown() {
    var nome = value("nome") || "Non indicato";
    var ruolo = value("ruolo") || "Non indicato";
    var flusso = value("flusso") || "Non indicato";
    var migliorie = value("migliorie") || "_Nessuna risposta_";
    var suggerimenti = value("suggerimenti") || "_Nessuna risposta_";

    var lines = [
      "### Dati del compilatore",
      "",
      "- **Nome:** " + nome,
      "- **Ruolo:** " + ruolo,
      "",
      "### Valutazione della preview",
      "",
      "| Aspetto | Punteggio |",
      "|---|---|",
    ];

    RATINGS.forEach(function (rating) {
      lines.push(
        "| " + rating.label + " | " + radioValue(rating.name) + "/5 |"
      );
    });

    lines.push(
      "",
      "- **Flusso più utile:** " + flusso,
      "",
      "### Cosa miglioreresti",
      "",
      migliorie,
      "",
      "### Suggerimenti e funzionalità mancanti",
      "",
      suggerimenti,
      "",
      "---",
      ""
    );

    // The page can be hosted in any subfolder: the source URL is read from the
    // browser instead of being hard-coded, so the body never points to a stale
    // deployment.
    var source = previewUrl();
    lines.push(
      source
        ? "_Questionario compilato dalla pagina di preview: " + source + "_"
        : "_Questionario compilato dalla preview di FixHome._"
    );

    return lines.join("\n");
  }

  /** Absolute URL of the current page (without hash/query), or "" on file://. */
  function previewUrl() {
    if (
      window.location.protocol !== "http:" &&
      window.location.protocol !== "https:"
    ) {
      return "";
    }
    return (
      window.location.origin +
      window.location.pathname +
      window.location.search
    );
  }

  function issueUrl(markdown) {
    var params = new URLSearchParams();
    params.set("title", "[Questionario] Feedback sulla preview di FixHome");
    params.set("body", markdown);
    return ISSUE_URL + "?" + params.toString();
  }

  function collectDraft() {
    var draft = {};
    ["nome", "ruolo", "flusso", "migliorie", "suggerimenti", "consenso"].forEach(
      function (name) {
        var field = form.elements.namedItem(name);
        if (!field) return;
        draft[name] = field.type === "checkbox" ? field.checked : field.value;
      }
    );
    RATINGS.forEach(function (rating) {
      draft[rating.name] = radioValue(rating.name);
    });
    return draft;
  }

  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(collectDraft()));
    } catch (error) {
      /* private mode or storage full: the form keeps working */
    }
  }

  function restoreDraft() {
    var raw;
    try {
      raw = localStorage.getItem(DRAFT_KEY);
    } catch (error) {
      return;
    }
    if (!raw) return;

    var draft;
    try {
      draft = JSON.parse(raw);
    } catch (error) {
      return;
    }

    ["nome", "ruolo", "flusso", "migliorie", "suggerimenti"].forEach(function (
      name
    ) {
      var field = form.elements.namedItem(name);
      if (field && typeof draft[name] === "string") field.value = draft[name];
    });

    var consenso = form.elements.namedItem("consenso");
    if (consenso) consenso.checked = Boolean(draft.consenso);

    RATINGS.forEach(function (rating) {
      if (!draft[rating.name]) return;
      var input = form.querySelector(
        'input[name="' + rating.name + '"][value="' + draft[rating.name] + '"]'
      );
      if (input) input.checked = true;
    });
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var copied = false;
      try {
        copied = document.execCommand("copy");
      } catch (fallbackError) {
        copied = false;
      }
      document.body.removeChild(area);
      return copied;
    }
  }

  function flashButton(button, text) {
    var original = button.textContent;
    button.textContent = text;
    button.disabled = true;
    window.setTimeout(function () {
      button.textContent = original;
      button.disabled = false;
    }, 2200);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();
    if (!validate()) return;

    var markdown = buildMarkdown();
    saveDraft();

    var popup = window.open(issueUrl(markdown), "_blank", "noopener");
    if (!popup) {
      showError(
        "Il browser ha bloccato la nuova scheda. Usa “Copia il testo” e incolla le risposte in una issue."
      );
    }
  });

  if (copyButton) {
    copyButton.addEventListener("click", function () {
      clearError();
      var markdown = buildMarkdown();
      saveDraft();
      copyText(markdown).then(function (copied) {
        if (copied) {
          flashButton(copyButton, "Copiato!");
        } else {
          showError(
            "Copia non riuscita: seleziona il testo manualmente o apri l'invio su GitHub."
          );
        }
      });
    });
  }

  form.addEventListener("input", saveDraft);
  form.addEventListener("change", saveDraft);
  restoreDraft();
})();
