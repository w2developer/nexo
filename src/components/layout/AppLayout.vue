<script setup>
    import { ref, toRef, provide, watch, onMounted, onUnmounted, nextTick } from 'vue';
    import { useRoute } from 'vue-router';
    import { useScrollLock } from '@/composables/useScrollLock';
    import Toaster from '../ui/Toaster.vue';

    const props = defineProps({
        navigation: {
            type: Array,
            default: () => []
        }
    });

    const route = useRoute();
    const { setLocked, unlock } = useScrollLock();

    // Referencia da tag <main> que controla o scroll
    const mainContent = ref(null);

    // Estado do menu mobile/tablet
    const isMobileOpen = ref(false);

    const toggleMobile = () => {
        isMobileOpen.value = !isMobileOpen.value;
    };

    const handleKeydown = (e) => {
        if (e.key === 'Escape' && isMobileOpen.value) {
            isMobileOpen.value = false;
        }
    };

    // Volta o scroll para o topo (e fecha o menu mobile) ao mudar de rota
    watch(
        () => route.fullPath,
        async () => {
            isMobileOpen.value = false;
            await nextTick();
            if (mainContent.value) {
                mainContent.value.scrollTop = 0;
            }
        }
    );

    // Bloqueia scroll quando menu lateral estiver aberto em telas < lg
    watch(isMobileOpen, (val) => {
        setLocked(val);
    });

    onMounted(() => {
        document.addEventListener('keydown', handleKeydown);
    });

    // Previne travamento de scroll caso o layout seja destruido
    onUnmounted(() => {
        document.removeEventListener('keydown', handleKeydown);
        unlock();
    });

    // Compartilha os dados reativamente com a Navbar e Sidebar filhas
    provide('navigation', toRef(props, 'navigation'));
    provide('isMobileOpen', isMobileOpen);
    provide('toggleMobile', toggleMobile);
</script>

<template>
    <div class="flex h-screen h-dvh overflow-hidden bg-background text-foreground">
        <!-- Slot da Sidebar -->
        <slot name="sidebar"></slot>

        <!-- Coluna Principal (Navbar + Conteudo) -->
        <div class="flex flex-col flex-1 overflow-hidden w-full min-w-0">
            <!-- Slot da Navbar -->
            <slot name="navbar"></slot>

            <!-- Area rolavel do conteudo -->
            <main ref="mainContent" class="flex-1 overflow-y-auto outline-none" tabindex="-1">
                <slot></slot>
            </main>
        </div>

        <!-- Overlay de fundo para mobile e tablet (alinhado com lg:static da Sidebar) -->
        <div
            v-if="isMobileOpen"
            class="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
            aria-hidden="true"
            @click="toggleMobile"
        ></div>

        <!-- Componente de notificacoes global -->
        <Toaster />
    </div>
</template>
