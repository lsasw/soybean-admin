<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import { fetchVoiceMp3 } from '@/service/api';

const props = defineProps<{ src: string }>();

const mp3 = ref('');

onUnmounted(() => {
  if (mp3.value) URL.revokeObjectURL(mp3.value);
});

// 归档语音是 AMR，浏览器不能直接播放，先让后端转成 MP3
fetchVoiceMp3(props.src).then(({ data, error }) => {
  if (!error) mp3.value = URL.createObjectURL(data);
});
</script>

<template>
  <audio v-if="mp3" controls :src="mp3" />
  <span v-else>语音加载中…</span>
  <a :href="src" target="_blank" rel="noopener noreferrer">下载原始语音</a>
</template>
