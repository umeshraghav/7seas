import { createApp } from 'vue'
import App from './App.vue'
import BatchView from './components/BatchView.vue'
import NotFound from './components/NotFound.vue'
import { createRouter, createWebHistory } from 'vue-router'


const router = createRouter({
    history : createWebHistory(),
    routes :[
        {path:'/', redirect: '/batches/B-104'},
        {path:'/batches/:id', name :'batch-view', component: BatchView},
        { path: '/:pathMatch(.*)*', name: 'NotFound', component: NotFound }
    ]
})

createApp(App).use(router).mount('#app')
