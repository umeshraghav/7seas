import { createApp } from 'vue'
import App from './App.vue'
import BatchView from './components/BatchView.vue'
import { createRouter, createWebHashHistory } from 'vue-router'


const router = createRouter({
    history : createWebHashHistory(),
    routes :[
        {path:'/', redirect: '/batches/B-104'},
        {path:'/batches/:id', component: BatchView}
    ]
})

createApp(App).use(router).mount('#app')
