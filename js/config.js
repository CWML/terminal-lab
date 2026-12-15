// Site settings for whoever hosts the game. Leave a URL empty to hide its link.
(function () {
  "use strict";
  var TL = (globalThis.TL = globalThis.TL || {});
  TL.CONFIG = {
    // Shown on the final screen as next steps, e.g. a workshop page.
    nextSteps: [
      // { text: "Join a CWML command line workshop", url: "https://..." },
    ],
    // Shown in the footer as "Send feedback" (a form, an email page, etc.).
    feedbackUrl: "",
  };
})();
