<script setup>
defineProps({
  status: { type: String, default: "LIVRE" },
  vazio: Boolean,
});
</script>

<template>
  <span class="device-illustration" :class="{ 'device-illustration-empty': vazio }" aria-hidden="true">
    <span class="device-aura"></span>
    <span class="device-dock">
      <span class="device-dock-slot"><span v-if="vazio" class="device-dock-contacts"></span></span>
      <span class="device-dock-led"></span>
    </span>
    <span v-if="!vazio" class="device-handset">
      <span class="device-speaker"></span>
      <span class="device-screen"><span class="device-screen-glass"></span>
        <span v-if="status === 'EM_USO'" class="device-wave"><i v-for="n in 11" :key="n"></i></span>
        <svg v-else-if="status === 'AVISO'" class="device-alert-mark" width="27" height="27" viewBox="0 0 24 24" fill="none"><path d="m12 3 10 17H2L12 3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 9v5m0 3v.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <svg v-else class="device-ready" width="23" height="23" viewBox="0 0 24 24" fill="none"><path d="m7 12 3 3 7-7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span><span class="device-home"></span>
    </span>
    <span class="device-indicators"><i></i><i></i><i></i></span>
  </span>
</template>
