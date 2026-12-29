<script setup>
    import { defineAsyncComponent, onMounted, onUnmounted } from 'vue';
    import { MessageCircle, X } from '@lucide/vue';
    import { useChat } from '@/composables/useChat';
    import ChatModalPermissao from './ChatModalPermissao.vue';

    // Carrega os paineis do chat sob demanda apenas quando o usuario abrir o widget
    const ChatListaContatos = defineAsyncComponent(() => import('./ChatListaContatos.vue'));
    const ChatCabecalho = defineAsyncComponent(() => import('./ChatCabecalho.vue'));
    const ChatMensagens = defineAsyncComponent(() => import('./ChatMensagens.vue'));
    const ChatBarraEnvio = defineAsyncComponent(() => import('./ChatBarraEnvio.vue'));
    const ChatEstadoVazio = defineAsyncComponent(() => import('./ChatEstadoVazio.vue'));

    const {
        colegaAtivo,
        widgetAberto,
        chatExpandido,
        temMensagemNaoLida,
        toggleWidget,
        fecharChat
    } = useChat();

    const handleKeydown = (e) => {
        if (e.key === 'Escape' && widgetAberto.value) {
            if (colegaAtivo.value) {
                fecharChat();
            } else {
                toggleWidget();
            }
        }
    };

    onMounted(() => {
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', handleKeydown);
        }
    });

    onUnmounted(() => {
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', handleKeydown);
        }
    });
</script>

<template>
    <ChatModalPermissao />

    <Transition name="fade">
        <div
            v-if="widgetAberto"
            @click="toggleWidget"
            class="fixed inset-0 bg-slate-900/20 dark:bg-black/50 z-[9998]"
        ></div>
    </Transition>

    <div class="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-[9999] flex flex-col items-start font-sans pointer-events-none">
        <div
            v-if="widgetAberto"
            class="mb-3 bg-card rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] dark:shadow-[0_12px_40px_rgb(0,0,0,0.55)] border border-border flex overflow-hidden transition-all duration-300 origin-bottom-left pointer-events-auto"
            :class="[
                chatExpandido
                    ? 'w-[calc(100vw-2rem)] sm:w-[calc(100vw-48px)] md:max-w-[1024px] h-[calc(100dvh-6.5rem)] max-h-[750px] flex-row'
                    : 'w-[min(360px,calc(100vw-2rem))] h-[min(550px,calc(100dvh-6.5rem))] flex-col'
            ]"
        >
            <!-- Modo Expandido -->
            <template v-if="chatExpandido">
                <!-- Coluna Esquerda: Lista de Contatos -->
                <div
                    class="border-r border-border shrink-0 h-full w-full md:w-[320px] lg:w-[340px] bg-card dark:bg-muted/40 transition-all"
                    :class="colegaAtivo ? 'hidden md:block' : 'block'"
                >
                    <ChatListaContatos />
                </div>

                <!-- Coluna Direita: Conversa ou Vazio -->
                <div
                    class="flex-1 flex flex-col min-w-0 h-full bg-muted/30 dark:bg-background"
                    :class="colegaAtivo ? 'flex' : 'hidden md:flex'"
                >
                    <ChatEstadoVazio v-if="!colegaAtivo" />

                    <template v-else>
                        <ChatCabecalho />
                        <ChatMensagens />
                        <ChatBarraEnvio />
                    </template>
                </div>
            </template>

            <!-- Modo Miniatura -->
            <template v-else>
                <ChatListaContatos v-if="!colegaAtivo" />
                <template v-else>
                    <ChatCabecalho />
                    <ChatMensagens />
                    <ChatBarraEnvio />
                </template>
            </template>
        </div>

        <button
            type="button"
            @click="toggleWidget"
            :aria-label="widgetAberto ? 'Fechar chat interno' : 'Abrir chat interno'"
            :title="widgetAberto ? 'Fechar chat' : 'Chat interno'"
            class="relative w-12 h-12 bg-primary text-primary-foreground rounded-full shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 ring-1 ring-primary/20 transition-all flex items-center justify-center cursor-pointer pointer-events-auto"
        >
            <!-- Balao de aviso de nova mensagem -->
            <div
                v-if="temMensagemNaoLida && !widgetAberto"
                class="absolute -top-11 left-0 bg-foreground text-background dark:bg-card dark:text-foreground dark:border dark:border-border text-[11px] font-semibold px-3 py-1.5 rounded-lg shadow-md whitespace-nowrap flex items-center gap-2 pointer-events-none"
            >
                <span class="relative flex h-2 w-2">
                    <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                    <span class="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                </span>
                Nova mensagem
                <span class="absolute -bottom-1 left-4 w-2 h-2 bg-foreground dark:bg-card dark:border-r dark:border-b dark:border-border rotate-45"></span>
            </div>

            <X v-if="widgetAberto" class="w-5 h-5" />
            <MessageCircle v-else class="w-5 h-5" />
        </button>
    </div>
</template>

<style scoped>
    .fade-enter-active,
    .fade-leave-active {
        transition: opacity 0.2s ease;
    }
    .fade-enter-from,
    .fade-leave-to {
        opacity: 0;
    }
</style>