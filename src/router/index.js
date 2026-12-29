// src/router/index.js

import { createRouter, createWebHistory } from 'vue-router';

import alunoRoutes from '@/modules/aluno/routers/alunoRoutes.js';
import professorRoutes from '@/modules/professor/routers/professorRoutes.js';
import secretariaRoutes from '@/modules/secretaria/routers/secretariaRoutes.js';
import sharedRoutes from '@/modules/shared/routers/sharedRoutes.js';
import { obterRotaInicial } from '@/utils/auth';

const devRoutes = import.meta.env.DEV
    ? [
          {
              path: '/test',
              component: () => import('@/views/Test.vue')
          },
          {
              path: '/seed',
              component: () => import('@/views/SeedData.vue')
          }
      ]
    : [];

const routes = [
    {
        path: '/',
        redirect: () => {
            const token = sessionStorage.getItem('token_acesso');
            const tipo = sessionStorage.getItem('tipo_usuario');

            if (!token || !tipo) return '/login';
            return obterRotaInicial(tipo);
        }
    },

    // Rotas de Autenticação
    { path: '/login', component: () => import('../views/Login.vue') },

    // Área pública de prática da primeira aula (sem necessidade de login)
    {
        path: '/primeira-aula',
        name: 'primeira-aula',
        component: () => import('@/modules/primeira-aula/views/PrimeiraAula.vue')
    },

    // Rotas auxiliares apenas em desenvolvimento
    ...devRoutes,

    // Rotas Aluno
    ...alunoRoutes,

    // Rotas Professor
    ...professorRoutes,

    // Rotas Secretaria
    ...secretariaRoutes,

    // Rotas Admin (Acesso completo)
    {
        path: '/admin',
        component: () => import('@/layouts/AdminLayout.vue'),
        meta: { roles: ['admin'] },
        children: [
            {
                path: '',
                redirect: '/admin/dashboard'
            },
            {
                path: 'dashboard',
                component: () => import('@/modules/shared/views/Dashboard.vue')
            },
            {
                path: 'presenca',
                component: () => import('@/modules/professor/views/Presenca.vue')
            },
            {
                path: 'validacao-atividades',
                component: () => import('@/modules/professor/views/ValidacaoAtividades.vue')
            },
            {
                path: 'gestao-de-conteudo',
                component: () => import('@/modules/professor/views/GestaoConteudo.vue')
            },
            ...sharedRoutes
        ]
    },

    // Fallback para URLs inexistentes
    {
        path: '/:pathMatch(.*)*',
        redirect: '/'
    }
];

const router = createRouter({ history: createWebHistory('/nexo/'), routes });

router.beforeEach((to) => {
    const token = sessionStorage.getItem('token_acesso');
    const tipo = (sessionStorage.getItem('tipo_usuario') || '').toLowerCase();
    const rolesPermitidas = to.meta.roles;

    // Se a rota for livre (sem meta.roles), deixa passar
    if (!rolesPermitidas) return true;

    // Se a rota for protegida e não houver token, manda pro login
    if (!token) return '/login';

    // Se o usuário tentar acessar uma rota da qual não tem permissão (fail-closed)
    if (!rolesPermitidas.includes(tipo)) {
        return obterRotaInicial(tipo);
    }

    return true;
});

export default router;
