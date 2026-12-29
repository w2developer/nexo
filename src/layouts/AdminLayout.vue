<script setup>
    import {
        List,
        ListChecks,
        ListTodo,
        ListPlus,
        RefreshCw,
        LayoutDashboard,
        FolderCog,
        ClipboardCheck,
        Settings
    } from '@lucide/vue';
    import { onMounted } from 'vue';

    import { sincronizarRealtimeAuth } from '@/lib/supabase';
    import { obterSessaoAtual } from '@/utils/auth';
    import { useChat } from '@/composables/useChat';
    import { usePreferencias } from '@/composables/usePreferencias';
    import ChatWidget from '@/components/chat/ChatWidget.vue';

    import AppLayout from '@/components/layout/AppLayout.vue';
    import Sidebar from '@/components/layout/Sidebar.vue';
    import Navbar from '@/components/layout/Navbar.vue';

    const { initChat } = useChat();
    const { carregarPreferencias } = usePreferencias();

    const navigation = [
        {
            group: 'Geral',
            items: [
                {
                    title: 'Dashboard',
                    to: '/admin/dashboard',
                    icon: LayoutDashboard
                }
            ]
        },
        {
            group: 'Gestão de Alunos',
            items: [
                {
                    title: 'Marcar Presença',
                    to: '/admin/presenca',
                    icon: ListTodo
                },
                {
                    title: 'Controle de Alunos',
                    to: '/admin/alunos',
                    icon: List
                },
                {
                    title: 'Controle de Concluídos',
                    to: '/admin/concluidos',
                    icon: ListChecks
                },
                {
                    title: 'Controle de Rematrícula',
                    to: '/admin/rematricula',
                    icon: RefreshCw
                },
                {
                    title: 'Cadastrar Aluno',
                    to: '/admin/cadastrar-aluno',
                    icon: ListPlus
                }
            ]
        },
        {
            group: 'Conteúdo e Atividades',
            items: [
                {
                    title: 'Validação de Atividades',
                    to: '/admin/validacao-atividades',
                    icon: ClipboardCheck
                },
                {
                    title: 'Gestão de Conteúdo',
                    to: '/admin/gestao-de-conteudo',
                    icon: FolderCog
                }
            ]
        },
        {
            group: 'Sistema',
            items: [
                {
                    title: 'Preferências',
                    to: '/admin/preferencias',
                    icon: Settings
                }
            ]
        }
    ];

    onMounted(() => {
        try {
            const sessao = obterSessaoAtual();

            if (sessao.token) {
                sincronizarRealtimeAuth();
                carregarPreferencias();

                if (sessao.id) {
                    const tipoChat = sessao.tipo === 'aluno' ? 'aluno' : 'usuario';
                    initChat(sessao.id, sessao.nome || 'Usuário Logado', tipoChat);
                }
            } else {
                console.warn('Nenhum token de acesso encontrado. O chat não foi inicializado.');
            }
        } catch (err) {
            console.error('Erro ao ler sessão para o chat:', err);
        }
    });
</script>

<template>
    <AppLayout :navigation="navigation">
        <template #sidebar>
            <Sidebar :navigation="navigation" />
        </template>

        <template #navbar>
            <Navbar />
        </template>

        <div class="mx-auto w-full max-w-7xl p-4 sm:p-6 pb-24">
            <RouterView />
        </div>

        <ChatWidget />
    </AppLayout>
</template>
