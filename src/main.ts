import { createApp, defineAsyncComponent } from "vue";
import "cfasim-ui/theme/all";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-700.css";
import App from "./App.vue";

// Not linked from the app: the comparison figure that `plz scenario-figure`
// saves. Read once at load, so open it in a new tab or reload.
const root =
  window.location.hash === "#scenario-figure"
    ? defineAsyncComponent(() => import("./views/ScenarioFigureView.vue"))
    : App;

createApp(root).mount("#app");
