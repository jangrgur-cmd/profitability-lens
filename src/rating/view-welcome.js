// view-welcome.js: the welcome window of Company rating, for a first visit.
//
// A short intro, three steps and a place to drop the user's own Excel or CSV
// file. It opens by itself once, on a first visit (see shouldWelcome), and the
// "Quick start" button under the page heading opens it again. A dropped or
// chosen file goes to the same handler as a file dropped on the page. UI only.

import { h } from "../shared/dom.js";
import { t } from "../shared/i18n.js";
import { readStored, writeStored } from "../shared/prefs.js";
import { TABLE_FILE_TYPES } from "../shared/file-import.js";

const SEEN_KEY = "welcomed";

/**
 * True when the welcome should open by itself: it has never been shown in
 * this browser and the visitor brought nothing of their own (no saved figures,
 * no practice case or hand-off link, which say what they came to do).
 * @param {{hasSavedFigures: boolean, hasLink: boolean}} visit
 */
export function shouldWelcome({ hasSavedFigures, hasLink }) {
  return readStored(SEEN_KEY) !== "yes" && !hasSavedFigures && !hasLink;
}

/**
 * Builds the welcome window (on first use) and returns its controls.
 * @param {{onFile: (file: File) => void, onTemplate: () => void, onExample: () => void, onStart: () => void}} actions
 *   onFile: a file the user chose or dropped; onTemplate: download the template;
 *   onExample: load a fictional example; onStart: begin typing figures
 * @returns {{open: () => void, close: () => void}}
 */
export function createWelcome({ onFile, onTemplate, onExample, onStart }) {
  /** @type {HTMLDialogElement|null} */
  let dialog = null;
  let chooseButton;

  /** Closes the window, then runs the action (which may open another dialog). */
  const thenClose = (action) => () => { dialog.close(); action(); };

  function build() {
    if (dialog) return;
    const input = h("input", {
      type: "file", accept: `${TABLE_FILE_TYPES},.json`, hidden: true,
      on: { change: (e) => { const file = e.target.files[0]; e.target.value = ""; if (file) thenClose(() => onFile(file))(); } },
    });
    chooseButton = h("button", { type: "button", class: "button button--primary", on: { click: () => input.click() } }, t("fileImport.open"));
    const step = (n) => h("li", { class: "welcome__step" },
      h("span", { class: "welcome__num", "aria-hidden": "true" }, String(n)),
      h("div", {},
        h("strong", {}, t(`rating.welcome.step${n}Title`)),
        h("p", {}, t(`rating.welcome.step${n}`))));

    dialog = h("dialog", { class: "welcome-dialog", "aria-labelledby": "welcome-title", "aria-describedby": "welcome-lede" },
      h("form", { method: "dialog", class: "welcome" },
        h("div", { class: "welcome__head" },
          h("h2", { id: "welcome-title" }, t("rating.welcome.title")),
          h("button", { type: "submit", value: "close", class: "welcome__close", "aria-label": t("rating.welcome.close"), title: t("rating.welcome.close") }, "×")),
        h("p", { id: "welcome-lede", class: "welcome__lede" }, t("rating.welcome.lede")),
        h("ol", { class: "welcome__steps" }, [1, 2, 3].map(step)),
        h("div", { class: "welcome__drop" },
          h("svg:svg", { viewBox: "0 0 24 24", width: 28, height: 28, "aria-hidden": "true", class: "welcome__icon" },
            h("svg:path", { d: "M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })),
          h("p", { class: "welcome__drop-title" }, t("rating.welcome.dropTitle")),
          h("div", { class: "welcome__drop-actions" },
            chooseButton,
            h("button", { type: "button", class: "button-quiet", on: { click: onTemplate } }, t("fileImport.template"))),
          h("p", { class: "welcome__drop-note" }, t("rating.welcome.dropNote")),
          input),
        h("div", { class: "welcome__actions" },
          h("button", { type: "button", class: "button", on: { click: thenClose(onExample) } }, t("rating.welcome.example")),
          h("button", { type: "button", class: "button", on: { click: thenClose(onStart) } }, t("rating.welcome.start")))));
    document.body.append(dialog);
  }

  return {
    open() {
      build();
      if (dialog.open) return;
      // Shown once: remembered as soon as it opens, however it is closed.
      writeStored(SEEN_KEY, "yes");
      dialog.showModal();
      chooseButton.focus({ preventScroll: true }); // the window opens at its top
    },
    close() {
      if (dialog?.open) dialog.close();
    },
  };
}
