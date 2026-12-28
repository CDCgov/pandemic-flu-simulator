<script setup lang="ts">
import { SidebarLayout } from "cfasim-ui/components";
import { useParams } from "../composables/useParams";
import UI_TEXT from "../config/ui-text.json";
import AntiviralsSection from "../sections/AntiviralsSection.vue";
import CommunitySection from "../sections/CommunitySection.vue";
import PopulationSection from "../sections/PopulationSection.vue";
import ViralSection from "../sections/ViralSection.vue";
import VaccineSection from "../sections/VaccineSection.vue";
import ResultsView from "./ResultsView.vue";

const { ready } = useParams();
const sidebar = UI_TEXT.sidebar;
</script>

<template>
  <SidebarLayout class="showcase" :hide-topbar="true" :max-width="1600">
    <template #sidebar>
      <template v-if="ready">
        <PopulationSection compact />
        <ViralSection compact />
        <section class="sidebar-group">
          <h2>{{ sidebar.groups.interventions.heading }}</h2>
          <VaccineSection />
          <AntiviralsSection />
          <CommunitySection />
        </section>
      </template>
      <p v-else class="loading">Loading model…</p>
    </template>

    <ResultsView tab="charts" />
  </SidebarLayout>
</template>

<style scoped>
/* The standard SidebarLayout supplies the sidebar width, padding, colors,
   typography, and main-pane geometry. Showcase mode removes only chrome and
   content that are not part of the staged simulator view. */
.showcase :deep(.SidebarHeader),
.showcase :deep(.Topbar) {
  display: none;
}

.showcase {
  color-scheme: light;
}

.sidebar-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin: 0;
}

.sidebar-group + .sidebar-group {
  margin-top: var(--space-3);
}

.sidebar-group h2 {
  margin: 0;
}

/* Showcase mode exposes the intervention toggles without opening their
   parameter accordions when a toggle changes. */
.showcase :deep(.mitigation-section__body) {
  display: none;
}

.loading {
  padding: 1rem;
  opacity: 0.7;
}

:deep(.MainContent) {
  padding-top: var(--space-6);
}

/* Only the first, complete chart remains in the staged view. */
:deep(.results__panel:not(:first-child)),
:deep(.results__grid-3),
:deep(.results__section:not(.results__section--flush)),
:deep(.results__report-charts) {
  display: none;
}
</style>
