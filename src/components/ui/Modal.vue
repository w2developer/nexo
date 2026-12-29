<script setup>
import { ref, watch, nextTick, onUnmounted, useId } from 'vue';
import { X } from '@lucide/vue';
import { cva } from 'class-variance-authority';
import { cn } from '../../utils/cn';
import { useScrollLock } from '@/composables/useScrollLock';
import Button from './Button.vue';

const isOpen = defineModel({ type: Boolean, default: false });

const props = defineProps({
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    size: { type: String, default: 'md' }
});

const titleId = useId();
const descriptionId = useId();
const panelRef = ref(null);
const { setLocked, unlock } = useScrollLock();

let elementoAnteriorFoco = null;

const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const obterFocaveis = () => {
    if (!panelRef.value) return [];
    return Array.from(panelRef.value.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement
    );
};

const close = () => {
    isOpen.value = false;
};

const handleKeydown = (e) => {
    if (!isOpen.value) return;

    if (e.key === 'Escape') {
        close();
        return;
    }

    // Focus Trap dentro do modal
    if (e.key === 'Tab') {
        const focaveis = obterFocaveis();
        if (focaveis.length === 0) {
            e.preventDefault();
            panelRef.value?.focus();
            return;
        }

        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];

        if (e.shiftKey) {
            if (document.activeElement === primeiro || !panelRef.value?.contains(document.activeElement)) {
                e.preventDefault();
                ultimo.focus();
            }
        } else if (document.activeElement === ultimo || !panelRef.value?.contains(document.activeElement)) {
            e.preventDefault();
            primeiro.focus();
        }
    }
};

watch(isOpen, async (val) => {
    setLocked(val);

    if (val) {
        elementoAnteriorFoco = document.activeElement;
        document.addEventListener('keydown', handleKeydown);
        await nextTick();
        const focaveis = obterFocaveis();
        // Foca o primeiro input/campo ou o proprio painel caso so exista o botao fechar
        const campoPreferencial = focaveis.find((el) =>
            ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
        );
        if (campoPreferencial) {
            campoPreferencial.focus();
        } else {
            panelRef.value?.focus();
        }
    } else {
        document.removeEventListener('keydown', handleKeydown);
        await nextTick();
        if (elementoAnteriorFoco && typeof elementoAnteriorFoco.focus === 'function') {
            elementoAnteriorFoco.focus();
        }
        elementoAnteriorFoco = null;
    }
});

onUnmounted(() => {
    document.removeEventListener('keydown', handleKeydown);
    unlock();
});

const modalVariants = cva(
    'relative w-full rounded-xl border border-border bg-card text-card-foreground p-5 sm:p-6 shadow-2xl flex flex-col max-h-[90vh] max-h-[90dvh] focus:outline-none',
    {
        variants: {
            size: {
                sm: 'sm:max-w-sm',
                md: 'sm:max-w-lg',
                lg: 'sm:max-w-2xl',
                xl: 'sm:max-w-4xl',
                full: 'sm:max-w-[calc(100vw-2rem)] sm:h-[calc(100dvh-2rem)]'
            }
        },
        defaultVariants: {
            size: 'md'
        }
    }
);
</script>

<template>
    <Teleport to="body">
        <!-- Overlay separado do painel para evitar encavalamento de transições -->
        <Transition
            enter-active-class="transition-opacity duration-200 ease-out"
            enter-from-class="opacity-0"
            enter-to-class="opacity-100"
            leave-active-class="transition-opacity duration-200 ease-in"
            leave-from-class="opacity-100"
            leave-to-class="opacity-0"
        >
            <div
                v-if="isOpen"
                class="fixed inset-0 z-[100] bg-black/60 backdrop-blur-[1px]"
                aria-hidden="true"
                @mousedown="close"
            />
        </Transition>

        <!-- Painel Central -->
        <Transition
            enter-active-class="transition duration-200 ease-out"
            enter-from-class="opacity-0 scale-95 translate-y-2"
            enter-to-class="opacity-100 scale-100 translate-y-0"
            leave-active-class="transition duration-150 ease-in"
            leave-from-class="opacity-100 scale-100 translate-y-0"
            leave-to-class="opacity-0 scale-95 translate-y-2"
        >
            <!-- Wrapper fixo que não bloqueia cliques, usado apenas para alinhamento -->
            <div v-if="isOpen" class="fixed inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none">
                <!-- O modal em si que recebe os eventos de clique -->
                <div
                    ref="panelRef"
                    role="dialog"
                    aria-modal="true"
                    :aria-labelledby="title ? titleId : undefined"
                    :aria-describedby="description ? descriptionId : undefined"
                    tabindex="-1"
                    :class="cn(modalVariants({ size }), 'pointer-events-auto')"
                >
                    <!-- Cabeçalho (shrink-0 impede que amasse caso o conteúdo cresça) -->
                    <div class="mb-4 flex items-start justify-between gap-4 shrink-0">
                        <div class="min-w-0">
                            <h2
                                v-if="title"
                                :id="titleId"
                                class="text-lg font-semibold text-foreground tracking-tight"
                            >
                                {{ title }}
                            </h2>
                            <p
                                v-if="description"
                                :id="descriptionId"
                                class="text-sm text-muted-foreground mt-1"
                            >
                                {{ description }}
                            </p>
                        </div>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Fechar janela"
                            @click="close"
                            class="-mt-1 -mr-1 h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <X class="h-4 w-4" />
                        </Button>
                    </div>

                    <!-- Conteúdo Central com controle de overflow -->
                    <div class="overflow-y-auto pr-1 -mr-1 space-y-4">
                        <slot />
                    </div>

                    <!-- Rodapé -->
                    <div
                        v-if="$slots.footer"
                        class="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-3 border-t border-border pt-4 shrink-0"
                    >
                        <slot name="footer" />
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>
