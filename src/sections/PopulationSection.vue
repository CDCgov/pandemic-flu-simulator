<script setup lang="ts">
import { useParams } from "../composables/useParams";
import { POPULATION_PRESETS } from "../config/presets";
import ParamField from "../components/ParamField.vue";
import PresetGroup from "../components/PresetGroup.vue";
import UI_TEXT from "../config/ui-text.json";

const { params } = useParams();
const props = defineProps<{ compact?: boolean }>();
</script>

<template>
  <PresetGroup :presets="POPULATION_PRESETS"
    :hint="props.compact ? '' : UI_TEXT.sidebar.groups.population.preset_hint"
    :label="props.compact ? 'Population' : undefined"
    :show-advanced="!props.compact">
    <ParamField path="population" v-model="params.population" />
    <ParamField path="fraction_initial_immune" v-model="params.fraction_initial_immune" />
    <ParamField path="initial_infections_per_million" v-model="params.initial_infections_per_million" />
  </PresetGroup>
</template>
