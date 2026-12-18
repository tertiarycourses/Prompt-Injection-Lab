// Tells the learner to reload when the lab's scripts did not start, usually because the browser mixed cached files from an older
// version with new ones. Module scripts run before the load event, so shell.js has marked the page ready by then if all went well.
// Every local import carries the same ?v= tag (bump it on each release) so a new page never pulls in an old cached module.
window.addEventListener("load", () => {
  setTimeout(() => {
    if (document.documentElement.dataset.ready) return;
    const status = document.getElementById("model-status");
    if (status) {
      status.textContent = "The lab did not finish loading, usually because this browser kept files from an older version. "
        + "Reload the page with Ctrl+F5 (Cmd+Shift+R on a Mac). If that does not help, clear this site's cached files.";
    }
  }, 300);
});
