import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { createRouter, createWebHistory } from 'vue-router'
import BatchView from './components/BatchView.vue'
 
 

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/batches/B-104' },
    { path: '/batches/:id', name: 'batch-review', component: BatchView }
  ]
});
createApp(App).use(router).mount('#app')
