import { createApp } from 'vue';

import './assets/css/global.css';

import App from './App.vue';
import router from './router';
import { inicializarPreferenciasCache } from '@/composables/usePreferencias';

inicializarPreferenciasCache();

const app = createApp(App);

app.use(router);

app.mount('#app');
