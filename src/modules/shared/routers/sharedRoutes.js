// src/modules/shared/routers/sharedRoutes.js

export default [
    {
        path: 'alunos',
        component: () => import('@/modules/shared/views/ControleAlunos.vue'),
        meta: { breadcrumb: 'Controle de Alunos' }
    },
    {
        path: 'concluidos',
        component: () => import('@/modules/shared/views/ControleConcluidos.vue'),
        meta: { breadcrumb: 'Controle de Concluídos' }
    },
    {
        path: 'rematricula',
        component: () => import('@/modules/shared/views/ControleRematricula.vue'),
        meta: { breadcrumb: 'Controle de Rematrícula' }
    },
    {
        path: 'editar-aluno/:id',
        component: () => import('@/modules/shared/views/EditarAluno.vue'),
        meta: { breadcrumb: 'Editar Aluno' }
    },
    {
        path: 'horarios/:id',
        component: () => import('@/modules/shared/views/GerenciarHorarios.vue'),
        meta: { breadcrumb: 'Grade de Horários' }
    },
    {
        path: 'presencas/:id',
        component: () => import('@/modules/shared/views/HistoricoPresencas.vue'),
        meta: { requiresAuth: true, breadcrumb: 'Histórico de Presenças' }
    },
    {
        path: 'nova-matricula/:id',
        component: () => import('@/modules/shared/views/NovaMatricula.vue'),
        meta: { breadcrumb: 'Nova Matrícula' }
    },
    {
        path: 'cadastrar-aluno',
        component: () => import('@/modules/shared/views/CadastrarAluno.vue'),
        meta: { breadcrumb: 'Cadastrar Aluno' }
    },
    {
        path: 'preferencias',
        component: () => import('@/modules/shared/views/Preferencias.vue'),
        meta: { breadcrumb: 'Preferências' }
    }
];
